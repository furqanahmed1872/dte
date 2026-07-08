"use client";

import { useState } from "react";
import { Download, Presentation } from "lucide-react";

import { isPlaceholderHeroImage } from "@/lib/bae/blog-draft-preview";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import type { WebinarDeliveryPack } from "@/lib/bae/webinar-delivery-export";
import { countScriptWords, downloadWebinarScript, visualTypeLabel } from "@/lib/bae/webinar-delivery-export";
import { downloadWebinarSlidesPptx } from "@/lib/bae/webinar-slides-pptx";

type WebinarDeliveryPanelProps = {
  title: string;
  pack: WebinarDeliveryPack;
  heroImageUrl?: string | null;
  contentAssetId?: string;
};

export function WebinarDeliveryPanel({ title, pack, heroImageUrl, contentAssetId }: WebinarDeliveryPanelProps) {
  const [pptxLoading, setPptxLoading] = useState(false);
  const scriptWords = countScriptWords(pack.script);
  const hasHero = Boolean(heroImageUrl && !isPlaceholderHeroImage(heroImageUrl));
  const visualSlideCount = pack.slides.filter((s) => s.visual && s.visual.type !== "none").length;

  async function handleDownloadPptx(): Promise<void> {
    setPptxLoading(true);
    try {
      await downloadWebinarSlidesPptx(title, pack, { heroImageUrl, contentAssetId });
    } finally {
      setPptxLoading(false);
    }
  }

  return (
    <section className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-medium">Presenter script &amp; slides</h3>
          <p className="text-muted-foreground text-xs">
            {pack.slides.length} slides · ~{pack.durationMinutes} min · {scriptWords.toLocaleString()}{" "}
            script words · cues synced to slides
            {visualSlideCount > 0 ? ` · ${visualSlideCount} diagram slides` : ""}
            {hasHero ? " · hero on open/close" : ""}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => downloadWebinarScript(title, pack.script)}
          >
            <Download className="mr-1.5 size-3.5" />
            Script (.md)
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={pptxLoading}
            onClick={() => void handleDownloadPptx()}
          >
            <Presentation className="mr-1.5 size-3.5" />
            {pptxLoading ? "Building deck…" : "Slides (.pptx)"}
          </Button>
        </div>
      </div>

      <Tabs defaultValue="script">
        <TabsList className="grid w-full grid-cols-2">
          <TabsTrigger value="script">Presenter script</TabsTrigger>
          <TabsTrigger value="slides">Slide deck ({pack.slides.length})</TabsTrigger>
        </TabsList>

        <TabsContent value="script" className="mt-3">
          <div className="bg-muted/40 max-h-[45vh] overflow-y-auto rounded-md border p-4">
            <pre className="text-sm leading-relaxed whitespace-pre-wrap font-sans">{pack.script}</pre>
          </div>
          <p className="text-muted-foreground mt-2 text-xs">
            Lines starting with <code>&gt; **CUE:**</code> tell Derek when to advance slides.
          </p>
        </TabsContent>

        <TabsContent value="slides" className="mt-3 space-y-3">
          {pack.slides.map((slide) => {
            const visualLabel = visualTypeLabel(slide.visual?.type);
            return (
              <article
                key={slide.slideNumber}
                className="rounded-lg border bg-card p-4 shadow-sm"
              >
                <div className="mb-2 flex flex-wrap items-center gap-2">
                  <Badge variant="secondary" className="font-mono text-[10px]">
                    Slide {String(slide.slideNumber).padStart(2, "0")}
                  </Badge>
                  <h4 className="text-sm font-semibold">{slide.title}</h4>
                  {visualLabel ? (
                    <Badge variant="outline" className="text-[10px]">
                      {visualLabel}
                    </Badge>
                  ) : null}
                </div>
                {slide.detail ? (
                  <p className="text-muted-foreground mb-2 text-sm">{slide.detail}</p>
                ) : null}
                {slide.highlight ? (
                  <p className="mb-2 rounded-md border border-amber-200/80 bg-amber-50 px-3 py-2 text-sm font-medium text-amber-950 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-100">
                    {slide.highlight}
                  </p>
                ) : null}
                {slide.visual && slide.visual.type !== "none" ? (
                  <div className="mb-2 rounded-md border border-dashed bg-muted/30 px-3 py-2 text-xs">
                    {slide.visual.type === "comparison" ? (
                      <div className="grid gap-2 sm:grid-cols-2">
                        <div>
                          <p className="font-medium">{slide.visual.leftLabel ?? "Option A"}</p>
                          <ul className="text-muted-foreground mt-1 list-disc pl-4">
                            {(slide.visual.items ?? []).map((item) => (
                              <li key={item}>{item}</li>
                            ))}
                          </ul>
                        </div>
                        <div>
                          <p className="font-medium">{slide.visual.rightLabel ?? "Option B"}</p>
                          <ul className="text-muted-foreground mt-1 list-disc pl-4">
                            {(slide.visual.compareItems ?? []).map((item) => (
                              <li key={item}>{item}</li>
                            ))}
                          </ul>
                        </div>
                      </div>
                    ) : (
                      <ul className="text-muted-foreground list-disc space-y-0.5 pl-4">
                        {(slide.visual.items ?? []).map((item) => (
                          <li key={item}>{item}</li>
                        ))}
                      </ul>
                    )}
                    <p className="text-muted-foreground mt-2 text-[10px]">
                      Diagram labels are paraphrased from slide bullets — CPA review draft.
                    </p>
                  </div>
                ) : null}
                {slide.bullets.length > 0 ? (
                  <ul className="text-muted-foreground list-disc space-y-1 pl-5 text-sm">
                    {slide.bullets.map((bullet) => (
                      <li key={bullet}>{bullet}</li>
                    ))}
                  </ul>
                ) : null}
              </article>
            );
          })}
        </TabsContent>
      </Tabs>
    </section>
  );
}
