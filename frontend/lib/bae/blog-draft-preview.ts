import type {
  DraftBlockAttribution,
  DraftImageMeta,
  SourceExcerptPreview,
} from "@/lib/bae/types/dashboard.types";
import { computeReadTimeFromBody } from "@/lib/bae/draft-meta";
import { stripEmbeddedYamlArtifacts } from "@/lib/bae/draft-body-sanitize";

export type BlogDraftPreviewMeta = {
  title: string;
  excerpt: string;
  category: string;
  date: string;
  readTime: string;
  author: string;
  authorBio: string;
  tags: string[];
  heroImage?: string;
};

const BLOG_HERO_PLACEHOLDER = "/assets/images/blogs/blog-placeholder.jpg";
const PLACEHOLDER_IMAGE_RE =
  /blog-placeholder\.jpg|cdn\.example\.com|\/assets\/images\/blogs\/blog-placeholder|\/assets\/images\/webinars\/webinar-/i;
const IMAGE_METADATA_REGION_RE =
  /<!--\s*BAE_IMAGE_METADATA_START\s*-->([\s\S]*?)<!--\s*BAE_IMAGE_METADATA_END\s*-->/i;

export function isPlaceholderHeroImage(url: string | null | undefined): boolean {
  if (!url?.trim()) return true;
  const trimmed = url.trim();
  if (trimmed === BLOG_HERO_PLACEHOLDER) return true;
  return PLACEHOLDER_IMAGE_RE.test(trimmed);
}

export type ParsedSourceAttribution = {
  organization: string;
  website?: string;
  url?: string;
  fragment?: string;
  sourceRef?: string;
  fetchLogId?: string;
  excerptHighlightStart?: number;
  excerptHighlightEnd?: number;
};

export type SourceUrlCatalogItem = {
  sourceName: string;
  sourceUrl?: string | null;
  fetchLogId?: string;
  fullExcerpt?: string;
  pageTitle?: string | null;
};

export type BlogPreviewBlock = {
  blockIndex: number;
  kind: "intro" | "paragraph" | "bullet" | "heading" | "quote";
  text: string;
  source?: ParsedSourceAttribution;
};

export type BlogDraftReviewPreview = {
  meta: BlogDraftPreviewMeta;
  blocks: BlogPreviewBlock[];
  sourceCount: number;
  images: DraftImageMeta[];
};

function parseFrontmatter(raw: string): { frontmatter: string; body: string } | null {
  const match = raw.match(/^---\r?\n([\s\S]*?)\r?\n---\s*\r?\n([\s\S]*)$/);
  if (!match) return null;
  return { frontmatter: match[1], body: match[2] };
}

function readScalar(frontmatter: string, key: string): string {
  const line = frontmatter
    .split("\n")
    .find((l) => l.trim().toLowerCase().startsWith(`${key.toLowerCase()}:`));
  if (!line) return "";
  return line.slice(line.indexOf(":") + 1).trim();
}

function readTags(frontmatter: string): string[] {
  const lines = frontmatter.split("\n");
  const start = lines.findIndex((l) => l.trim().toLowerCase() === "tags:");
  if (start < 0) return [];
  const tags: string[] = [];
  for (let i = start + 1; i < lines.length; i++) {
    const line = lines[i];
    const m = line.match(/^\s*-\s+(.+)$/);
    if (m) tags.push(m[1].trim());
    else if (line.trim() && !line.startsWith(" ")) break;
  }
  return tags;
}

function stripTrailingGovernanceSections(body: string): string {
  return body
    .replace(IMAGE_METADATA_REGION_RE, "")
    .replace(/\n---\s*\n+##\s*(?:Sources|Evidence Register(?:\s*\([^)]*\))?)[\s\S]*$/i, "")
    .replace(/\n##\s*(?:Sources|Evidence Register(?:\s*\([^)]*\))?)[\s\S]*$/i, "")
    .replace(/\n\*CPA review required[\s\S]*?\*\s*$/gi, "")
    .replace(/\n\*Remove (?:all|this)[\s\S]*?\*\s*$/gi, "")
    .trim();
}

const GOVERNANCE_HEADING_RE = /^(?:sources|evidence register(?:\s*\([^)]*\))?)$/i;

function isGovernanceParagraph(text: string): boolean {
  const trimmed = text.trim();
  if (/^\*CPA review required/i.test(trimmed)) return true;
  if (/Remove (?:all|this).*Evidence Register/i.test(trimmed)) return true;
  if (/`>\s*\*\*Source:\*\*`/.test(trimmed)) return true;
  return false;
}

function sanitizeMetadataJsonText(text: string): string {
  return text
    .split("\n")
    .filter((line) => {
      const trimmed = line.trim();
      return !trimmed.startsWith("> **Source:**") && !/^>\s*\*\*Source:\*\*/i.test(trimmed);
    })
    .join("\n")
    .replace(/\s*<!--\s*bae:S\d+\s*-->/gi, "");
}

function unwrapMetadataJsonPayload(regionContent: string): string {
  let payload = regionContent.trim();
  payload = payload.replace(/^```(?:json)?\s*/i, "");
  payload = payload.replace(/\s*```\s*$/i, "");
  return payload.trim();
}

function parseMarkdownImageMeta(raw: string): DraftImageMeta[] {
  const regionMatch = raw.match(IMAGE_METADATA_REGION_RE);
  if (!regionMatch?.[1]) return [];

  const candidates = [
    unwrapMetadataJsonPayload(regionMatch[1]),
    sanitizeMetadataJsonText(unwrapMetadataJsonPayload(regionMatch[1])),
  ];

  for (const payload of candidates) {
    try {
      const parsed = JSON.parse(payload) as Record<string, unknown>;
      const items: DraftImageMeta[] = [];
      const push = (candidate: unknown, index: number, fallbackPlacement?: string) => {
        if (!candidate || typeof candidate !== "object") return;
        const row = candidate as Record<string, unknown>;
        const imageUrl = typeof row.url === "string" ? row.url.trim() : "";
        const altText = typeof row.alt === "string" ? row.alt.trim() : "";
        if (!imageUrl || !altText) return;
        items.push({
          imageUrl,
          altText,
          description:
            typeof row.description === "string" && row.description.trim()
              ? row.description.trim()
              : typeof row.caption === "string" && row.caption.trim()
                ? row.caption.trim()
                : undefined,
          tags: Array.isArray(row.tags)
            ? row.tags.filter((t): t is string => typeof t === "string").map((t) => t.trim()).filter(Boolean)
            : [],
          placementKey:
            typeof row.placement === "string" && row.placement.trim()
              ? row.placement.trim()
              : fallbackPlacement,
          sectionHeading:
            typeof row.sectionHeading === "string" && row.sectionHeading.trim()
              ? row.sectionHeading.trim()
              : undefined,
          sortOrder: index,
        });
      };

      let i = 0;
      push(parsed.hero, i, "hero");
      if (items.length) i += 1;
      if (Array.isArray(parsed.body)) {
        for (const entry of parsed.body) {
          push(entry, i);
          i += 1;
        }
      }
      if (items.length) return items;
    } catch {
      // try sanitized payload
    }
  }

  return [];
}

function stripBaeRefComments(line: string): string {
  return line.replace(/\s*<!--\s*bae:S\d+\s*-->/gi, "");
}

export function parseSourceAttributionLine(line: string): ParsedSourceAttribution | null {
  const refMatch = line.match(/<!--\s*bae:(S\d+)\s*-->/i);
  const sourceRef = refMatch?.[1];
  const cleaned = stripBaeRefComments(line).trim().replace(/^>\s*/, "");

  const withUrl = cleaned.match(
    /^\*\*Source:\*\*\s*(.+?)\s*\|\s*(https?:\/\/\S+)\s*[—–-]\s*"(.*)"\s*$/i,
  );
  if (withUrl) {
    let organization = withUrl[1].trim();
    let website: string | undefined;
    const siteMatch = organization.match(/^(.+?)\s*\(([^)]+)\)\s*$/);
    if (siteMatch) {
      organization = siteMatch[1].trim();
      website = siteMatch[2].trim();
    }
    return {
      organization,
      website,
      url: withUrl[2].trim(),
      fragment: withUrl[3].trim().replace(/…$/, ""),
      sourceRef,
    };
  }

  const legacy = cleaned.match(/^\*\*Source:\*\*\s*(.+?)\s*[—–-]\s*"(.*)"\s*$/i);
  if (!legacy) return null;

  let organization = legacy[1].trim();
  let website: string | undefined;
  const siteMatch = organization.match(/^(.+?)\s*\(([^)]+)\)\s*$/);
  if (siteMatch) {
    organization = siteMatch[1].trim();
    website = siteMatch[2].trim();
  }

  return {
    organization,
    website,
    fragment: legacy[2].trim().replace(/…$/, ""),
    sourceRef,
  };
}

function resolveSourceUrl(
  source: ParsedSourceAttribution,
  catalog: SourceUrlCatalogItem[],
): ParsedSourceAttribution {
  if (source.url) return source;

  const org = source.organization.toLowerCase();
  const match = catalog.find((item) => {
    const name = item.sourceName.toLowerCase();
    return name === org || org.includes(name) || name.includes(org);
  });

  if (match?.sourceUrl) {
    return {
      ...source,
      url: match.sourceUrl,
      fetchLogId: match.fetchLogId,
    };
  }

  if (source.website?.includes(".")) {
    const host = source.website.replace(/^https?:\/\//i, "");
    return { ...source, url: `https://${host}` };
  }

  return source;
}

function enrichBlocksWithUrls(
  blocks: BlogPreviewBlock[],
  catalog: SourceUrlCatalogItem[],
): BlogPreviewBlock[] {
  if (!catalog.length) return blocks;
  return blocks.map((block) =>
    block.source ? { ...block, source: resolveSourceUrl(block.source, catalog) } : block,
  );
}

function parseBlocksFromBody(body: string): BlogPreviewBlock[] {
  const blocks: BlogPreviewBlock[] = [];
  let blockIndex = 0;
  const lines = body.split("\n");

  const pushBlock = (block: Omit<BlogPreviewBlock, "blockIndex">) => {
    if (block.kind === "heading") {
      blocks.push({ ...block, blockIndex: -1 });
      return;
    }
    blocks.push({ ...block, blockIndex });
    blockIndex++;
  };

  for (let i = 0; i < lines.length; i++) {
    const trimmed = lines[i].trim();
    if (!trimmed || trimmed === "---") continue;

    const source = parseSourceAttributionLine(trimmed);
    if (source) {
      for (let j = blocks.length - 1; j >= 0; j--) {
        const b = blocks[j];
        if (b.kind !== "heading" && !b.source) {
          b.source = source;
          break;
        }
      }
      continue;
    }

    if (/^>\s*\*\*Source:\*\*/i.test(trimmed)) {
      const org = trimmed.replace(/^>\s*\*\*Source:\*\*\s*/i, "").trim();
      if (org) {
        for (let j = blocks.length - 1; j >= 0; j--) {
          const b = blocks[j];
          if (b.kind !== "heading" && !b.source) {
            b.source = { organization: org };
            break;
          }
        }
      }
      continue;
    }

    if (/^>\s*\*\*INTRO\*\*/i.test(trimmed)) {
      const introText = trimmed.replace(/^>\s*\*\*INTRO\*\*\s*(?:[—–-]\s*)?/i, "").trim();
      if (introText) {
        pushBlock({ kind: "intro", text: introText });
      }
      continue;
    }

    if (trimmed.startsWith("## ")) {
      const heading = trimmed.replace(/^##\s+/, "");
      if (GOVERNANCE_HEADING_RE.test(heading)) continue;
      pushBlock({ kind: "heading", text: heading });
      continue;
    }

    if (trimmed.startsWith("# ")) continue;

    if (trimmed.startsWith("- ") || trimmed.startsWith("* ")) {
      pushBlock({ kind: "bullet", text: trimmed.replace(/^[-*]\s+/, "") });
      continue;
    }

    if (trimmed.startsWith(">") && !/^\*\*Source:\*\*/i.test(trimmed)) {
      const quoteLines: string[] = [trimmed.replace(/^>\s*/, "")];
      while (i + 1 < lines.length && lines[i + 1].trim().startsWith(">")) {
        i++;
        const q = lines[i].trim().replace(/^>\s*/, "");
        if (!/^\*\*Source:\*\*/i.test(q)) quoteLines.push(q);
      }
      pushBlock({ kind: "quote", text: quoteLines.join("\n") });
      continue;
    }

    if (trimmed.startsWith("|") || trimmed.startsWith("##")) continue;

    if (/^\*\*Source:\*\*/i.test(trimmed)) {
      const bare = trimmed.match(/^\*\*Source:\*\*\s*(.+)$/i);
      if (bare) {
        for (let j = blocks.length - 1; j >= 0; j--) {
          const b = blocks[j];
          if (b.kind !== "heading" && !b.source) {
            b.source = { organization: bare[1].trim() };
            break;
          }
        }
      }
      continue;
    }

    if (trimmed.length > 25) {
      if (isGovernanceParagraph(trimmed)) continue;
      pushBlock({ kind: "paragraph", text: trimmed });
    }
  }

  return blocks;
}

function mergeBlockAttributions(
  blocks: BlogPreviewBlock[],
  attributions: DraftBlockAttribution[],
  catalog: SourceUrlCatalogItem[],
): BlogPreviewBlock[] {
  if (!attributions.length) return blocks;

  const byIndex = new Map(attributions.map((a) => [a.blockIndex, a]));

  return blocks.map((block) => {
    if (block.blockIndex < 0) return block;
    const attr = byIndex.get(block.blockIndex);
    if (!attr) return block;

    const catalogMatch = catalog.find((c) => c.fetchLogId === attr.fetchLogId);
    const enrichedSource: ParsedSourceAttribution = {
      organization: attr.sourceName,
      url: attr.pageUrl,
      fragment: attr.quotedFragment,
      sourceRef: attr.sourceRef,
      fetchLogId: attr.fetchLogId,
      excerptHighlightStart: attr.excerptHighlightStart,
      excerptHighlightEnd: attr.excerptHighlightEnd,
    };

    if (catalogMatch?.fullExcerpt) {
      enrichedSource.url = attr.pageUrl || catalogMatch.sourceUrl || enrichedSource.url;
    }

    return { ...block, source: { ...block.source, ...enrichedSource } };
  });
}

export function parseBlogDraftForReviewPreview(
  raw: string,
  fallback?: { title?: string; category?: string; excerpt?: string },
  sourceCatalog: SourceUrlCatalogItem[] = [],
  blockAttributions: DraftBlockAttribution[] = [],
  imageMetas: DraftImageMeta[] = [],
): BlogDraftReviewPreview {
  const parsed = parseFrontmatter(raw);
  const body = stripEmbeddedYamlArtifacts(
    stripTrailingGovernanceSections(parsed?.body ?? raw),
  );
  const fm = parsed?.frontmatter ?? "";

  const titleFromH1 = body.match(/^#\s+(.+)$/m)?.[1]?.trim();
  const title = readScalar(fm, "title") || titleFromH1 || fallback?.title || "Untitled draft";
  const computedReadTime = computeReadTimeFromBody(body);

  const parsedBlocks = enrichBlocksWithUrls(parseBlocksFromBody(body), sourceCatalog);
  const blocks = mergeBlockAttributions(parsedBlocks, blockAttributions, sourceCatalog);
  const mergedImages = imageMetas.length ? imageMetas : parseMarkdownImageMeta(raw);
  const introBlock = blocks.find((b) => b.kind === "intro");
  const sourceCount = new Set(
    blocks.filter((b) => b.source).map((b) => `${b.source!.organization}|${b.source!.website ?? ""}`),
  ).size;

  return {
    meta: {
      title,
      excerpt: readScalar(fm, "excerpt") || fallback?.excerpt || introBlock?.text || "",
      category: readScalar(fm, "category") || fallback?.category || "Blog",
      date:
        readScalar(fm, "date") ||
        new Date().toLocaleDateString("en-US", {
          month: "long",
          day: "numeric",
          year: "numeric",
        }),
      readTime: computedReadTime,
      author: readScalar(fm, "author") || "Derek Grills, PhD, CPA, CGFM",
      authorBio:
        readScalar(fm, "authorBio") ||
        "Derek Grills leads Peach State CPA, helping Georgia businesses with tax planning, compliance, and advisory services.",
      tags: readTags(fm),
      heroImage: mergedImages.find((img) => img.placementKey?.toLowerCase() === "hero")?.imageUrl || readScalar(fm, "image") || undefined,
    },
    blocks,
    sourceCount,
    images: mergedImages,
  };
}

/** @deprecated use parseBlogDraftForReviewPreview */
export function parseBlogDraftForPreview(
  raw: string,
  fallback?: { title?: string; category?: string; excerpt?: string },
) {
  const review = parseBlogDraftForReviewPreview(raw, fallback);
  const bodyMarkdown = review.blocks
    .filter((b) => b.kind !== "heading")
    .map((b) => (b.kind === "bullet" ? `- ${b.text}` : b.text))
    .join("\n\n");
  return {
    meta: review.meta,
    intro: review.blocks.find((b) => b.kind === "intro")?.text ?? "",
    bodyMarkdown,
  };
}
