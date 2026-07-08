import type pptxgen from "pptxgenjs";

import type { WebinarSlideVisual } from "@/lib/bae/webinar-delivery-export";
import type { WebinarSlideTheme } from "@/lib/bae/webinar-slide-themes";

type VisualBounds = {
  x: number;
  y: number;
  w: number;
  h: number;
};

function addFlowchart(
  slide: pptxgen.Slide,
  visual: WebinarSlideVisual,
  bounds: VisualBounds,
  pptx: pptxgen,
  theme: WebinarSlideTheme,
): void {
  const { colors, fontFace } = theme;
  const items = visual.items ?? [];
  if (items.length === 0) return;

  const boxH = Math.min(0.72, (bounds.h - 0.2) / items.length - 0.12);
  const gap = 0.18;
  let y = bounds.y;

  for (let i = 0; i < items.length; i++) {
    slide.addShape(pptx.ShapeType.roundRect, {
      x: bounds.x,
      y,
      w: bounds.w,
      h: boxH,
      fill: { color: colors.surface },
      line: { color: colors.secondary, width: 1.25 },
      rectRadius: 0.06,
    });
    slide.addText(items[i] ?? "", {
      x: bounds.x + 0.12,
      y: y + 0.08,
      w: bounds.w - 0.24,
      h: boxH - 0.16,
      fontSize: 10,
      color: colors.text,
      fontFace,
      valign: "middle",
    });

    if (i < items.length - 1) {
      const arrowY = y + boxH + 0.02;
      slide.addShape(pptx.ShapeType.line, {
        x: bounds.x + bounds.w / 2,
        y: arrowY,
        w: 0,
        h: gap - 0.04,
        line: { color: colors.secondary, width: 1.5, endArrowType: "triangle" },
      });
    }

    y += boxH + gap;
  }
}

function addTimeline(
  slide: pptxgen.Slide,
  visual: WebinarSlideVisual,
  bounds: VisualBounds,
  pptx: pptxgen,
  theme: WebinarSlideTheme,
): void {
  const { colors, fontFace } = theme;
  const items = visual.items ?? [];
  if (items.length === 0) return;

  const lineY = bounds.y + bounds.h * 0.35;
  slide.addShape(pptx.ShapeType.line, {
    x: bounds.x,
    y: lineY,
    w: bounds.w,
    h: 0,
    line: { color: colors.secondary, width: 2 },
  });

  const step = bounds.w / items.length;

  for (let i = 0; i < items.length; i++) {
    const cx = bounds.x + step * i + step / 2;
    slide.addShape(pptx.ShapeType.ellipse, {
      x: cx - 0.12,
      y: lineY - 0.12,
      w: 0.24,
      h: 0.24,
      fill: { color: colors.secondary },
      line: { color: colors.primary, width: 1 },
    });
    slide.addText(String(i + 1), {
      x: cx - 0.12,
      y: lineY - 0.12,
      w: 0.24,
      h: 0.24,
      fontSize: 9,
      bold: true,
      color: colors.white,
      fontFace,
      align: "center",
      valign: "middle",
    });
    slide.addText(items[i] ?? "", {
      x: cx - step / 2 + 0.05,
      y: lineY + 0.2,
      w: step - 0.1,
      h: bounds.h - (lineY - bounds.y) - 0.25,
      fontSize: 9,
      color: colors.text,
      fontFace,
      align: "center",
      valign: "top",
    });
  }
}

function addIconList(
  slide: pptxgen.Slide,
  visual: WebinarSlideVisual,
  bounds: VisualBounds,
  pptx: pptxgen,
  theme: WebinarSlideTheme,
): void {
  const { colors, fontFace } = theme;
  const items = visual.items ?? [];
  if (items.length === 0) return;

  const rowH = Math.min(0.85, bounds.h / items.length - 0.08);
  let y = bounds.y;

  for (const item of items) {
    slide.addShape(pptx.ShapeType.ellipse, {
      x: bounds.x,
      y: y + 0.08,
      w: 0.28,
      h: 0.28,
      fill: { color: colors.secondaryLight },
      line: { color: colors.secondary, width: 1 },
    });
    slide.addText("●", {
      x: bounds.x,
      y: y + 0.08,
      w: 0.28,
      h: 0.28,
      fontSize: 10,
      color: colors.secondary,
      fontFace,
      align: "center",
      valign: "middle",
    });
    slide.addText(item, {
      x: bounds.x + 0.38,
      y: y + 0.04,
      w: bounds.w - 0.42,
      h: rowH,
      fontSize: 10,
      color: colors.text,
      fontFace,
      valign: "middle",
    });
    y += rowH + 0.06;
  }
}

function addComparison(
  slide: pptxgen.Slide,
  visual: WebinarSlideVisual,
  bounds: VisualBounds,
  pptx: pptxgen,
  theme: WebinarSlideTheme,
): void {
  const { colors, fontFace } = theme;
  const leftItems = visual.items ?? [];
  const rightItems = visual.compareItems ?? [];
  const colW = (bounds.w - 0.2) / 2;
  const leftX = bounds.x;
  const rightX = bounds.x + colW + 0.2;

  for (const [idx, x, label, items] of [
    [0, leftX, visual.leftLabel ?? "Option A", leftItems],
    [1, rightX, visual.rightLabel ?? "Option B", rightItems],
  ] as const) {
    slide.addShape(pptx.ShapeType.roundRect, {
      x,
      y: bounds.y,
      w: colW,
      h: bounds.h,
      fill: { color: idx === 0 ? colors.secondaryLight : colors.surface },
      line: { color: colors.secondary, width: 1 },
      rectRadius: 0.06,
    });
    slide.addText(label, {
      x: x + 0.1,
      y: bounds.y + 0.1,
      w: colW - 0.2,
      h: 0.35,
      fontSize: 11,
      bold: true,
      color: colors.title,
      fontFace,
    });

    const bulletRows = items.map((text) => ({
      text,
      options: {
        bullet: { type: "bullet" as const, color: colors.secondary },
        fontSize: 9,
        color: colors.text,
        fontFace,
        paraSpaceAfter: 4,
      },
    }));

    slide.addText(bulletRows, {
      x: x + 0.12,
      y: bounds.y + 0.48,
      w: colW - 0.24,
      h: bounds.h - 0.58,
      valign: "top",
    });
  }
}

/** Render a programmatic slide visual in the given bounds. */
export function renderSlideVisual(
  slide: pptxgen.Slide,
  visual: WebinarSlideVisual,
  bounds: VisualBounds,
  pptx: pptxgen,
  theme: WebinarSlideTheme,
): void {
  slide.addShape(pptx.ShapeType.roundRect, {
    x: bounds.x - 0.08,
    y: bounds.y - 0.08,
    w: bounds.w + 0.16,
    h: bounds.h + 0.16,
    fill: { color: theme.colors.surface },
    line: { color: theme.colors.line, width: 0.75 },
    rectRadius: 0.08,
  });

  switch (visual.type) {
    case "flowchart":
      addFlowchart(slide, visual, bounds, pptx, theme);
      break;
    case "timeline":
      addTimeline(slide, visual, bounds, pptx, theme);
      break;
    case "icon-list":
      addIconList(slide, visual, bounds, pptx, theme);
      break;
    case "comparison":
      addComparison(slide, visual, bounds, pptx, theme);
      break;
    default:
      break;
  }
}
