import { createHash } from 'node:crypto';
import * as cheerio from 'cheerio';
import type { Prisma } from '@prisma/client';
import { prisma } from '../../../lib/prisma';
import { NotFoundError } from '../../../errors/app-error';
import {
  FetchContentType,
  FetchStatus,
} from '../models/enums';
import type { SourceFetchLogDto } from '../models/source-intelligence.types';
import { isUsableExcerpt } from '../utils/excerpt';
import { discoverInternalLinks } from '../utils/link-discovery';
import { tierGovernanceService } from './tier-governance.service';

const FETCH_TIMEOUT_MS = Number(process.env.SOURCE_FETCH_TIMEOUT_MS ?? 15_000);
const REUSE_TTL_HOURS = Number(process.env.SOURCE_FETCH_REUSE_TTL_HOURS ?? 24);
const ENABLE_LINK_DISCOVERY = process.env.BAE_FETCH_ENABLE_LINK_DISCOVERY !== 'false';
const MAX_DISCOVERY_URLS = Number(process.env.BAE_FETCH_MAX_DISCOVERY_URLS ?? 3);

function buildCandidateFetchUrls(
  source: { primaryUrl?: string | null; sourceUrl?: string | null },
  topicTitle?: string | null,
): string[] {
  const urls: string[] = [];
  const add = (u?: string | null) => {
    if (u?.startsWith('http') && !urls.includes(u)) urls.push(u);
  };
  add(source.primaryUrl);
  if (source.sourceUrl && source.sourceUrl !== source.primaryUrl) {
    add(source.sourceUrl);
  }

  const baseUrl = source.primaryUrl ?? source.sourceUrl;
  if (!baseUrl?.startsWith('http') || !topicTitle?.trim()) return urls;

  try {
    const base = new URL(baseUrl);
    const path = base.pathname.replace(/\/$/, '') || '/';
    const isShallow = path === '/' || /\/newsroom$/i.test(path) || /\/news$/i.test(path);
    if (!isShallow) return urls;

    const keywords = topicTitle
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, ' ')
      .split(/\s+/)
      .filter((w) => w.length > 4)
      .slice(0, 3);
    if (keywords.length) {
      add(`${base.origin}/search?query=${encodeURIComponent(keywords.join(' '))}`);
    }
  } catch {
    /* ignore invalid base URL */
  }

  return urls;
}

function toFetchLogDto(row: {
  id: string;
  topicId: string;
  businessKey: string;
  fetchUrl: string;
  contentType: string;
  excerptText: string | null;
  fetchStatus: string;
  fetchedAt: Date;
  httpStatus: number | null;
  errorMessage?: string | null;
}): SourceFetchLogDto {
  return {
    id: row.id,
    topicId: row.topicId,
    businessKey: row.businessKey,
    fetchUrl: row.fetchUrl,
    contentType: row.contentType,
    excerptText: row.excerptText,
    fetchStatus: row.fetchStatus,
    fetchedAt: row.fetchedAt.toISOString(),
    httpStatus: row.httpStatus,
    errorMessage: row.errorMessage ?? null,
  };
}

export class SourceFetchService {
  async findReusableLog(topicId: string, sourceId: string) {
    const cutoff = new Date(Date.now() - REUSE_TTL_HOURS * 60 * 60 * 1000);
    return prisma.sourceFetchLog.findFirst({
      where: {
        topicId,
        sourceId,
        fetchStatus: FetchStatus.SUCCESS,
        excerptText: { not: null },
        fetchedAt: { gte: cutoff },
      },
      orderBy: { fetchedAt: 'desc' },
    });
  }

  /** Last successful excerpt for topic+source — used when live fetch is blocked or empty */
  async findCachedExcerptLog(topicId: string, sourceId: string) {
    const rows = await prisma.sourceFetchLog.findMany({
      where: {
        topicId,
        sourceId,
        fetchStatus: FetchStatus.SUCCESS,
        excerptText: { not: null },
      },
      orderBy: { fetchedAt: 'desc' },
      take: 5,
    });
    return rows.find((r) => isUsableExcerpt(r.excerptText, r.fetchUrl)) ?? null;
  }

  private async parseResponse(
    url: string,
    contentTypeHeader: string | null,
    body: string,
  ): Promise<{ contentType: string; excerptText: string | null; rawPayload: Record<string, unknown>; parserUsed: string }> {
    const lower = (contentTypeHeader ?? '').toLowerCase();
    if (lower.includes('pdf') || url.toLowerCase().endsWith('.pdf')) {
      return {
        contentType: FetchContentType.PDF,
        excerptText: null,
        rawPayload: { pdfUrl: url, note: 'metadata only' },
        parserUsed: 'metadata-only',
      };
    }
    if (lower.includes('json')) {
      return {
        contentType: FetchContentType.JSON,
        excerptText: body.slice(0, 8000),
        rawPayload: { preview: body.slice(0, 500) },
        parserUsed: 'plain',
      };
    }
    if (lower.includes('html') || body.trimStart().startsWith('<')) {
      const $ = cheerio.load(body);
      $(
        'script, style, nav, footer, header, iframe, noscript, svg, [aria-hidden="true"], .usa-banner, .usa-overlay, #onetrust-banner-sdk, .cookie-banner',
      ).remove();
      const title = $('title').text().trim();
      const h1 = $('main h1, article h1, h1')
        .map((_, el) => $(el).text().trim())
        .get()
        .filter(Boolean)
        .slice(0, 5);
      const mainText = $(
        'main, article, [role="main"], #main-content, .main-content, .field--name-body, .entry-content, .post-content',
      )
        .first()
        .text()
        .replace(/\s+/g, ' ')
        .trim();
      const text = (mainText || $('body').text().replace(/\s+/g, ' ').trim()).slice(0, 12000);
      const excerptText = isUsableExcerpt(text, url) ? text : null;
      return {
        contentType: FetchContentType.HTML,
        excerptText,
        rawPayload: { title, h1 },
        parserUsed: 'cheerio',
      };
    }
    return {
      contentType: FetchContentType.TEXT,
      excerptText: body.slice(0, 8000),
      rawPayload: {},
      parserUsed: 'plain',
    };
  }

  async fetchForTopic(params: {
    topicId: string;
    sourceId: string;
    authoritySourceId?: string;
    forceLive?: boolean;
  }): Promise<SourceFetchLogDto> {
    const source = await prisma.source.findUnique({ where: { id: params.sourceId } });
    if (!source) {
      throw new NotFoundError('Source not found');
    }

    try {
      tierGovernanceService.validateBeforeFetch(source);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Blocked by governance';
      const log = await prisma.sourceFetchLog.create({
        data: {
          topicId: params.topicId,
          sourceId: params.sourceId,
          authoritySourceId: params.authoritySourceId,
          businessKey: source.businessKey ?? 'UNKNOWN',
          fetchUrl: source.primaryUrl ?? source.sourceUrl ?? '',
          contentType: FetchContentType.UNAVAILABLE,
          fetchStatus: FetchStatus.BLOCKED,
          errorMessage: message,
        },
      });
      return toFetchLogDto(log);
    }

    if (!params.forceLive) {
      const reusable = await this.findReusableLog(params.topicId, params.sourceId);
      if (reusable && isUsableExcerpt(reusable.excerptText, reusable.fetchUrl)) {
        return toFetchLogDto(reusable);
      }
    }

    const topic = await prisma.topic.findUnique({
      where: { id: params.topicId },
      select: { topicTitle: true },
    });
    const candidateUrls = buildCandidateFetchUrls(source, topic?.topicTitle);
    if (!candidateUrls.length) {
      const emptyUrl = source.primaryUrl ?? source.sourceUrl ?? '';
      const log = await prisma.sourceFetchLog.create({
        data: {
          topicId: params.topicId,
          sourceId: params.sourceId,
          authoritySourceId: params.authoritySourceId,
          businessKey: source.businessKey ?? 'UNKNOWN',
          fetchUrl: emptyUrl,
          contentType: FetchContentType.UNAVAILABLE,
          fetchStatus: FetchStatus.FAILED,
          errorMessage: 'No fetch URL on source record',
        },
      });
      return toFetchLogDto(log);
    }

    let lastLog: SourceFetchLogDto | null = null;
    const triedUrls = new Set(candidateUrls);
    const htmlPages: { url: string; body: string }[] = [];

    for (const fetchUrl of candidateUrls) {
      const result = await this.fetchUrlForTopic({
        ...params,
        source,
        fetchUrl,
      });
      lastLog = result.log;
      if (result.htmlBody) {
        htmlPages.push({ url: fetchUrl, body: result.htmlBody });
      }
      if (
        result.log.fetchStatus === FetchStatus.SUCCESS &&
        isUsableExcerpt(result.log.excerptText, result.log.fetchUrl)
      ) {
        return result.log;
      }
    }

    if (ENABLE_LINK_DISCOVERY && topic?.topicTitle && htmlPages.length) {
      const discovered: string[] = [];
      for (const page of htmlPages) {
        const links = discoverInternalLinks(page.body, page.url, topic.topicTitle, {
          max: MAX_DISCOVERY_URLS * 2,
          exclude: triedUrls,
        });
        for (const link of links) {
          if (!triedUrls.has(link)) {
            discovered.push(link);
            triedUrls.add(link);
          }
        }
      }

      for (const fetchUrl of discovered.slice(0, MAX_DISCOVERY_URLS)) {
        const result = await this.fetchUrlForTopic({
          ...params,
          source,
          fetchUrl,
          parserUsedOnSuccess: 'cheerio-link-discovery',
        });
        lastLog = result.log;
        if (
          result.log.fetchStatus === FetchStatus.SUCCESS &&
          isUsableExcerpt(result.log.excerptText, result.log.fetchUrl)
        ) {
          return result.log;
        }
      }
    }

    return lastLog!;
  }

  private async fetchUrlForTopic(params: {
    topicId: string;
    sourceId: string;
    authoritySourceId?: string;
    source: {
      businessKey: string | null;
    };
    fetchUrl: string;
    parserUsedOnSuccess?: string;
  }): Promise<{ log: SourceFetchLogDto; htmlBody?: string }> {
    const { source, fetchUrl } = params;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);

    try {
      const response = await fetch(fetchUrl, {
        signal: controller.signal,
        redirect: 'follow',
        headers: {
          'User-Agent': 'Mozilla/5.0 (compatible; AEL-BAE-SourceIntelligence/1.0)',
          Accept: 'text/html,application/xhtml+xml,*/*;q=0.8',
        },
      });

      const body = await response.text();
      const parsed = await this.parseResponse(
        fetchUrl,
        response.headers.get('content-type'),
        body,
      );
      if (parsed.excerptText && !isUsableExcerpt(parsed.excerptText, fetchUrl)) {
        parsed.excerptText = null;
      }
      const contentHash = createHash('sha256').update(body).digest('hex');
      const parserUsed =
        parsed.excerptText && params.parserUsedOnSuccess
          ? params.parserUsedOnSuccess
          : parsed.parserUsed;
      const isHtml =
        (response.headers.get('content-type') ?? '').includes('html') ||
        body.trimStart().startsWith('<');

      const log = await prisma.sourceFetchLog.create({
        data: {
          topicId: params.topicId,
          sourceId: params.sourceId,
          authoritySourceId: params.authoritySourceId,
          businessKey: source.businessKey!,
          fetchUrl,
          contentType: parsed.contentType,
          parserUsed,
          excerptText: parsed.excerptText,
          rawPayload: parsed.rawPayload as Prisma.InputJsonValue,
          contentHash,
          fetchStatus:
            response.ok && parsed.excerptText ? FetchStatus.SUCCESS : FetchStatus.PARTIAL,
          httpStatus: response.status,
          errorMessage: response.ok
            ? parsed.excerptText
              ? null
              : 'Page returned no usable text for LLM'
            : `HTTP ${response.status}`,
        },
      });

      return {
        log: toFetchLogDto(log),
        htmlBody: isHtml ? body : undefined,
      };
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Fetch failed';
      const log = await prisma.sourceFetchLog.create({
        data: {
          topicId: params.topicId,
          sourceId: params.sourceId,
          authoritySourceId: params.authoritySourceId,
          businessKey: source.businessKey ?? 'UNKNOWN',
          fetchUrl,
          contentType: FetchContentType.UNAVAILABLE,
          fetchStatus: FetchStatus.FAILED,
          errorMessage: message,
        },
      });
      return { log: toFetchLogDto(log) };
    } finally {
      clearTimeout(timeout);
    }
  }

  async createRegistrySummaryLog(params: {
    topicId: string;
    sourceId: string;
    authoritySourceId?: string;
    source: {
      businessKey: string | null;
      primaryUrl?: string | null;
      sourceUrl?: string | null;
      sourceSummary?: string | null;
      permittedUse?: string | null;
    };
  }): Promise<SourceFetchLogDto | null> {
    const excerptText = [params.source.sourceSummary, params.source.permittedUse]
      .filter(Boolean)
      .join(' — ')
      .trim()
      .slice(0, 8000);

    if (!isUsableExcerpt(excerptText)) return null;

    const fetchUrl = params.source.primaryUrl ?? params.source.sourceUrl ?? '';
    const log = await prisma.sourceFetchLog.create({
      data: {
        topicId: params.topicId,
        sourceId: params.sourceId,
        authoritySourceId: params.authoritySourceId,
        businessKey: params.source.businessKey ?? 'UNKNOWN',
        fetchUrl,
        contentType: FetchContentType.TEXT,
        parserUsed: 'registry-summary',
        excerptText,
        rawPayload: { fallback: 'registry-summary' },
        fetchStatus: FetchStatus.SUCCESS,
        errorMessage: 'Registry summary used — live page fetch unavailable',
      },
    });
    return toFetchLogDto(log);
  }

  /** Fetch homepage/landing excerpt for topic discovery — no topic-scoped fetch log. */
  async fetchRegistryLandingExcerpt(sourceId: string): Promise<{
    fetchUrl: string;
    excerpt: string;
    sourceName: string;
    businessKey: string;
    tier: string;
  } | null> {
    const source = await prisma.source.findUnique({ where: { id: sourceId } });
    if (!source?.businessKey) return null;

    try {
      tierGovernanceService.validateBeforeFetch(source);
    } catch {
      return null;
    }

    const fetchUrl = source.primaryUrl ?? source.sourceUrl ?? '';
    if (!fetchUrl.startsWith('http')) return null;

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);

    try {
      const response = await fetch(fetchUrl, {
        signal: controller.signal,
        redirect: 'follow',
        headers: {
          'User-Agent': 'Mozilla/5.0 (compatible; AEL-BAE-SourceIntelligence/1.0)',
          Accept: 'text/html,application/xhtml+xml,*/*;q=0.8',
        },
      });

      const body = await response.text();
      const parsed = await this.parseResponse(
        fetchUrl,
        response.headers.get('content-type'),
        body,
      );

      if (!response.ok || !parsed.excerptText || !isUsableExcerpt(parsed.excerptText, fetchUrl)) {
        const summary = [source.sourceSummary, source.permittedUse].filter(Boolean).join(' — ').trim();
        if (isUsableExcerpt(summary)) {
          return {
            fetchUrl,
            excerpt: summary.slice(0, 8000),
            sourceName: source.sourceName,
            businessKey: source.businessKey,
            tier: source.sourceTier ?? 'T1',
          };
        }
        return null;
      }

      return {
        fetchUrl,
        excerpt: parsed.excerptText,
        sourceName: source.sourceName,
        businessKey: source.businessKey,
        tier: source.sourceTier ?? 'T1',
      };
    } catch {
      const summary = [source.sourceSummary, source.permittedUse].filter(Boolean).join(' — ').trim();
      if (isUsableExcerpt(summary)) {
        return {
          fetchUrl,
          excerpt: summary.slice(0, 8000),
          sourceName: source.sourceName,
          businessKey: source.businessKey,
          tier: source.sourceTier ?? 'T1',
        };
      }
      return null;
    } finally {
      clearTimeout(timeout);
    }
  }

  async listForTopic(topicId: string): Promise<SourceFetchLogDto[]> {
    const rows = await prisma.sourceFetchLog.findMany({
      where: { topicId },
      orderBy: { fetchedAt: 'desc' },
    });
    return rows.map(toFetchLogDto);
  }
}

export const sourceFetchService = new SourceFetchService();
