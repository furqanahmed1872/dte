export type DraftImageMeta = {
  imageUrl: string;
  altText: string;
  description?: string;
  tags: string[];
  placementKey?: string;
  sectionHeading?: string;
  sortOrder: number;
};

const IMAGE_METADATA_REGION_RE =
  /<!--\s*BAE_IMAGE_METADATA_START\s*-->([\s\S]*?)<!--\s*BAE_IMAGE_METADATA_END\s*-->/i;

const IMAGE_METADATA_BLOCK_RE =
  /<!--\s*BAE_IMAGE_METADATA_START\s*-->\s*(?:```(?:json)?\s*)?([\s\S]*?)(?:```\s*)?<!--\s*BAE_IMAGE_METADATA_END\s*-->/i;

function normalizeOne(
  item: unknown,
  index: number,
  fallbackPlacement?: string,
  fallbackHeading?: string,
): DraftImageMeta | null {
  if (!item || typeof item !== 'object') return null;
  const record = item as Record<string, unknown>;
  const imageUrl = typeof record.url === 'string' ? record.url.trim() : '';
  const altText = typeof record.alt === 'string' ? record.alt.trim() : '';
  if (!imageUrl || !altText) return null;

  const description =
    typeof record.description === 'string' && record.description.trim()
      ? record.description.trim()
      : typeof record.caption === 'string' && record.caption.trim()
        ? record.caption.trim()
        : undefined;

  const tags = Array.isArray(record.tags)
    ? record.tags.filter((tag): tag is string => typeof tag === 'string').map((tag) => tag.trim()).filter(Boolean)
    : [];

  const placementKey =
    typeof record.placement === 'string' && record.placement.trim()
      ? record.placement.trim()
      : fallbackPlacement;

  const sectionHeading =
    typeof record.sectionHeading === 'string' && record.sectionHeading.trim()
      ? record.sectionHeading.trim()
      : fallbackHeading;

  return {
    imageUrl,
    altText,
    description,
    tags,
    placementKey,
    sectionHeading,
    sortOrder: index,
  };
}

function parseImageMetadataPayload(payload: Record<string, unknown>): DraftImageMeta[] {
  const images: DraftImageMeta[] = [];
  let index = 0;

  const hero = normalizeOne(payload.hero, index, 'hero', undefined);
  if (hero) {
    images.push(hero);
    index += 1;
  }

  const banner = normalizeOne(payload.banner, index, 'banner', undefined);
  if (banner) {
    images.push(banner);
    index += 1;
  }

  if (Array.isArray(payload.body)) {
    for (const item of payload.body) {
      const normalized = normalizeOne(item, index);
      if (!normalized) continue;
      images.push(normalized);
      index += 1;
    }
  }

  if (Array.isArray(payload.images)) {
    for (const item of payload.images) {
      const normalized = normalizeOne(item, index);
      if (!normalized) continue;
      images.push(normalized);
      index += 1;
    }
  }

  return images;
}

/** Remove source-attribution lines injected into the JSON metadata region. */
export function sanitizeMetadataJsonText(text: string): string {
  return text
    .split('\n')
    .filter((line) => {
      const trimmed = line.trim();
      return !trimmed.startsWith('> **Source:**') && !/^>\s*\*\*Source:\*\*/i.test(trimmed);
    })
    .join('\n')
    .replace(/\s*<!--\s*bae:S\d+\s*-->/gi, '');
}

function unwrapMetadataJsonPayload(regionContent: string): string {
  let payload = regionContent.trim();
  payload = payload.replace(/^```(?:json)?\s*/i, '');
  payload = payload.replace(/\s*```\s*$/i, '');
  return payload.trim();
}

function parseMetadataRegion(regionContent: string): DraftImageMeta[] {
  const raw = unwrapMetadataJsonPayload(regionContent);
  const attempts = [raw, sanitizeMetadataJsonText(raw)];

  for (const candidate of attempts) {
    try {
      const parsed = JSON.parse(candidate) as Record<string, unknown>;
      const images = parseImageMetadataPayload(parsed);
      if (images.length) return images;
    } catch {
      // try sanitized payload next
    }
  }

  return [];
}

/** Temporarily remove the metadata region so draft normalization does not inject source lines into JSON. */
export function isolateImageMetadataBlock(markdown: string): {
  body: string;
  metadataBlock: string | null;
} {
  const match = markdown.match(IMAGE_METADATA_REGION_RE);
  if (!match || match.index == null) {
    return { body: markdown, metadataBlock: null };
  }

  const start = match.index;
  const end = start + match[0].length;
  let metadataBlock = match[0].trim();
  if (match[1]) {
    const cleanedInner = sanitizeMetadataJsonText(match[1]);
    if (cleanedInner !== match[1]) {
      metadataBlock = metadataBlock.replace(match[1], cleanedInner);
    }
  }

  return {
    body: `${markdown.slice(0, start)}${markdown.slice(end)}`.trim(),
    metadataBlock,
  };
}

export function reattachImageMetadataBlock(body: string, metadataBlock: string | null): string {
  if (!metadataBlock?.trim()) return body.trim();
  return `${body.trim()}\n\n${metadataBlock.trim()}\n`;
}

export function extractDraftImageMetadata(markdown: string): DraftImageMeta[] {
  const regionMatch = markdown.match(IMAGE_METADATA_REGION_RE);
  if (regionMatch?.[1]) {
    const fromRegion = parseMetadataRegion(regionMatch[1]);
    if (fromRegion.length) return fromRegion;
  }

  const blockMatch = markdown.match(IMAGE_METADATA_BLOCK_RE);
  if (!blockMatch?.[1]) return [];

  return parseMetadataRegion(blockMatch[1]);
}

export function stripDraftImageMetadataBlock(markdown: string): string {
  return markdown.replace(IMAGE_METADATA_REGION_RE, '').trim();
}
