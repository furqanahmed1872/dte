import type {
  WebinarSlideDto,
  WebinarSlideVisualDto,
  WebinarSlideVisualType,
} from '../models/webinar-delivery.types';
import {
  WEBINAR_SLIDE_VISUAL_MAX_ITEM_CHARS,
  WEBINAR_SLIDE_VISUAL_MAX_ITEMS,
  WEBINAR_SLIDE_VISUAL_MIN_ITEM_CHARS,
  WEBINAR_SLIDE_VISUAL_MIN_ITEMS,
  WEBINAR_SLIDE_VISUAL_TYPES,
} from '../models/webinar-delivery.types';

const SENSITIVE_PHRASES = [
  'guaranteed',
  'guarantee',
  'you will save',
  'always deductible',
  'never taxable',
  'risk-free',
  'no audit',
  'audit-proof',
] as const;

const NUMERIC_PATTERN = /\$[\d,]+(?:\.\d+)?|\b\d+(?:\.\d+)?%/g;

function tokenize(text: string): Set<string> {
  return new Set(
    text
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, ' ')
      .split(/\s+/)
      .filter((w) => w.length >= 4),
  );
}

function slideGroundingText(slide: WebinarSlideDto): string {
  return [slide.detail, ...slide.bullets, slide.highlight ?? ''].filter(Boolean).join(' ');
}

function containsSensitivePhrase(text: string): boolean {
  const lower = text.toLowerCase();
  return SENSITIVE_PHRASES.some((phrase) => lower.includes(phrase));
}

function containsUngroundedNumbers(text: string, grounding: string): boolean {
  const itemNums = text.match(NUMERIC_PATTERN) ?? [];
  if (itemNums.length === 0) return false;
  const ground = grounding.toLowerCase();
  return itemNums.some((num) => !ground.includes(num.toLowerCase()));
}

function isGroundedInSlide(item: string, slide: WebinarSlideDto): boolean {
  const itemTokens = tokenize(item);
  const groundTokens = tokenize(slideGroundingText(slide));
  if (itemTokens.size === 0) return false;

  let overlap = 0;
  for (const token of itemTokens) {
    if (groundTokens.has(token)) overlap += 1;
  }
  return overlap >= 1;
}

function sanitizeVisualLabel(raw: string): string {
  return raw.replace(/\s+/g, ' ').trim().slice(0, WEBINAR_SLIDE_VISUAL_MAX_ITEM_CHARS);
}

function sanitizeVisualItems(items: string[], slide: WebinarSlideDto): string[] {
  const grounding = slideGroundingText(slide);
  const cleaned: string[] = [];

  for (const raw of items) {
    const label = sanitizeVisualLabel(raw);
    if (label.length < WEBINAR_SLIDE_VISUAL_MIN_ITEM_CHARS) continue;
    if (containsSensitivePhrase(label)) continue;
    if (containsUngroundedNumbers(label, grounding)) continue;
    if (!isGroundedInSlide(label, slide)) continue;
    cleaned.push(label);
  }

  return cleaned.slice(0, WEBINAR_SLIDE_VISUAL_MAX_ITEMS);
}

function isStructuralSlide(slide: WebinarSlideDto, totalSlides: number): boolean {
  if (slide.slideNumber === 1) return true;
  if (slide.slideNumber >= totalSlides - 2) return true;
  const title = slide.title.toLowerCase();
  return (
    title.includes('q&a') ||
    title.includes('questions') ||
    title.includes('thank you') ||
    title.includes('next step') ||
    title.includes('recap') ||
    title.includes('summary')
  );
}

function parseVisualType(value: unknown): WebinarSlideVisualType {
  if (typeof value !== 'string') return 'none';
  const normalized = value.trim().toLowerCase() as WebinarSlideVisualType;
  return WEBINAR_SLIDE_VISUAL_TYPES.includes(normalized) ? normalized : 'none';
}

function readStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.filter((v): v is string => typeof v === 'string');
}

/**
 * Normalize LLM visual output: drop unsafe labels, coerce invalid types, structural slides → none.
 */
export function normalizeSlideVisual(
  raw: unknown,
  slide: WebinarSlideDto,
  totalSlides: number,
): WebinarSlideVisualDto | undefined {
  if (isStructuralSlide(slide, totalSlides)) {
    return undefined;
  }

  if (!raw || typeof raw !== 'object') return undefined;

  const row = raw as Record<string, unknown>;
  const type = parseVisualType(row.type);
  if (type === 'none') return undefined;

  const items = sanitizeVisualItems(readStringArray(row.items), slide);
  const compareItems = sanitizeVisualItems(readStringArray(row.compareItems), slide);

  if (type === 'comparison') {
    if (
      items.length < WEBINAR_SLIDE_VISUAL_MIN_ITEMS ||
      compareItems.length < WEBINAR_SLIDE_VISUAL_MIN_ITEMS
    ) {
      return undefined;
    }
    const leftLabel =
      typeof row.leftLabel === 'string' ? sanitizeVisualLabel(row.leftLabel) : 'Option A';
    const rightLabel =
      typeof row.rightLabel === 'string' ? sanitizeVisualLabel(row.rightLabel) : 'Option B';
    return { type, items, compareItems, leftLabel, rightLabel };
  }

  if (type === 'timeline' || type === 'flowchart' || type === 'icon-list') {
    if (items.length < WEBINAR_SLIDE_VISUAL_MIN_ITEMS) return undefined;
    return { type, items };
  }

  return undefined;
}

export function validateSlideVisual(
  slide: WebinarSlideDto,
  totalSlides: number,
): string | null {
  if (!slide.visual) return null;
  if (isStructuralSlide(slide, totalSlides)) {
    return `slide ${slide.slideNumber} must not include a visual (structural slide)`;
  }

  const { type, items = [], compareItems = [] } = slide.visual;

  if (type === 'comparison') {
    if (items.length < WEBINAR_SLIDE_VISUAL_MIN_ITEMS || compareItems.length < WEBINAR_SLIDE_VISUAL_MIN_ITEMS) {
      return `slide ${slide.slideNumber} comparison visual needs ≥${WEBINAR_SLIDE_VISUAL_MIN_ITEMS} items per column`;
    }
  } else if (items.length < WEBINAR_SLIDE_VISUAL_MIN_ITEMS) {
    return `slide ${slide.slideNumber} ${type} visual needs ≥${WEBINAR_SLIDE_VISUAL_MIN_ITEMS} grounded items`;
  }

  for (const item of [...items, ...compareItems]) {
    if (containsSensitivePhrase(item)) {
      return `slide ${slide.slideNumber} visual contains sensitive phrasing`;
    }
    if (containsUngroundedNumbers(item, slideGroundingText(slide))) {
      return `slide ${slide.slideNumber} visual contains ungrounded numeric claim`;
    }
    if (!isGroundedInSlide(item, slide)) {
      return `slide ${slide.slideNumber} visual item not grounded in slide bullets`;
    }
  }

  return null;
}

export function countTeachingVisuals(slides: WebinarSlideDto[]): number {
  return slides.filter((s) => s.visual && s.visual.type !== 'none').length;
}
