import type { DraftImageMeta } from './draft-image-metadata';
import {
  extractDraftImageMetadata,
  stripDraftImageMetadataBlock,
} from './draft-image-metadata';
import {
  BLOG_IMAGE_BODY_MIN_COUNT,
  bodyImageCountForLengthTier,
  isBannerPlacement,
  isBodyPlacement,
  isHeroPlacement,
} from './blog-image-specs';
import type { DraftLengthTier } from './draft-length-target';
import { sanitizeImageAltText } from './blog-image-prompt-style';

const PLACEHOLDER_IMAGE_URL = 'https://cdn.example.com/blog/placeholder.jpg';

export type ResolveImageRowsOptions = {
  /** When set, caps synthetic body rows to this count; defaults to 3 for legacy repair paths. */
  bodyMinCount?: number;
  lengthTier?: DraftLengthTier;
};

function resolveBodyMinCount(options?: ResolveImageRowsOptions): number {
  if (options?.bodyMinCount != null) return Math.max(0, options.bodyMinCount);
  if (options?.lengthTier) return bodyImageCountForLengthTier(options.lengthTier);
  return BLOG_IMAGE_BODY_MIN_COUNT;
}

function extractSectionHeadings(body: string): string[] {
  return [...body.matchAll(/^##\s+(.+)$/gm)]
    .map((match) => match[1]?.trim() ?? '')
    .filter((heading) => {
      const lower = heading.toLowerCase();
      return (
        heading.length > 0 &&
        lower !== 'sources' &&
        lower !== 'evidence register' &&
        !lower.startsWith('call to action')
      );
    });
}

function readTitleFromBody(body: string): string {
  const fm = body.match(/^---\r?\n([\s\S]*?)\r?\n---/)?.[1] ?? '';
  const titleLine = fm.split('\n').find((line) => line.trim().toLowerCase().startsWith('title:'));
  if (titleLine) return titleLine.slice(titleLine.indexOf(':') + 1).trim();
  return body.match(/^#\s+(.+)$/m)?.[1]?.trim() ?? 'Blog article';
}

function placeholderRow(
  partial: Omit<DraftImageMeta, 'imageUrl' | 'altText' | 'tags' | 'sortOrder'> &
    Partial<Pick<DraftImageMeta, 'altText' | 'description' | 'tags'>>,
  sortOrder: number,
  title: string,
): DraftImageMeta {
  const section = partial.sectionHeading?.trim();
  const defaultAlt = section
    ? `Professional scene illustrating ${section}`
    : `${title} — editorial supporting photograph`;

  return {
    imageUrl: PLACEHOLDER_IMAGE_URL,
    altText: sanitizeImageAltText(partial.altText ?? defaultAlt, defaultAlt),
    description: partial.description,
    tags: partial.tags ?? [],
    placementKey: partial.placementKey,
    sectionHeading: partial.sectionHeading,
    sortOrder,
  };
}

function headingSortIndex(heading: string | null | undefined, headings: string[]): number {
  if (!heading?.trim()) return 999;
  const idx = headings.findIndex((h) => h.toLowerCase() === heading.trim().toLowerCase());
  return idx === -1 ? 998 : idx;
}

function sortBodyRowsBySectionOrder(rows: DraftImageMeta[], headings: string[]): DraftImageMeta[] {
  return [...rows].sort((a, b) => {
    const order =
      headingSortIndex(a.sectionHeading, headings) - headingSortIndex(b.sectionHeading, headings);
    if (order !== 0) return order;
    return (a.sortOrder ?? 0) - (b.sortOrder ?? 0);
  });
}

/** Ensure hero + banner + tier-appropriate body image rows (synthetic placeholders when LLM omits them). */
export function ensureMinimumBlogImageMetas(
  draftBody: string,
  images: DraftImageMeta[],
  options?: ResolveImageRowsOptions,
): DraftImageMeta[] {
  const bodyMinCount = resolveBodyMinCount(options);
  const title = readTitleFromBody(draftBody);
  const headings = extractSectionHeadings(draftBody);
  const rows: DraftImageMeta[] = [...images];

  if (!rows.some((row) => isHeroPlacement(row.placementKey))) {
    rows.unshift(
      placeholderRow(
        {
          placementKey: 'hero',
          altText: `${title} — featured card photograph`,
          description: 'Primary hero thumbnail for blog listings.',
          tags: ['hero'],
        },
        0,
        title,
      ),
    );
  }

  if (!rows.some((row) => isBannerPlacement(row.placementKey))) {
    rows.push(
      placeholderRow(
        {
          placementKey: 'banner',
          altText: `${title} — wide article header scene`,
          description: 'Wide banner image for the article detail page header.',
          tags: ['banner'],
        },
        1,
        title,
      ),
    );
  }

  let bodyRows = rows.filter((row) => isBodyPlacement(row.placementKey));
  bodyRows = sortBodyRowsBySectionOrder(bodyRows, headings);

  let bodyCount = bodyRows.length;
  let sortOrder = Math.max(...rows.map((row) => row.sortOrder), -1) + 1;

  for (const heading of headings) {
    if (bodyCount >= bodyMinCount) break;
    const exists = bodyRows.some(
      (row) =>
        row.sectionHeading?.toLowerCase() === heading.toLowerCase() ||
        row.placementKey?.toLowerCase().includes(heading.toLowerCase()),
    );
    if (exists) continue;

    const newRow = placeholderRow(
      {
        placementKey: `After section: ${heading}`,
        sectionHeading: heading,
        altText: `Professional scene illustrating ${heading}`,
        description: `Editorial photograph supporting "${heading}".`,
        tags: ['section-image'],
      },
      sortOrder++,
      title,
    );
    bodyRows.push(newRow);
    bodyCount += 1;
  }

  while (bodyCount < bodyMinCount) {
    bodyRows.push(
      placeholderRow(
        {
          placementKey: `body-${bodyCount + 1}`,
          altText: `${title} — editorial supporting photograph ${bodyCount + 1}`,
          description: 'Editorial body photograph for article depth.',
          tags: ['body-image'],
        },
        sortOrder++,
        title,
      ),
    );
    bodyCount += 1;
  }

  bodyRows = sortBodyRowsBySectionOrder(bodyRows, headings).slice(0, bodyMinCount);

  const hero = rows.find((row) => isHeroPlacement(row.placementKey));
  const banner = rows.find((row) => isBannerPlacement(row.placementKey));

  const normalized: DraftImageMeta[] = [];
  if (hero) normalized.push({ ...hero, sortOrder: 0, placementKey: 'hero' });
  if (banner) normalized.push({ ...banner, sortOrder: 1, placementKey: 'banner' });
  bodyRows.forEach((row, index) => {
    normalized.push({
      ...row,
      sortOrder: index + 2,
      altText: sanitizeImageAltText(
        row.altText,
        row.sectionHeading
          ? `Professional scene illustrating ${row.sectionHeading}`
          : `${title} — editorial supporting photograph`,
      ),
    });
  });

  return normalized;
}

export function resolveImageRowsFromDraft(
  draftBody: string,
  draftImages: DraftImageMeta[] = [],
  options?: ResolveImageRowsOptions,
): { images: DraftImageMeta[]; bodyWithoutMetadataBlock: string } {
  const bodyWithoutMetadataBlock = stripDraftImageMetadataBlock(draftBody);

  const extracted =
    draftImages.length > 0 ? draftImages : extractDraftImageMetadata(draftBody);
  const salvaged = extracted.length ? extracted : extractDraftImageMetadata(bodyWithoutMetadataBlock);

  const images = ensureMinimumBlogImageMetas(
    bodyWithoutMetadataBlock || draftBody,
    salvaged,
    options,
  );

  return { images, bodyWithoutMetadataBlock };
}
