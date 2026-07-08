import * as cheerio from 'cheerio';

const CONTENT_PATH_HINTS: RegExp[] = [
  /\/blog\//i,
  /\/articles?\//i,
  /\/publications?\//i,
  /\/research\//i,
  /\/resources?\//i,
  /\/topics?\//i,
  /\/guides?\//i,
  /\/reports?\//i,
  /\/insights?\//i,
  /\/news\//i,
  /\/forms?\//i,
  /\/individuals\//i,
  /\/businesses\//i,
  /\/small-business/i,
  /\/tax-topics/i,
];

const SKIP_PATH_PATTERNS: RegExp[] = [
  /\/login/i,
  /\/sign-?in/i,
  /\/register/i,
  /\/cart/i,
  /\/privacy/i,
  /\/terms/i,
  /\/cookie/i,
  /\/contact/i,
  /\/careers/i,
  /\/about\/?$/i,
  /\/search/i,
  /\/sitemap/i,
  /\.(pdf|zip|jpg|jpeg|png|gif|svg|mp4|mp3)$/i,
];

export function topicKeywords(topicTitle: string): string[] {
  const stop = new Set([
    'about',
    'guide',
    'georgia',
    'small',
    'business',
    'owners',
    'their',
    'these',
    'those',
    'which',
    'where',
    'when',
    'what',
    'with',
    'from',
    'your',
    'year',
    '2025',
    '2026',
  ]);
  return topicTitle
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length > 3 && !stop.has(w));
}

export function scoreInternalLink(
  urlPath: string,
  anchorText: string,
  keywords: string[],
): number {
  const hay = `${urlPath} ${anchorText}`.toLowerCase();
  let score = 0;

  for (const hint of CONTENT_PATH_HINTS) {
    if (hint.test(urlPath)) score += 4;
  }

  for (const kw of keywords) {
    if (hay.includes(kw)) score += 3;
  }

  const pathDepth = urlPath.split('/').filter(Boolean).length;
  if (pathDepth >= 2) score += 1;
  if (pathDepth >= 3) score += 1;

  if (/\/(tag|category|author|page\/\d)/i.test(urlPath)) score -= 3;
  if (urlPath === '/' || urlPath === '') score -= 5;

  return score;
}

function sameSite(hostnameA: string, hostnameB: string): boolean {
  return hostnameA.replace(/^www\./i, '') === hostnameB.replace(/^www\./i, '');
}

export function discoverInternalLinks(
  html: string,
  pageUrl: string,
  topicTitle: string,
  options?: { max?: number; exclude?: Set<string> },
): string[] {
  const max = options?.max ?? 6;
  const exclude = options?.exclude ?? new Set<string>();
  const keywords = topicKeywords(topicTitle);
  if (!keywords.length) return [];

  const $ = cheerio.load(html);
  const base = new URL(pageUrl);
  const seen = new Set<string>();
  const scored: { url: string; score: number }[] = [];

  $('a[href]').each((_, el) => {
    const href = $(el).attr('href')?.trim();
    if (!href || href.startsWith('mailto:') || href.startsWith('tel:')) return;

    let abs: URL;
    try {
      abs = new URL(href, pageUrl);
    } catch {
      return;
    }

    if (abs.protocol !== 'http:' && abs.protocol !== 'https:') return;
    if (!sameSite(abs.hostname, base.hostname)) return;

    const normalized = abs.href.split('#')[0]!;
    if (!normalized || exclude.has(normalized) || seen.has(normalized)) return;

    const pathAndQuery = abs.pathname + abs.search;
    if (SKIP_PATH_PATTERNS.some((p) => p.test(pathAndQuery))) return;

    const anchorText = $(el).text().replace(/\s+/g, ' ').trim();
    const linkScore = scoreInternalLink(pathAndQuery, anchorText, keywords);
    if (linkScore < 2) return;

    seen.add(normalized);
    scored.push({ url: normalized, score: linkScore });
  });

  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, max).map((s) => s.url);
}
