export const WEBINAR_SLIDE_VISUAL_TYPES = [
  "none",
  "icon-list",
  "timeline",
  "flowchart",
  "comparison",
] as const;

export type WebinarSlideVisualType = (typeof WEBINAR_SLIDE_VISUAL_TYPES)[number];

export type WebinarSlideVisual = {
  type: WebinarSlideVisualType;
  items?: string[];
  compareItems?: string[];
  leftLabel?: string;
  rightLabel?: string;
};

export type WebinarSlide = {
  slideNumber: number;
  title: string;
  bullets: string[];
  /** Present on newly generated decks; older packs may omit. */
  detail?: string;
  highlight?: string;
  visual?: WebinarSlideVisual;
};

export type WebinarDeliveryPack = {
  durationMinutes: number;
  targetWordCount: number;
  slides: WebinarSlide[];
  script: string;
  generatedAt: string;
};

export type WebinarSlidesExportOptions = {
  /** Webinar hero image — reused on welcome and closing slides when not a placeholder. */
  heroImageUrl?: string | null;
  /** Content asset id — loads hero via API when browser CORS blocks CDN fetch. */
  contentAssetId?: string;
};

function slugify(title: string): string {
  return title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 60);
}

function downloadBlob(filename: string, content: string, mime: string): void {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  URL.revokeObjectURL(url);
}

export function downloadWebinarScript(title: string, script: string): void {
  downloadBlob(`${slugify(title)}-presenter-script.md`, script, "text/markdown;charset=utf-8");
}

export function countScriptWords(script: string): number {
  return script
    .replace(/>\s*\*\*CUE:\*\*[^\n]*/gi, "")
    .split(/\s+/)
    .filter(Boolean).length;
}

export function visualTypeLabel(type: WebinarSlideVisualType | undefined): string | null {
  if (!type || type === "none") return null;
  const labels: Record<Exclude<WebinarSlideVisualType, "none">, string> = {
    "icon-list": "Icon list",
    timeline: "Timeline",
    flowchart: "Process flow",
    comparison: "Comparison",
  };
  return labels[type];
}
