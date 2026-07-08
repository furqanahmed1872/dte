import pptxgen from "pptxgenjs";

import { isPlaceholderHeroImage } from "@/lib/bae/blog-draft-preview";
import { baeContentService } from "@/lib/bae/services/bae-content.service";
import type {
  WebinarDeliveryPack,
  WebinarSlide,
  WebinarSlidesExportOptions,
} from "@/lib/bae/webinar-delivery-export";
import { renderSlideVisual } from "@/lib/bae/webinar-slide-visual-pptx";
import { pickRandomWebinarSlideTheme, type WebinarSlideTheme } from "@/lib/bae/webinar-slide-themes";

const SLIDE_W = 13.33;
const SLIDE_H = 7.5;
const TITLE_LEFT_W = 7.2;
const TITLE_DIVIDER_W = 0.08;
const TITLE_IMAGE_X = TITLE_LEFT_W + TITLE_DIVIDER_W;
const TITLE_IMAGE_W = SLIDE_W - TITLE_IMAGE_X;
const BANNER_HERO_H = 3.35;

function slugify(title: string): string {
  return title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 60);
}

function normalizePptxImageData(dataUrl: string): string {
  if (dataUrl.startsWith("data:image/")) return dataUrl;
  return `data:image/jpeg;base64,${dataUrl}`;
}

async function loadImageDataUrlFromBrowser(url: string): Promise<string | null> {
  try {
    const response = await fetch(url);
    if (!response.ok) return null;
    const blob = await response.blob();
    return await new Promise((resolve) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(typeof reader.result === "string" ? reader.result : null);
      reader.onerror = () => resolve(null);
      reader.readAsDataURL(blob);
    });
  } catch {
    return null;
  }
}

async function resolveHeroImageDataUrl(options?: WebinarSlidesExportOptions): Promise<string | null> {
  if (options?.contentAssetId) {
    try {
      const fromApi = await baeContentService.getHeroImageDataUrl(options.contentAssetId);
      if (fromApi) return normalizePptxImageData(fromApi);
    } catch {
      // fall through
    }
  }

  const url = options?.heroImageUrl;
  if (!url || isPlaceholderHeroImage(url)) return null;

  const fromBrowser = await loadImageDataUrlFromBrowser(url);
  return fromBrowser ? normalizePptxImageData(fromBrowser) : null;
}

/** Fill the frame by cropping — preserves aspect ratio, no stretch. */
function addHeroImageCropped(
  pptx: pptxgen,
  slide: pptxgen.Slide,
  heroDataUrl: string,
  x: number,
  y: number,
  w: number,
  h: number,
  backdropColor: string,
): void {
  slide.addShape(pptx.ShapeType.rect, {
    x,
    y,
    w,
    h,
    fill: { color: backdropColor },
    line: { color: backdropColor, width: 0 },
  });
  slide.addImage({
    data: heroDataUrl,
    x,
    y,
    w,
    h,
    sizing: { type: "cover", w, h },
  });
}

function addBrandFooter(
  slide: pptxgen.Slide,
  slideNum: number,
  total: number,
  theme: WebinarSlideTheme,
): void {
  const { colors, fontFace, footerLabel } = theme;
  slide.addText(footerLabel, {
    x: 0.55,
    y: 6.85,
    w: 7,
    h: 0.35,
    fontSize: 9,
    color: colors.textMuted,
    fontFace,
  });
  slide.addText(`${slideNum} / ${total}`, {
    x: 11.5,
    y: 6.85,
    w: 1.2,
    h: 0.35,
    fontSize: 9,
    color: colors.textMuted,
    fontFace,
    align: "right",
  });
}

function addTitleMetaLine(
  slide: pptxgen.Slide,
  pack: WebinarDeliveryPack,
  theme: WebinarSlideTheme,
  x: number,
  y: number,
  w: number,
  color: string,
): void {
  slide.addText(
    `${pack.durationMinutes}-minute session  ·  ${pack.slides.length} slides  ·  Derek Grills, CPA`,
    { x, y, w, h: 0.5, fontSize: 13, color, fontFace: theme.fontFace },
  );
}

function addTitleSlideSplitHero(
  pptx: pptxgen,
  title: string,
  pack: WebinarDeliveryPack,
  heroDataUrl: string | null,
  theme: WebinarSlideTheme,
): void {
  const { colors, fontFace } = theme;
  const slide = pptx.addSlide();
  slide.background = { color: colors.primary };

  if (heroDataUrl) {
    addHeroImageCropped(
      pptx,
      slide,
      heroDataUrl,
      TITLE_IMAGE_X,
      0,
      TITLE_IMAGE_W,
      SLIDE_H,
      colors.secondaryLight,
    );
    slide.addShape(pptx.ShapeType.rect, {
      x: 0,
      y: 0,
      w: TITLE_LEFT_W,
      h: SLIDE_H,
      fill: { color: colors.primary },
    });
    slide.addShape(pptx.ShapeType.rect, {
      x: TITLE_LEFT_W,
      y: 0,
      w: TITLE_DIVIDER_W,
      h: SLIDE_H,
      fill: { color: colors.secondary },
    });
  } else {
    slide.addShape(pptx.ShapeType.rect, {
      x: 0,
      y: 0,
      w: 0.12,
      h: SLIDE_H,
      fill: { color: colors.secondary },
    });
  }

  const textW = heroDataUrl ? 6.1 : 11.5;
  slide.addText("LIVE WEBINAR", {
    x: 0.65,
    y: 1.35,
    w: textW,
    h: 0.4,
    fontSize: 11,
    bold: true,
    color: colors.secondary,
    fontFace,
    charSpacing: 3,
  });
  slide.addText(title, {
    x: 0.65,
    y: 1.85,
    w: textW,
    h: 1.6,
    fontSize: heroDataUrl ? 28 : 32,
    bold: true,
    color: colors.onPrimary,
    fontFace,
    valign: "top",
  });
  addTitleMetaLine(slide, pack, theme, 0.65, 3.55, textW, colors.onPrimaryMuted);
  slide.addShape(pptx.ShapeType.rect, {
    x: 0.65,
    y: 4.35,
    w: 2.2,
    h: 0.06,
    fill: { color: colors.secondary },
  });
}

function addTitleSlideBannerHero(
  pptx: pptxgen,
  title: string,
  pack: WebinarDeliveryPack,
  heroDataUrl: string | null,
  theme: WebinarSlideTheme,
): void {
  const { colors, fontFace } = theme;
  const slide = pptx.addSlide();
  slide.background = { color: colors.background };

  if (heroDataUrl) {
    addHeroImageCropped(pptx, slide, heroDataUrl, 0, 0, SLIDE_W, BANNER_HERO_H, colors.secondaryLight);
  } else {
    slide.addShape(pptx.ShapeType.rect, {
      x: 0,
      y: 0,
      w: SLIDE_W,
      h: BANNER_HERO_H,
      fill: { color: colors.secondaryLight },
    });
  }

  slide.addShape(pptx.ShapeType.rect, {
    x: 0,
    y: 0,
    w: SLIDE_W,
    h: 0.1,
    fill: { color: colors.primary },
  });

  const contentY = heroDataUrl ? BANNER_HERO_H + 0.35 : 1.2;
  slide.addText("LIVE WEBINAR", {
    x: 0.85,
    y: contentY,
    w: 11.6,
    h: 0.35,
    fontSize: 10,
    bold: true,
    color: colors.secondary,
    fontFace,
    charSpacing: 2,
    align: "center",
  });
  slide.addText(title, {
    x: 0.85,
    y: contentY + 0.45,
    w: 11.6,
    h: 1.5,
    fontSize: 30,
    bold: true,
    color: colors.title,
    fontFace,
    align: "center",
    valign: "top",
  });
  addTitleMetaLine(slide, pack, theme, 0.85, contentY + 2.05, 11.6, colors.textMuted);
  slide.addShape(pptx.ShapeType.rect, {
    x: 5.5,
    y: contentY + 2.55,
    w: 2.3,
    h: 0.05,
    fill: { color: colors.secondary },
  });
}

function addTitleSlide(
  pptx: pptxgen,
  title: string,
  pack: WebinarDeliveryPack,
  heroDataUrl: string | null,
  theme: WebinarSlideTheme,
): void {
  if (theme.titleLayout === "banner-hero") {
    addTitleSlideBannerHero(pptx, title, pack, heroDataUrl, theme);
    return;
  }
  addTitleSlideSplitHero(pptx, title, pack, heroDataUrl, theme);
}

function addClosingSlide(
  pptx: pptxgen,
  title: string,
  heroDataUrl: string | null,
  theme: WebinarSlideTheme,
): void {
  const { colors, fontFace } = theme;
  const slide = pptx.addSlide();
  slide.background = { color: colors.background };

  if (heroDataUrl) {
    addHeroImageCropped(pptx, slide, heroDataUrl, 0, 0, SLIDE_W, BANNER_HERO_H, colors.secondaryLight);
    slide.addShape(pptx.ShapeType.rect, {
      x: 0,
      y: BANNER_HERO_H,
      w: SLIDE_W,
      h: 0.04,
      fill: { color: colors.secondary },
    });
  }

  slide.addShape(pptx.ShapeType.rect, {
    x: 0,
    y: 0,
    w: SLIDE_W,
    h: 0.1,
    fill: { color: colors.primary },
  });

  const textY = heroDataUrl ? BANNER_HERO_H + 0.45 : 1.5;

  slide.addText("Thank You", {
    x: 0.85,
    y: textY,
    w: 11.6,
    h: 0.8,
    fontSize: 36,
    bold: true,
    color: colors.title,
    fontFace,
    align: "center",
  });
  slide.addText(title, {
    x: 0.85,
    y: textY + 0.85,
    w: 11.6,
    h: 0.6,
    fontSize: 16,
    color: colors.textMuted,
    fontFace,
    align: "center",
  });
  slide.addText("Questions welcome  ·  peachstatecpa.com", {
    x: 0.85,
    y: textY + 1.55,
    w: 11.6,
    h: 0.45,
    fontSize: 13,
    color: colors.secondary,
    fontFace,
    align: "center",
  });
}

function hasRenderableVisual(slide: WebinarSlide): boolean {
  return Boolean(slide.visual && slide.visual.type !== "none" && slide.visual.items?.length);
}

function addContentSlideSidebarHeader(
  pptx: pptxgen,
  webinarTitle: string,
  slide: WebinarSlide,
  theme: WebinarSlideTheme,
  withVisual: boolean,
): pptxgen.Slide {
  const { colors, fontFace } = theme;
  const s = pptx.addSlide();
  s.background = { color: colors.background };

  s.addShape(pptx.ShapeType.rect, {
    x: 0,
    y: 0,
    w: 0.1,
    h: SLIDE_H,
    fill: { color: colors.secondary },
  });
  s.addShape(pptx.ShapeType.rect, {
    x: 0.1,
    y: 0,
    w: SLIDE_W,
    h: 0.55,
    fill: { color: colors.primary },
  });
  s.addText(webinarTitle, {
    x: 0.55,
    y: 0.12,
    w: 9,
    h: 0.35,
    fontSize: 9,
    color: colors.onPrimaryMuted,
    fontFace,
  });
  s.addText(`SLIDE ${String(slide.slideNumber).padStart(2, "0")}`, {
    x: 11.2,
    y: 0.12,
    w: 1.5,
    h: 0.35,
    fontSize: 9,
    bold: true,
    color: colors.secondary,
    fontFace,
    align: "right",
  });

  s.addText(slide.title, {
    x: 0.55,
    y: 0.75,
    w: withVisual ? 12.2 : 12,
    h: 0.85,
    fontSize: withVisual ? 22 : 26,
    bold: true,
    color: colors.title,
    fontFace,
    valign: "top",
  });

  return s;
}

function addContentSlideTopBand(
  pptx: pptxgen,
  webinarTitle: string,
  slide: WebinarSlide,
  theme: WebinarSlideTheme,
  withVisual: boolean,
): pptxgen.Slide {
  const { colors, fontFace } = theme;
  const s = pptx.addSlide();
  s.background = { color: colors.background };

  s.addShape(pptx.ShapeType.rect, {
    x: 0,
    y: 0,
    w: SLIDE_W,
    h: 0.7,
    fill: { color: colors.primary },
  });
  s.addText(webinarTitle, {
    x: 0.55,
    y: 0.14,
    w: 8.5,
    h: 0.35,
    fontSize: 9,
    color: colors.onPrimaryMuted,
    fontFace,
  });
  s.addText(`SLIDE ${String(slide.slideNumber).padStart(2, "0")}`, {
    x: 11.0,
    y: 0.14,
    w: 1.8,
    h: 0.35,
    fontSize: 9,
    bold: true,
    color: colors.secondary,
    fontFace,
    align: "right",
  });
  s.addShape(pptx.ShapeType.rect, {
    x: 0,
    y: 0.7,
    w: SLIDE_W,
    h: 0.06,
    fill: { color: colors.secondary },
  });
  s.addText(slide.title, {
    x: 0.55,
    y: 0.95,
    w: withVisual ? 12.2 : 12,
    h: 0.85,
    fontSize: withVisual ? 22 : 26,
    bold: true,
    color: colors.title,
    fontFace,
    valign: "top",
  });

  return s;
}

function addContentSlideClean(
  pptx: pptxgen,
  slide: WebinarSlide,
  theme: WebinarSlideTheme,
  withVisual: boolean,
): pptxgen.Slide {
  const { colors, fontFace } = theme;
  const s = pptx.addSlide();
  s.background = { color: colors.background };

  s.addShape(pptx.ShapeType.rect, {
    x: 0,
    y: 0,
    w: SLIDE_W,
    h: 0.08,
    fill: { color: colors.primary },
  });
  s.addText(`Slide ${String(slide.slideNumber).padStart(2, "0")}`, {
    x: 11.0,
    y: 0.2,
    w: 1.8,
    h: 0.35,
    fontSize: 9,
    color: colors.textMuted,
    fontFace,
    align: "right",
  });
  s.addText(slide.title, {
    x: 0.75,
    y: 0.55,
    w: withVisual ? 12.0 : 11.8,
    h: 0.9,
    fontSize: withVisual ? 24 : 28,
    bold: true,
    color: colors.title,
    fontFace,
    valign: "top",
  });

  return s;
}

function addContentSlideBody(
  s: pptxgen.Slide,
  slide: WebinarSlide,
  theme: WebinarSlideTheme,
  withVisual: boolean,
  textW: number,
  contentTop: number,
  pptx: pptxgen,
  total: number,
): void {
  const { colors, fontFace } = theme;
  const textX = theme.contentLayout === "clean" ? 0.75 : 0.55;
  let top = contentTop;

  if (slide.detail?.trim()) {
    s.addText(slide.detail.trim(), {
      x: textX,
      y: top,
      w: textW,
      h: withVisual ? 0.75 : 0.85,
      fontSize: 12,
      color: colors.text,
      fontFace,
      valign: "top",
      lineSpacingMultiple: 1.15,
    });
    top += withVisual ? 0.82 : 0.95;
  }

  if (slide.highlight?.trim()) {
    s.addShape(pptx.ShapeType.roundRect, {
      x: textX,
      y: top,
      w: textW,
      h: 0.65,
      fill: { color: colors.secondaryLight },
      line: { color: colors.secondary, width: 1 },
      rectRadius: 0.08,
    });
    s.addText(slide.highlight.trim(), {
      x: textX + 0.2,
      y: top + 0.08,
      w: textW - 0.35,
      h: 0.5,
      fontSize: 11,
      bold: true,
      color: colors.title,
      fontFace,
      valign: "middle",
    });
    top += 0.75;
  }

  if (slide.bullets.length > 0) {
    const bulletRows = slide.bullets.map((bullet) => ({
      text: bullet,
      options: {
        bullet: { type: "bullet" as const, color: colors.secondary },
        fontSize: withVisual ? 12 : 14,
        color: colors.text,
        fontFace,
        paraSpaceAfter: 6,
        lineSpacingMultiple: 1.1,
      },
    }));
    s.addText(bulletRows, {
      x: textX,
      y: top,
      w: textW,
      h: SLIDE_H - top - 0.65,
      valign: "top",
    });
  }

  if (withVisual && slide.visual) {
    renderSlideVisual(s, slide.visual, { x: 7.35, y: 1.55, w: 5.45, h: 3.35 }, pptx, theme);
  }

  addBrandFooter(s, slide.slideNumber, total, theme);
}

function addContentSlide(
  pptx: pptxgen,
  webinarTitle: string,
  slide: WebinarSlide,
  total: number,
  theme: WebinarSlideTheme,
): void {
  const withVisual = hasRenderableVisual(slide);
  const textW = withVisual ? 6.6 : theme.contentLayout === "clean" ? 11.5 : 12.2;

  let s: pptxgen.Slide;
  let contentTop: number;

  switch (theme.contentLayout) {
    case "top-band":
      s = addContentSlideTopBand(pptx, webinarTitle, slide, theme, withVisual);
      contentTop = 1.85;
      break;
    case "clean":
      s = addContentSlideClean(pptx, slide, theme, withVisual);
      contentTop = 1.55;
      break;
    default:
      s = addContentSlideSidebarHeader(pptx, webinarTitle, slide, theme, withVisual);
      contentTop = 1.65;
  }

  addContentSlideBody(s, slide, theme, withVisual, textW, contentTop, pptx, total);
}

/**
 * Build and download a branded .pptx deck for CPA review / presentation.
 */
export async function downloadWebinarSlidesPptx(
  title: string,
  pack: WebinarDeliveryPack,
  options?: WebinarSlidesExportOptions,
): Promise<void> {
  const theme = pickRandomWebinarSlideTheme();
  const heroDataUrl = await resolveHeroImageDataUrl(options);

  const pptx = new pptxgen();
  pptx.layout = "LAYOUT_WIDE";
  pptx.author = "Peach State CPA";
  pptx.company = "Peach State CPA";
  pptx.subject = "Webinar slide deck — CPA review draft";
  pptx.title = title;
  pptx.theme = { headFontFace: theme.fontFace, bodyFontFace: theme.fontFace };

  addTitleSlide(pptx, title, pack, heroDataUrl, theme);
  for (const slide of pack.slides) {
    addContentSlide(pptx, title, slide, pack.slides.length, theme);
  }
  addClosingSlide(pptx, title, heroDataUrl, theme);

  const filename = `${slugify(title)}-slides.pptx`;
  await pptx.writeFile({ fileName: filename });
}
