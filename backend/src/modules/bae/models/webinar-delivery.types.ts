/** Programmatic slide visuals — no AI-generated charts or invented metrics. */
export const WEBINAR_SLIDE_VISUAL_TYPES = [
  'none',
  'icon-list',
  'timeline',
  'flowchart',
  'comparison',
] as const;

export type WebinarSlideVisualType = (typeof WEBINAR_SLIDE_VISUAL_TYPES)[number];

/** Structured visual rendered from approved slide text — not standalone claims. */
export type WebinarSlideVisualDto = {
  type: WebinarSlideVisualType;
  /** Labels for timeline / flowchart / comparison left column (from bullets only). */
  items?: string[];
  /** Comparison right column — must pair with items. */
  compareItems?: string[];
  leftLabel?: string;
  rightLabel?: string;
};

/** Single slide in a BAE webinar delivery pack — synced with presenter script cues. */
export type WebinarSlideDto = {
  slideNumber: number;
  title: string;
  bullets: string[];
  /** 1–2 sentence context shown on the slide (not just a title). */
  detail: string;
  /** Optional key takeaway / callout box on teaching slides. */
  highlight?: string;
  /** Optional programmatic visual — grounded in bullets; welcome/Q&A/close use none. */
  visual?: WebinarSlideVisualDto;
};

export const WEBINAR_SLIDE_MIN_BULLETS = 3;
export const WEBINAR_SLIDE_MAX_BULLETS = 5;
export const WEBINAR_SLIDE_MIN_DETAIL_CHARS = 50;
export const WEBINAR_SLIDE_MIN_BULLET_CHARS = 20;
export const WEBINAR_SLIDE_VISUAL_MIN_ITEMS = 2;
export const WEBINAR_SLIDE_VISUAL_MAX_ITEMS = 5;
export const WEBINAR_SLIDE_VISUAL_MIN_ITEM_CHARS = 12;
export const WEBINAR_SLIDE_VISUAL_MAX_ITEM_CHARS = 72;

/** Presenter script + slide deck generated alongside the webinar detail page draft. */
export type WebinarDeliveryPackDto = {
  durationMinutes: number;
  targetWordCount: number;
  slides: WebinarSlideDto[];
  /** Markdown script with [CUE: Slide NN — title] lines synced to slides. */
  script: string;
  generatedAt: string;
};

export const WEBINAR_DELIVERY_DURATION_MINUTES = 50;
export const WEBINAR_DELIVERY_MIN_SLIDES = 14;
export const WEBINAR_DELIVERY_MAX_SLIDES = 28;
export const WEBINAR_DELIVERY_MIN_SCRIPT_WORDS = 4000;
export const WEBINAR_DELIVERY_TARGET_SCRIPT_WORDS = 5000;
