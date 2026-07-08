"use client";

import { useCallback, useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ApiError } from "@/lib/api/client";
import { countByStatus } from "@/lib/pap/article-status";
import { papArticlesService } from "@/lib/pap/services/pap-articles.service";
import type { PapArticleFilter, PapArticleRow } from "@/lib/pap/types/articles.types";
import { ArticleDetailSheet } from "./article-detail-sheet";
import { ArticlesLibrary } from "./articles-library";

export function ArticlesList() {
  const [filter, setFilter] = useState<PapArticleFilter>("all");
  const [allRows, setAllRows] = useState<PapArticleRow[]>([]);
  const [rows, setRows] = useState<PapArticleRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [publishingId, setPublishingId] = useState<string | null>(null);
  const [selected, setSelected] = useState<PapArticleRow | null>(null);
  const [sheetOpen, setSheetOpen] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [all, filtered] = await Promise.all([
        papArticlesService.listArticles("all"),
        papArticlesService.listArticles(filter),
      ]);
      setAllRows(all);
      setRows(filtered);
      setSelected((current) =>
        current ? (all.find((row) => row.id === current.id) ?? null) : null
      );
    } catch (err) {
      setAllRows([]);
      setRows([]);
      toast.error(err instanceof ApiError ? err.message : "Failed to load articles");
    } finally {
      setLoading(false);
    }
  }, [filter]);

  useEffect(() => {
    void load();
  }, [load]);

  const counts = countByStatus(allRows);

  function openRow(row: PapArticleRow) {
    setSelected(row);
    setSheetOpen(true);
  }

  async function handlePublishNow(row: PapArticleRow) {
    setPublishingId(row.id);
    try {
      const result = await papArticlesService.publishArticle(row.id);
      toast.success("Published to website", { description: result.platformPostUrl });
      await load();
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Publish failed");
    } finally {
      setPublishingId(null);
    }
  }

  return (
    <>
      <div className="flex flex-wrap items-center gap-2">
        {counts.awaiting > 0 ? (
          <Badge variant="outline">{counts.awaiting} awaiting publish</Badge>
        ) : (
          <Badge variant="secondary">No content awaiting publish</Badge>
        )}
        {counts.published > 0 ? (
          <Badge>{counts.published} published</Badge>
        ) : null}
        {counts.failed > 0 ? (
          <Badge variant="destructive">{counts.failed} publish failed</Badge>
        ) : null}
      </div>

      <Card>
        <CardHeader className="space-y-4">
          <div className="space-y-1">
            <p className="text-muted-foreground text-[10px] font-semibold tracking-widest uppercase">
              Blog &amp; webinar library
            </p>
            <CardTitle className="text-lg font-medium">Publish queue</CardTitle>
          </div>
          <Tabs value={filter} onValueChange={(value) => setFilter(value as PapArticleFilter)}>
            <TabsList>
              <TabsTrigger value="all">All</TabsTrigger>
              <TabsTrigger value="pending">Awaiting publish</TabsTrigger>
              <TabsTrigger value="published">Published</TabsTrigger>
              <TabsTrigger value="failed">Failed</TabsTrigger>
            </TabsList>
          </Tabs>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="text-muted-foreground flex items-center gap-2 py-8 text-sm">
              <Loader2 className="size-4 animate-spin" />
              Loading…
            </div>
          ) : (
            <ArticlesLibrary
              rows={rows}
              publishingId={publishingId}
              onSelect={openRow}
              onPublish={handlePublishNow}
            />
          )}
        </CardContent>
      </Card>

      <ArticleDetailSheet
        open={sheetOpen}
        onOpenChange={setSheetOpen}
        articleId={selected?.id ?? null}
        onPublished={load}
      />
    </>
  );
}
