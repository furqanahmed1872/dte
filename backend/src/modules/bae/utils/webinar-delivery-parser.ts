import { countReadableWords } from './draft-meta';
import type { WebinarDeliveryPackDto, WebinarSlideDto } from '../models/webinar-delivery.types';
import {
  WEBINAR_DELIVERY_DURATION_MINUTES,
  WEBINAR_DELIVERY_MAX_SLIDES,
  WEBINAR_DELIVERY_MIN_SCRIPT_WORDS,
  WEBINAR_DELIVERY_MIN_SLIDES,
  WEBINAR_DELIVERY_TARGET_SCRIPT_WORDS,
  WEBINAR_SLIDE_MAX_BULLETS,
  WEBINAR_SLIDE_MIN_BULLET_CHARS,
  WEBINAR_SLIDE_MIN_BULLETS,
  WEBINAR_SLIDE_MIN_DETAIL_CHARS,
} from '../models/webinar-delivery.types';
import { normalizeSlideVisual, validateSlideVisual } from './webinar-slide-visual';

const CUE_PATTERN = />\s*\*\*CUE:\*\*\s*\[Slide\s+(\d+)\]/gi;

function stripCodeFences(raw: string): string {
  return raw
    .trim()
    .replace(/^```(?:json)?\s*\n?/i, '')
    .replace(/\n?```\s*$/i, '')
    .trim();
}

function normalizeSlide(raw: unknown, index: number, totalSlides: number): WebinarSlideDto | null {
  if (!raw || typeof raw !== 'object') return null;
  const row = raw as Record<string, unknown>;
  const slideNumber =
    typeof row.slideNumber === 'number'
      ? row.slideNumber
      : typeof row.slideNumber === 'string'
        ? parseInt(row.slideNumber, 10)
        : index + 1;
  const title = typeof row.title === 'string' ? row.title.trim() : '';
  if (!title) return null;

  const bullets = Array.isArray(row.bullets)
    ? row.bullets
        .filter((b): b is string => typeof b === 'string' && b.trim().length > 0)
        .map((b) => b.trim())
    : [];

  const detail = typeof row.detail === 'string' ? row.detail.trim() : '';
  const highlight =
    typeof row.highlight === 'string' && row.highlight.trim().length > 0
      ? row.highlight.trim()
      : undefined;

  const base: WebinarSlideDto = {
    slideNumber,
    title,
    bullets,
    detail,
    highlight,
  };

  const visual = normalizeSlideVisual(row.visual, base, totalSlides);
  if (visual) {
    base.visual = visual;
  }

  return base;
}

export function parseWebinarSlidesJson(raw: string): WebinarSlideDto[] | null {
  const cleaned = stripCodeFences(raw);
  try {
    const parsed = JSON.parse(cleaned) as Record<string, unknown>;
    const slidesRaw = parsed.slides;
    if (!Array.isArray(slidesRaw) || slidesRaw.length === 0) return null;

    const slides = slidesRaw
      .map((s, i) => normalizeSlide(s, i, slidesRaw.length))
      .filter((s): s is WebinarSlideDto => s != null)
      .sort((a, b) => a.slideNumber - b.slideNumber);

    return slides.length > 0 ? slides : null;
  } catch {
    return null;
  }
}

export function assembleWebinarDeliveryPack(
  slides: WebinarSlideDto[],
  script: string,
): WebinarDeliveryPackDto {
  const trimmedScript = script.trim();
  return {
    durationMinutes: WEBINAR_DELIVERY_DURATION_MINUTES,
    targetWordCount: WEBINAR_DELIVERY_TARGET_SCRIPT_WORDS,
    slides,
    script: trimmedScript,
    generatedAt: new Date().toISOString(),
  };
}

export function parseWebinarDeliveryJson(raw: string): WebinarDeliveryPackDto | null {
  const cleaned = stripCodeFences(raw);
  try {
    const parsed = JSON.parse(cleaned) as Record<string, unknown>;
    const slidesRaw = parsed.slides;
    if (!Array.isArray(slidesRaw) || slidesRaw.length === 0) return null;

    const slides = slidesRaw
      .map((s, i) => normalizeSlide(s, i, slidesRaw.length))
      .filter((s): s is WebinarSlideDto => s != null)
      .sort((a, b) => a.slideNumber - b.slideNumber);

    const script = typeof parsed.script === 'string' ? parsed.script.trim() : '';
    if (!script || slides.length === 0) return null;

    const durationMinutes =
      typeof parsed.durationMinutes === 'number'
        ? parsed.durationMinutes
        : WEBINAR_DELIVERY_DURATION_MINUTES;

    const targetWordCount =
      typeof parsed.targetWordCount === 'number'
        ? parsed.targetWordCount
        : countReadableWords(script);

    return {
      durationMinutes,
      targetWordCount,
      slides,
      script,
      generatedAt: new Date().toISOString(),
    };
  } catch {
    return null;
  }
}

export function validateWebinarSlideDeck(slides: WebinarSlideDto[]): string | null {
  const slideCount = slides.length;
  if (slideCount < WEBINAR_DELIVERY_MIN_SLIDES) {
    return `too few slides (${slideCount}; need ≥${WEBINAR_DELIVERY_MIN_SLIDES})`;
  }
  if (slideCount > WEBINAR_DELIVERY_MAX_SLIDES) {
    return `too many slides (${slideCount}; max ${WEBINAR_DELIVERY_MAX_SLIDES})`;
  }

  const sorted = [...slides].sort((a, b) => a.slideNumber - b.slideNumber);
  for (let i = 0; i < sorted.length; i++) {
    if (sorted[i]!.slideNumber !== i + 1) {
      return `slide numbering must be consecutive 1..${sorted.length}`;
    }
  }

  for (const slide of slides) {
    if (!slide.title.trim()) return `slide ${slide.slideNumber} missing title`;

    if (!slide.detail || slide.detail.length < WEBINAR_SLIDE_MIN_DETAIL_CHARS) {
      return `slide ${slide.slideNumber} detail too short (need ≥${WEBINAR_SLIDE_MIN_DETAIL_CHARS} chars)`;
    }

    if (slide.bullets.length < WEBINAR_SLIDE_MIN_BULLETS) {
      return `slide ${slide.slideNumber} needs ≥${WEBINAR_SLIDE_MIN_BULLETS} bullets`;
    }
    if (slide.bullets.length > WEBINAR_SLIDE_MAX_BULLETS) {
      return `slide ${slide.slideNumber} has too many bullets (max ${WEBINAR_SLIDE_MAX_BULLETS})`;
    }

    for (let b = 0; b < slide.bullets.length; b++) {
      const bullet = slide.bullets[b]!;
      if (bullet.length < WEBINAR_SLIDE_MIN_BULLET_CHARS) {
        return `slide ${slide.slideNumber} bullet ${b + 1} too short (need ≥${WEBINAR_SLIDE_MIN_BULLET_CHARS} chars)`;
      }
    }

    const visualError = validateSlideVisual(slide, slideCount);
    if (visualError) return visualError;
  }

  return null;
}

export function validateWebinarDeliveryPack(pack: WebinarDeliveryPackDto): string | null {
  const slideError = validateWebinarSlideDeck(pack.slides);
  if (slideError) return slideError;

  const scriptWords = countReadableWords(pack.script);
  if (scriptWords < WEBINAR_DELIVERY_MIN_SCRIPT_WORDS) {
    return `script too short (${scriptWords} words; need ≥${WEBINAR_DELIVERY_MIN_SCRIPT_WORDS})`;
  }

  const cueMatches = [...pack.script.matchAll(CUE_PATTERN)];
  const cuedSlides = new Set(cueMatches.map((m) => parseInt(m[1] ?? '0', 10)).filter((n) => n > 0));

  for (const slide of pack.slides) {
    if (!cuedSlides.has(slide.slideNumber)) {
      return `script missing cue for slide ${slide.slideNumber} (${slide.title})`;
    }
  }

  return null;
}

export function isWebinarDeliveryPack(value: unknown): value is WebinarDeliveryPackDto {
  if (!value || typeof value !== 'object') return false;
  const v = value as WebinarDeliveryPackDto;
  return (
    Array.isArray(v.slides) &&
    typeof v.script === 'string' &&
    v.script.trim().length > 0 &&
    v.slides.length > 0
  );
}
