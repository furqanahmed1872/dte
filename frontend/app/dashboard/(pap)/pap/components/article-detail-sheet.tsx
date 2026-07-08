"use client";

import { useCallback, useEffect, useState } from "react";
import { GlobeIcon, Loader2 } from "lucide-react";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle
} from "@/components/ui/sheet";
import { articleStatusLabel, articleStatusVariant, papContentTypeLabel } from "@/lib/pap/article-status";
import { papArticlesService } from "@/lib/pap/services/pap-articles.service";
import type { PapArticleDetail } from "@/lib/pap/types/articles.types";

type ArticleDetailSheetProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  articleId: string | null;
  onPublished?: () => Promise<void>;
};

export function ArticleDetailSheet({
  open,
  onOpenChange,
  articleId,
  onPublished
}: ArticleDetailSheetProps) {
  const [detail, setDetail] = useState<PapArticleDetail | null>(null);
  const [loading, setLoading] = useState(false);
  const [publishing, setPublishing] = useState(false);

  const load = useCallback(async () => {
    if (!articleId || !open) return;
    setLoading(true);
    try {
      const data = await papArticlesService.getArticle(articleId);
      setDetail(data);
    } catch (err) {
      setDetail(null);
      toast.error(err instanceof Error ? err.message : "Could not load article");
    } finally {
      setLoading(false);
    }
  }, [articleId, open]);

  useEffect(() => {
    void load();
  }, [load]);

  const isScheduledFuture =
    detail?.scheduledAt != null && new Date(detail.scheduledAt) > new Date();

  async function handlePublishNow() {
    if (!detail) return;
    setPublishing(true);
    try {
      const result = await papArticlesService.publishArticle(detail.id);
      toast.success("Published to website", { description: result.platformPostUrl });
      await load();
      await onPublished?.();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Publish failed");
    } finally {
      setPublishing(false);
    }
  }

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="flex w-full flex-col overflow-hidden sm:max-w-xl">
        {loading ? (
          <div className="text-muted-foreground flex items-center gap-2 p-6 text-sm">
            <Loader2 className="size-4 animate-spin" />
            Loading article…
          </div>
        ) : detail ? (
          <>
            <SheetHeader className="shrink-0 space-y-2 border-b pb-4">
              <div className="flex flex-wrap gap-2 pr-8">
                <Badge variant="outline">{papContentTypeLabel(detail.platform)}</Badge>
                <Badge variant={articleStatusVariant(detail)}>
                  {articleStatusLabel(detail)}
                </Badge>
              </div>
              <SheetTitle className="text-left text-base">{detail.title}</SheetTitle>
              <SheetDescription className="text-left">
                Ingest audit for BAE-approved content. Publish now or wait for the scheduled time.
              </SheetDescription>
            </SheetHeader>

            <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-4 py-5">
              {detail.status === "PENDING" && isScheduledFuture ? (
                <div className="rounded-md border border-amber-200 bg-amber-50 p-3 text-sm text-amber-950">
                  Scheduled for {new Date(detail.scheduledAt!).toLocaleString()}. You can publish
                  early with <strong>Publish now</strong> below.
                </div>
              ) : null}

              {detail.status === "PENDING" && !isScheduledFuture ? (
                <div className="rounded-md border border-blue-200 bg-blue-50 p-3 text-sm text-blue-950">
                  Awaiting publish — not on the live site yet.
                </div>
              ) : null}

              <div className="space-y-1 rounded-lg border p-3 text-sm">
                <p className="font-medium">CTA / destination</p>
                <p>{detail.ctaText}</p>
                <p className="text-muted-foreground break-all text-xs">{detail.destinationUrl}</p>
                {detail.trackingCode ? (
                  <p className="text-muted-foreground font-mono text-xs">{detail.trackingCode}</p>
                ) : null}
              </div>

              <div className="space-y-2">
                <p className="text-sm font-medium">
                  {detail.platform === "WEBINAR" ? "Webinar body" : "Article body"} (from BAE)
                </p>
                <div className="bg-muted/40 max-h-[50vh] overflow-y-auto rounded-md border p-4">
                  <pre className="text-xs leading-relaxed whitespace-pre-wrap font-sans">
                    {detail.body}
                  </pre>
                </div>
              </div>

              {detail.platformUrl && detail.status === "PUBLISHED" ? (
                <div className="rounded-md border border-green-200 bg-green-50 p-3 text-sm text-green-900">
                  <p className="font-medium">Published URL</p>
                  <a
                    href={detail.platformUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-1 inline-block break-all font-medium underline-offset-4 hover:underline">
                    {detail.platformUrl}
                  </a>
                </div>
              ) : null}

              {detail.publishedAt ? (
                <p className="text-muted-foreground text-xs">
                  Published at {new Date(detail.publishedAt).toLocaleString()}
                </p>
              ) : null}

              {detail.status === "FAILED" ? (
                <p className="text-muted-foreground text-xs">
                  Last publish failed. Use Publish now to retry.
                </p>
              ) : null}
            </div>

            <SheetFooter className="shrink-0 flex-row gap-2 border-t px-4 py-4">
              <Button variant="outline" onClick={() => onOpenChange(false)}>
                Close
              </Button>
              {detail.status === "PENDING" || detail.status === "FAILED" ? (
                <Button
                  className="border-[#9FE1CB] bg-[#E1F5EE] text-[#0F6E56] hover:bg-[#E1F5EE]"
                  disabled={publishing}
                  onClick={() => void handlePublishNow()}>
                  {publishing ? (
                    <Loader2 className="size-4 animate-spin" />
                  ) : (
                    <>
                      <GlobeIcon className="mr-1 size-4" />
                      Publish now
                    </>
                  )}
                </Button>
              ) : null}
            </SheetFooter>
          </>
        ) : (
          <p className="text-muted-foreground p-6 text-sm">Article not found.</p>
        )}
      </SheetContent>
    </Sheet>
  );
}
