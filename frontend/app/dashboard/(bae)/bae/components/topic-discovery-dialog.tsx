"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Check, FileText, Loader2, Presentation, RefreshCw, Sparkles } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { cn } from "@/lib/utils";
import {
  baeContentService,
  type TopicDiscoverySuggestion,
} from "@/lib/bae/services/bae-content.service";

type TopicDiscoveryDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onTopicAdded: () => void;
};

function SuggestionCard({
  suggestion,
  index,
  addingKey,
  addedKeys,
  onAdd,
}: {
  suggestion: TopicDiscoverySuggestion;
  index: number;
  addingKey: string | null;
  addedKeys: Set<string>;
  onAdd: (suggestion: TopicDiscoverySuggestion, format: "BLOG" | "WEBINAR") => void;
}) {
  const isWebinar = suggestion.suggestedFormat === "WEBINAR";
  const blogKey = `${suggestion.title}|BLOG`;
  const webinarKey = `${suggestion.title}|WEBINAR`;
  const blogAdded = addedKeys.has(blogKey);
  const webinarAdded = addedKeys.has(webinarKey);

  return (
    <Card
      className={cn(
        "gap-0 py-0 shadow-sm transition-colors",
        isWebinar ? "border-violet-500/25" : "border-primary/20",
      )}
    >
      <CardHeader className="gap-3 border-b px-4 py-3">
        <div className="flex items-start justify-between gap-3">
          <div className="flex min-w-0 flex-1 gap-3">
            <div
              className={cn(
                "mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-lg",
                isWebinar ? "bg-violet-500/10 text-violet-700 dark:text-violet-300" : "bg-primary/10 text-primary",
              )}
            >
              {isWebinar ? <Presentation className="size-4" /> : <FileText className="size-4" />}
            </div>
            <div className="min-w-0 space-y-1.5">
              <CardTitle className="text-sm leading-snug font-medium">{suggestion.title}</CardTitle>
              <Badge
                variant={isWebinar ? "default" : "secondary"}
                className={cn(
                  "text-[10px] font-medium",
                  isWebinar && "bg-violet-600 hover:bg-violet-600/90",
                )}
              >
                Suggested {isWebinar ? "webinar" : "blog"}
              </Badge>
            </div>
          </div>
          <span className="text-muted-foreground shrink-0 text-xs tabular-nums">#{index + 1}</span>
        </div>
      </CardHeader>

      <CardContent className="space-y-3 px-4 py-3">
        <p className="text-muted-foreground text-sm leading-relaxed">{suggestion.summary}</p>
        {suggestion.whyNow ? (
          <p className="text-muted-foreground border-l-2 border-primary/30 pl-3 text-xs italic">
            {suggestion.whyNow}
          </p>
        ) : null}
        {suggestion.sourceRefs.length > 0 ? (
          <div className="flex flex-wrap gap-1.5">
            {suggestion.sourceRefs.map((ref) => (
              <Badge key={ref.businessKey} variant="outline" className="text-[10px] font-normal">
                {ref.tier} · {ref.sourceName}
              </Badge>
            ))}
          </div>
        ) : null}
      </CardContent>

      <CardFooter className="gap-2 border-t bg-muted/30 px-4 py-3">
        <Button
          type="button"
          size="sm"
          variant={isWebinar ? "outline" : "default"}
          className={cn("flex-1 sm:flex-none", !isWebinar && "shadow-sm")}
          disabled={blogAdded || addingKey === blogKey}
          onClick={() => onAdd(suggestion, "BLOG")}
        >
          {addingKey === blogKey ? (
            <Loader2 className="size-3.5 animate-spin" />
          ) : blogAdded ? (
            <Check className="size-3.5" />
          ) : (
            <FileText className="size-3.5" />
          )}
          {blogAdded ? "Added as blog" : "Add as blog"}
        </Button>
        <Button
          type="button"
          size="sm"
          variant={isWebinar ? "default" : "outline"}
          className={cn(
            "flex-1 sm:flex-none",
            isWebinar && "bg-violet-600 text-white shadow-sm hover:bg-violet-600/90",
          )}
          disabled={webinarAdded || addingKey === webinarKey}
          onClick={() => onAdd(suggestion, "WEBINAR")}
        >
          {addingKey === webinarKey ? (
            <Loader2 className="size-3.5 animate-spin" />
          ) : webinarAdded ? (
            <Check className="size-3.5" />
          ) : (
            <Presentation className="size-3.5" />
          )}
          {webinarAdded ? "Added as webinar" : "Add as webinar"}
        </Button>
      </CardFooter>
    </Card>
  );
}

export function TopicDiscoveryDialog({ open, onOpenChange, onTopicAdded }: TopicDiscoveryDialogProps) {
  const [progressLabel, setProgressLabel] = useState<string | null>(null);
  const [suggestions, setSuggestions] = useState<TopicDiscoverySuggestion[]>([]);
  const [tiersScanned, setTiersScanned] = useState<string[]>([]);
  const [sourcesFetched, setSourcesFetched] = useState<number | null>(null);
  const [searching, setSearching] = useState(false);
  const [addingKey, setAddingKey] = useState<string | null>(null);
  const [addedKeys, setAddedKeys] = useState<Set<string>>(() => new Set());
  const searchRunRef = useRef(0);
  const cacheRef = useRef<{
    suggestions: TopicDiscoverySuggestion[];
    tiersScanned: string[];
    sourcesFetched: number | null;
  } | null>(null);

  const applyCache = useCallback(() => {
    const cached = cacheRef.current;
    if (!cached?.suggestions.length) return false;
    setSuggestions(cached.suggestions);
    setTiersScanned(cached.tiersScanned);
    setSourcesFetched(cached.sourcesFetched);
    setProgressLabel(null);
    setSearching(false);
    return true;
  }, []);

  const runDiscovery = useCallback(async () => {
    const runId = ++searchRunRef.current;
    cacheRef.current = null;
    setSearching(true);
    setProgressLabel("Starting scan…");
    setSuggestions([]);
    setTiersScanned([]);
    setSourcesFetched(null);

    try {
      const { jobId } = await baeContentService.startTopicDiscovery();
      const finalStatus = await baeContentService.pollDiscoveryJob(jobId, {
        onUpdate: (status) => {
          if (runId !== searchRunRef.current) return;
          setProgressLabel(status.stepLabel ?? "Scanning registry sources…");
        },
      });

      if (runId !== searchRunRef.current) return;

      const result = finalStatus.result;
      if (!result?.suggestions?.length) {
        toast.error("Discovery completed but returned no suggestions");
        setProgressLabel(null);
        return;
      }

      const next = {
        suggestions: result.suggestions,
        tiersScanned: result.tiersScanned ?? [],
        sourcesFetched: result.sourcesFetched ?? null,
      };
      cacheRef.current = next;
      setSuggestions(next.suggestions);
      setTiersScanned(next.tiersScanned);
      setSourcesFetched(next.sourcesFetched);
      setProgressLabel(null);
    } catch (err) {
      if (runId !== searchRunRef.current) return;
      setProgressLabel(null);
      const message = err instanceof Error ? err.message : "Topic discovery failed";
      if (/already queued or running/i.test(message)) {
        toast.message("A discovery scan is already in progress — wait for it to finish or restart the worker.");
      } else {
        toast.error(message);
      }
    } finally {
      if (runId === searchRunRef.current) {
        setSearching(false);
      }
    }
  }, []);

  useEffect(() => {
    if (open) {
      if (!applyCache()) {
        void runDiscovery();
      }
      return;
    }

    searchRunRef.current += 1;
    setSearching(false);
    setProgressLabel(null);
  }, [open, applyCache, runDiscovery]);

  async function handleAdd(suggestion: TopicDiscoverySuggestion, format: "BLOG" | "WEBINAR") {
    const key = `${suggestion.title}|${format}`;
    if (addedKeys.has(key)) return;

    setAddingKey(key);
    try {
      await baeContentService.createTopic({
        topicTitle: suggestion.title,
        topicSummary: [suggestion.summary, suggestion.whyNow].filter(Boolean).join("\n\n"),
        contentFormat: format,
      });
      setAddedKeys((prev) => new Set(prev).add(key));
      toast.success(
        format === "WEBINAR"
          ? `"${suggestion.title}" added as webinar topic`
          : `"${suggestion.title}" added to topic intake`,
      );
      onTopicAdded();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not add topic");
    } finally {
      setAddingKey(null);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex h-[min(92vh,760px)] max-h-[min(92vh,760px)] max-w-2xl flex-col gap-0 overflow-hidden p-0 sm:max-w-2xl">
        <DialogHeader className="shrink-0 space-y-2 border-b bg-muted/20 px-6 py-5">
          <DialogTitle className="flex items-center gap-2.5 text-base">
            <span className="bg-primary/10 text-primary flex size-8 items-center justify-center rounded-lg">
              <Sparkles className="size-4" />
            </span>
            Search latest topics
          </DialogTitle>
          <DialogDescription className="text-left">
            Scans approved registry sources across tiers. Suggestions stay ephemeral until you add one
            to Topic Intake.
          </DialogDescription>
        </DialogHeader>

        <div className="bg-muted/30 flex shrink-0 items-center justify-between gap-3 border-b px-6 py-2.5">
          <p className="text-muted-foreground min-w-0 text-xs leading-relaxed">
            {tiersScanned.length > 0 ? (
              <>
                <span className="text-foreground font-medium">{suggestions.length}</span> ideas · tiers{" "}
                {tiersScanned.join(", ")}
                {sourcesFetched != null ? ` · ${sourcesFetched} excerpts` : null}
              </>
            ) : (
              "Registry-only — no open web search"
            )}
          </p>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="shrink-0 bg-background"
            disabled={searching}
            onClick={() => void runDiscovery()}
          >
            {searching ? <Loader2 className="size-3.5 animate-spin" /> : <RefreshCw className="size-3.5" />}
            Refresh
          </Button>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
          <div className="space-y-3 p-4 pb-6">
            {searching ? (
              <Empty className="border-none py-14">
                <EmptyHeader>
                  <EmptyMedia variant="icon">
                    <Loader2 className="size-6 animate-spin" />
                  </EmptyMedia>
                  <EmptyTitle className="text-base">Scanning sources</EmptyTitle>
                  <EmptyDescription>{progressLabel ?? "Scanning registry sources…"}</EmptyDescription>
                </EmptyHeader>
              </Empty>
            ) : suggestions.length === 0 ? (
              <Empty className="border-dashed py-14">
                <EmptyHeader>
                  <EmptyMedia variant="icon">
                    <Sparkles className="size-5" />
                  </EmptyMedia>
                  <EmptyTitle className="text-base">No suggestions yet</EmptyTitle>
                  <EmptyDescription>Click Refresh to scan approved registry sources.</EmptyDescription>
                </EmptyHeader>
              </Empty>
            ) : (
              suggestions.map((suggestion, index) => (
                <SuggestionCard
                  key={`${index}-${suggestion.title}`}
                  suggestion={suggestion}
                  index={index}
                  addingKey={addingKey}
                  addedKeys={addedKeys}
                  onAdd={(s, format) => void handleAdd(s, format)}
                />
              ))
            )}
          </div>
        </div>

        {!searching && suggestions.length > 0 ? (
          <div className="shrink-0 border-t">
            <div className="flex flex-col gap-2 px-6 py-3 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-muted-foreground text-center text-xs sm:text-left">
                Add as many topics as you like — the list stays until you close or click Refresh.
              </p>
              <Button type="button" variant="outline" size="sm" onClick={() => onOpenChange(false)}>
                Done
              </Button>
            </div>
          </div>
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
