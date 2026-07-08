"use client";

import { GlobeIcon, Loader2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { isArticlePublishable } from "@/lib/pap/article-status";
import type { PapArticleRow } from "@/lib/pap/types/articles.types";

type ArticlePublishButtonProps = {
  row: PapArticleRow;
  publishingId: string | null;
  onPublish: (row: PapArticleRow) => void;
  size?: "sm" | "default";
};

export function ArticlePublishButton({
  row,
  publishingId,
  onPublish,
  size = "sm"
}: ArticlePublishButtonProps) {
  if (!isArticlePublishable(row)) return null;

  const loading = publishingId === row.id;

  return (
    <Button
      type="button"
      size={size}
      variant="outline"
      className="border-[#9FE1CB] bg-[#E1F5EE] text-[#0F6E56] hover:bg-[#E1F5EE]"
      disabled={publishingId !== null}
      onClick={(event) => {
        event.stopPropagation();
        onPublish(row);
      }}>
      {loading ? (
        <Loader2 className="size-4 animate-spin" />
      ) : (
        <>
          <GlobeIcon className="mr-1 size-3.5" />
          Publish now
        </>
      )}
    </Button>
  );
}
