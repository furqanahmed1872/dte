"use client";

import { useEffect, useState, type ReactNode } from "react";
import { Calendar, Clock, ExternalLink, Globe, Loader2, Pencil, User } from "lucide-react";

import {
  parseBlogDraftForReviewPreview,
  type BlogPreviewBlock,
  type ParsedSourceAttribution,
  type SourceUrlCatalogItem,
  isPlaceholderHeroImage,
} from "@/lib/bae/blog-draft-preview";
import {
  isWebinarDraftMarkdown,
  parseWebinarDraftForReviewPreview,
} from "@/lib/bae/webinar-draft-preview";
import { buildSourceDeepLink } from "@/lib/bae/excerpt-highlight";
import type {
  DraftBlockAttribution,
  DraftImageMeta,
  SourceExcerptPreview,
} from "@/lib/bae/types/dashboard.types";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";

type BlogDraftPreviewPanelProps = {
  markdown: string;
  categoryLabel?: string;
  excerptFallback?: string;
  titleFallback?: string;
  versionNumber?: number;
  heroImageUrl?: string | null;
  contentAssetId?: string;
  sourceCatalog?: SourceUrlCatalogItem[];
  sourceExcerpts?: SourceExcerptPreview[];
  blockAttributions?: DraftBlockAttribution[];
  images?: DraftImageMeta[];
  onRegenerateSection?: (selectedText: string, instruction?: string) => Promise<void>;
  sectionRegenerating?: boolean;
  sectionRegenError?: string | null;
  onClearSectionRegenError?: () => void;
  /** Approval sidebar: hide sources, tags, author bio, and CPA footer */
  reviewContext?: boolean;
};

const EDITABLE_BLOCK_KINDS = new Set<BlogPreviewBlock["kind"]>([
  "intro",
  "paragraph",
  "bullet",
  "quote",
  "heading",
]);

type BlockEditProps = {
  activeBlockKey: string | null;
  setActiveBlockKey: (key: string | null) => void;
  instruction: string;
  setInstruction: (value: string) => void;
  onRegenerateSection?: (selectedText: string, instruction?: string) => Promise<void>;
  sectionRegenerating?: boolean;
  sectionRegenError?: string | null;
  onClearSectionRegenError?: () => void;
};

function blockKeyFor(block: BlogPreviewBlock): string {
  return `block-${block.blockIndex}`;
}

function tryHostname(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
}

function SourceAttribution({ source }: { source: ParsedSourceAttribution }) {
  const pageUrl = source.url?.trim();
  const href = pageUrl ? buildSourceDeepLink(pageUrl, source.fragment) : undefined;
  const linkLabel = source.website || (pageUrl ? tryHostname(pageUrl) : null);

  const inner = (
    <>
      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 font-medium text-orange-900">
        <Globe className="size-3.5 shrink-0 text-orange-600" />
        <span>Source: {source.organization}</span>
        {source.sourceRef ? (
          <Badge variant="outline" className="h-5 px-1.5 text-[10px] font-normal">
            {source.sourceRef}
          </Badge>
        ) : null}
        {href && linkLabel ? (
          <span className="inline-flex items-center gap-0.5 font-normal text-orange-700/90">
            · {linkLabel}
            <ExternalLink className="size-3 opacity-60" />
          </span>
        ) : linkLabel ? (
          <span className="font-normal text-orange-700/90">· {linkLabel}</span>
        ) : null}
      </div>
      {source.fragment ? (
        <p className="text-muted-foreground line-clamp-2 pl-5 italic leading-relaxed">
          &ldquo;{source.fragment}&rdquo;
        </p>
      ) : null}
      {href ? (
        <p className="pl-5 text-[11px] text-orange-700/80">Opens source page at quoted passage</p>
      ) : null}
    </>
  );

  if (!href) {
    return (
      <div className="mt-2 rounded-md border border-orange-200/80 bg-orange-50/70 px-3 py-2 text-xs">
        {inner}
      </div>
    );
  }

  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="mt-2 block rounded-md border border-orange-200/80 bg-orange-50/70 px-3 py-2 text-xs transition-colors hover:border-orange-300 hover:bg-orange-50"
    >
      {inner}
    </a>
  );
}

function EditableBlockShell({
  block,
  blockKey,
  edit,
  className,
  children,
}: {
  block: BlogPreviewBlock;
  blockKey: string;
  edit?: BlockEditProps;
  className?: string;
  children: ReactNode;
}) {
  if (!edit?.onRegenerateSection || !EDITABLE_BLOCK_KINDS.has(block.kind)) {
    return <div className={className}>{children}</div>;
  }

  const isActive = edit.activeBlockKey === blockKey;
  const passageTooShort = block.text.trim().length < 20;

  return (
    <div
      className={cn(
        "relative rounded-md transition-colors",
        className,
        isActive && "ring-2 ring-orange-500/80 bg-orange-50/50 px-2 py-1",
        !isActive && "group",
      )}
    >
      {!isActive ? (
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="absolute -top-2 -right-2 z-10 h-7 gap-1 bg-white px-2 text-xs opacity-0 shadow-sm group-hover:opacity-100"
          onClick={() => {
            edit.setActiveBlockKey(blockKey);
            edit.setInstruction("");
            edit.onClearSectionRegenError?.();
          }}
        >
          <Pencil className="size-3" />
          Edit
        </Button>
      ) : null}
      {children}
      {isActive ? (
        <div className="mt-3 space-y-2 rounded-md border border-orange-200 bg-white p-3 shadow-sm">
          <p className="text-xs font-medium text-orange-800">What should change in this section?</p>
          <Textarea
            className="min-h-16 text-sm"
            placeholder="e.g. Add a Georgia-specific example, shorten to two sentences…"
            value={edit.instruction}
            onChange={(e) => edit.setInstruction(e.target.value)}
            autoFocus
          />
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              size="sm"
              disabled={
                edit.sectionRegenerating || !edit.instruction.trim() || passageTooShort
              }
              onClick={() =>
                void edit
                  .onRegenerateSection!(block.text, edit.instruction.trim())
                  .then(() => {
                    edit.setActiveBlockKey(null);
                    edit.setInstruction("");
                  })
              }
            >
              {edit.sectionRegenerating ? (
                <Loader2 className="mr-1 size-3.5 animate-spin" />
              ) : null}
              Update section
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={edit.sectionRegenerating}
              onClick={() => {
                edit.setActiveBlockKey(null);
                edit.setInstruction("");
                edit.onClearSectionRegenError?.();
              }}
            >
              Cancel
            </Button>
          </div>
          {passageTooShort ? (
            <p className="text-muted-foreground text-xs">
              This block is too short to regenerate on its own.
            </p>
          ) : null}
          {edit.sectionRegenError ? (
            <p className="text-sm text-red-800" role="alert">
              {edit.sectionRegenError}
            </p>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

function BlockView({
  block,
  edit,
  reviewContext = false
}: {
  block: BlogPreviewBlock;
  edit?: BlockEditProps;
  reviewContext?: boolean;
}) {
  const blockKey = blockKeyFor(block);
  const wrap = (content: ReactNode, className?: string) => (
    <EditableBlockShell block={block} blockKey={blockKey} edit={edit} className={className}>
      {content}
    </EditableBlockShell>
  );

  switch (block.kind) {
    case "heading":
      return wrap(
        <h2 className="mt-10 mb-4 border-b border-orange-100 pb-2 text-xl font-semibold text-neutral-900 first:mt-6">
          {block.text}
        </h2>,
      );
    case "intro":
      return wrap(
        <div className="my-4">
          <p className="text-lg leading-relaxed font-medium text-neutral-800">{block.text}</p>
          {block.source && !reviewContext ? <SourceAttribution source={block.source} /> : null}
        </div>,
      );
    case "bullet":
      return (
        <li className="list-none">
          {wrap(
            <div className="flex gap-3 text-sm leading-relaxed text-neutral-800">
              <span className="mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full bg-orange-500 text-xs text-white">
                ✓
              </span>
              <div className="min-w-0 flex-1">
                <span>{block.text}</span>
                {block.source && !reviewContext ? <SourceAttribution source={block.source} /> : null}
              </div>
            </div>,
            "w-full",
          )}
        </li>
      );
    case "quote":
      return wrap(
        <blockquote className="my-6 border-l-4 border-orange-500 bg-orange-50/50 px-5 py-4 text-neutral-700 italic">
          {block.text.split("\n").map((line, i) => (
            <p key={i} className={i > 0 ? "mt-2 text-sm not-italic text-neutral-600" : ""}>
              {line}
            </p>
          ))}
          {block.source && !reviewContext ? <SourceAttribution source={block.source} /> : null}
        </blockquote>,
      );
    case "paragraph":
    default:
      return wrap(
        <div className="my-4">
          <p className="leading-relaxed text-neutral-800">{block.text}</p>
          {block.source && !reviewContext ? <SourceAttribution source={block.source} /> : null}
        </div>,
      );
  }
}

function renderBodyBlocks(
  bodyBlocks: BlogPreviewBlock[],
  edit?: BlockEditProps,
  reviewContext = false
): ReactNode[] {
  const listRun: BlogPreviewBlock[] = [];
  const rendered: ReactNode[] = [];

  for (const block of bodyBlocks) {
    if (block.kind === "bullet") {
      listRun.push(block);
      continue;
    }
    if (listRun.length) {
      rendered.push(
        <ul
          key={`list-${rendered.length}`}
          className="my-6 list-none space-y-3 rounded-xl border border-orange-100 bg-orange-50/60 p-5"
        >
          {listRun.map((b) => (
            <BlockView key={`li-${b.blockIndex}`} block={b} edit={edit} reviewContext={reviewContext} />
          ))}
        </ul>,
      );
      listRun.length = 0;
    }
    rendered.push(
      <BlockView key={`block-${block.blockIndex}`} block={block} edit={edit} reviewContext={reviewContext} />
    );
  }
  if (listRun.length) {
    rendered.push(
      <ul
        key="list-final"
        className="my-6 list-none space-y-3 rounded-xl border border-orange-100 bg-orange-50/60 p-5"
      >
        {listRun.map((b) => (
          <BlockView key={`li-f-${b.blockIndex}`} block={b} edit={edit} reviewContext={reviewContext} />
        ))}
      </ul>,
    );
  }
  return rendered;
}

function renderBlogBodyBlocks(
  bodyBlocks: BlogPreviewBlock[],
  inlineImages: DraftImageMeta[],
  contentAssetId: string | undefined,
  renderInlineImage: (image: DraftImageMeta, key: string) => ReactNode,
  edit?: BlockEditProps,
  reviewContext = false
): ReactNode[] {
  const listRun: BlogPreviewBlock[] = [];
  const rendered: ReactNode[] = [];

  for (const block of bodyBlocks) {
    if (block.kind === "bullet") {
      listRun.push(block);
      continue;
    }
    if (listRun.length) {
      rendered.push(
        <ul
          key={`list-${rendered.length}`}
          className="my-6 list-none space-y-3 rounded-xl border border-orange-100 bg-orange-50/60 p-5"
        >
          {listRun.map((b) => (
            <BlockView key={`li-${b.blockIndex}`} block={b} edit={edit} reviewContext={reviewContext} />
          ))}
        </ul>,
      );
      listRun.length = 0;
    }
    rendered.push(
      <BlockView key={`block-${block.blockIndex}`} block={block} edit={edit} reviewContext={reviewContext} />
    );
    if (block.kind === "heading") {
      const headingMatch = inlineImages.filter((img) =>
        img.sectionHeading
          ? img.sectionHeading.toLowerCase() === block.text.toLowerCase()
          : (img.placementKey ?? "").toLowerCase().includes(block.text.toLowerCase()),
      );
      for (const image of headingMatch) {
        rendered.push(renderInlineImage(image, `image-${rendered.length}-${image.sortOrder}`));
      }
    }
  }
  if (listRun.length) {
    rendered.push(
      <ul
        key="list-final"
        className="my-6 list-none space-y-3 rounded-xl border border-orange-100 bg-orange-50/60 p-5"
      >
        {listRun.map((b) => (
          <BlockView key={`li-f-${b.blockIndex}`} block={b} edit={edit} reviewContext={reviewContext} />
        ))}
      </ul>,
    );
  }
  const unmatchedImages = inlineImages.filter(
    (img) =>
      !bodyBlocks.some(
        (block) =>
          block.kind === "heading" &&
          ((img.sectionHeading && img.sectionHeading.toLowerCase() === block.text.toLowerCase()) ||
            (img.placementKey ?? "").toLowerCase().includes(block.text.toLowerCase())),
      ),
  );
  for (const image of unmatchedImages) {
    rendered.push(renderInlineImage(image, `image-fallback-${image.sortOrder}`));
  }
  return rendered;
}

export function BlogDraftPreviewPanel({
  markdown,
  categoryLabel,
  excerptFallback,
  titleFallback,
  heroImageUrl,
  contentAssetId,
  sourceCatalog = [],
  sourceExcerpts = [],
  blockAttributions = [],
  images = [],
  onRegenerateSection,
  sectionRegenerating = false,
  sectionRegenError,
  onClearSectionRegenError,
  reviewContext = false,
}: BlogDraftPreviewPanelProps) {
  const [activeBlockKey, setActiveBlockKey] = useState<string | null>(null);
  const [instruction, setInstruction] = useState("");

  useEffect(() => {
    setActiveBlockKey(null);
    setInstruction("");
  }, [markdown]);

  const blockEdit: BlockEditProps | undefined = onRegenerateSection
    ? {
        activeBlockKey,
        setActiveBlockKey,
        instruction,
        setInstruction,
        onRegenerateSection,
        sectionRegenerating,
        sectionRegenError,
        onClearSectionRegenError,
      }
    : undefined;

  const catalog: SourceUrlCatalogItem[] =
    sourceExcerpts.length > 0
      ? sourceExcerpts.map((s) => ({
          sourceName: s.sourceName,
          sourceUrl: s.sourceUrl,
          fetchLogId: s.fetchLogId,
          fullExcerpt: s.fullExcerpt,
          pageTitle: s.pageTitle,
        }))
      : sourceCatalog;

  if (isWebinarDraftMarkdown(markdown)) {
    const webinar = parseWebinarDraftForReviewPreview(
      markdown,
      { title: titleFallback, category: categoryLabel },
      catalog,
      blockAttributions,
    );
    const { meta, blocks } = webinar;
    const resolvedHeroImage =
      heroImageUrl && !isPlaceholderHeroImage(heroImageUrl)
        ? heroImageUrl
        : meta.heroImage && !isPlaceholderHeroImage(meta.heroImage)
          ? meta.heroImage
          : null;

    return (
      <article
        className={
          reviewContext
            ? "bg-white text-neutral-900"
            : "rounded-lg border bg-white text-neutral-900 shadow-sm"
        }>
        {resolvedHeroImage ? (
          <div className="relative aspect-[16/9] w-full overflow-hidden rounded-t-lg bg-neutral-100">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={resolvedHeroImage} alt="" className="h-full w-full object-cover" />
            <div className="absolute inset-0 bg-gradient-to-t from-neutral-900/85 via-neutral-900/30 to-transparent" />
            <div className="absolute inset-x-0 bottom-0 px-6 py-8 text-white">
              <Badge className="mb-3 bg-orange-500/90 text-white hover:bg-orange-500/90">
                {meta.statusLabel}
              </Badge>
              <p className="text-xs font-semibold tracking-[0.2em] text-orange-300 uppercase">
                {meta.category}
              </p>
              <h1 className="mt-3 text-2xl leading-tight font-semibold md:text-3xl">{meta.title}</h1>
              <div className="mt-4 flex flex-wrap items-center gap-4 text-sm text-neutral-200">
                <span className="inline-flex items-center gap-1.5">
                  <Calendar className="size-3.5" />
                  {meta.scheduledDate}
                  {meta.scheduledTime ? ` · ${meta.scheduledTime}` : ""}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Clock className="size-3.5" />
                  {meta.durationMinutes} min
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <User className="size-3.5" />
                  {meta.featuredSpeaker}
                </span>
              </div>
            </div>
          </div>
        ) : (
          <div className="rounded-t-lg bg-gradient-to-br from-neutral-800 to-neutral-900 px-6 py-10 text-white">
            <Badge className="mb-3 bg-orange-500/90 text-white hover:bg-orange-500/90">
              {meta.statusLabel}
            </Badge>
            <p className="text-xs font-semibold tracking-[0.2em] text-orange-300 uppercase">
              {meta.category}
            </p>
            <h1 className="mt-3 text-2xl leading-tight font-semibold md:text-3xl">{meta.title}</h1>
          </div>
        )}

        <div className="px-6 py-8">
          {onRegenerateSection ? (
            <p className="text-muted-foreground mb-4 text-xs">
              Hover a paragraph and click <strong>Edit</strong> to update that section only.
            </p>
          ) : null}
          <div className="mt-2">{renderBodyBlocks(blocks, blockEdit, reviewContext)}</div>

          {meta.quoteText ? (
            <blockquote className="my-8 rounded-xl bg-orange-500 px-6 py-5 text-white">
              <p className="text-lg leading-relaxed font-medium italic">&ldquo;{meta.quoteText}&rdquo;</p>
              {meta.quoteAuthor ? (
                <p className="mt-3 text-sm text-orange-100">— {meta.quoteAuthor}</p>
              ) : null}
            </blockquote>
          ) : null}

          {webinar.speakers.length > 0 ? (
            <div className="mt-8 space-y-3">
              <h3 className="text-sm font-semibold tracking-wide text-orange-700 uppercase">
                Featured speakers
              </h3>
              <div className="grid gap-3 sm:grid-cols-2">
                {webinar.speakers.map((speaker) => (
                  <div key={speaker.name} className="rounded-lg border p-4">
                    <div className="flex items-start gap-3">
                      <div className="flex size-10 shrink-0 items-center justify-center rounded-md bg-orange-100 text-sm font-semibold text-orange-800">
                        {speaker.initials || speaker.name.slice(0, 2).toUpperCase()}
                      </div>
                      <div>
                        <p className="font-semibold text-neutral-900">{speaker.name}</p>
                        <p className="text-muted-foreground text-sm">{speaker.role}</p>
                        {speaker.bio ? (
                          <p className="text-muted-foreground mt-2 text-sm leading-relaxed">
                            {speaker.bio}
                          </p>
                        ) : null}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ) : null}

          {!reviewContext ? (
            <p className="text-muted-foreground mt-6 text-center text-xs">
              CPA review preview — webinar detail page (listing card not shown). Click a source to open
              the fetched page at the quoted passage.
            </p>
          ) : null}
        </div>
      </article>
    );
  }

  const preview = parseBlogDraftForReviewPreview(
    markdown,
    {
      title: titleFallback,
      category: categoryLabel,
      excerpt: excerptFallback,
    },
    catalog,
    blockAttributions,
    images,
  );
  const { meta, blocks } = preview;
  const resolvedHeroImage =
    heroImageUrl && !isPlaceholderHeroImage(heroImageUrl)
      ? heroImageUrl
      : meta.heroImage && !isPlaceholderHeroImage(meta.heroImage)
        ? meta.heroImage
        : null;
  const inlineImages = preview.images.filter((img) => {
    const placement = (img.placementKey ?? "").toLowerCase();
    return placement !== "hero" && placement !== "banner";
  });

  const renderInlineImage = (image: DraftImageMeta, key: string) => (
      <figure key={key} className="my-4 rounded-lg border border-neutral-200 bg-neutral-50/70 p-3">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={image.imageUrl}
          alt={image.altText}
          className="aspect-video w-full rounded-md object-cover"
          loading="lazy"
        />
        <figcaption className="mt-2 space-y-1">
          <p className="text-xs font-medium text-neutral-700">Alt: {image.altText}</p>
          {image.description ? (
            <p className="text-xs text-neutral-600">{image.description}</p>
          ) : null}
          {image.tags.length > 0 ? (
            <div className="flex flex-wrap gap-1.5">
              {image.tags.map((tag) => (
                <Badge key={`${key}-${tag}`} variant="outline" className="text-[10px]">
                  {tag}
                </Badge>
              ))}
            </div>
          ) : null}
        </figcaption>
      </figure>
    );

  const intro = blocks.find((b) => b.kind === "intro");
  const bodyBlocks = blocks.filter((b) => b.kind !== "intro");
  const rendered = renderBlogBodyBlocks(
    bodyBlocks,
    inlineImages,
    contentAssetId,
    renderInlineImage,
    blockEdit,
    reviewContext
  );

  return (
    <article
      className={
        reviewContext
          ? "bg-white text-neutral-900"
          : "rounded-lg border bg-white text-neutral-900 shadow-sm"
      }>
      {resolvedHeroImage ? (
        <div className="relative aspect-[16/9] w-full overflow-hidden rounded-t-lg bg-neutral-100">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={resolvedHeroImage} alt="" className="h-full w-full object-cover" />
          <div className="absolute inset-0 bg-gradient-to-t from-neutral-900/80 via-neutral-900/20 to-transparent" />
          <div className="absolute inset-x-0 bottom-0 px-6 py-8 text-white">
            <p className="text-xs font-semibold tracking-[0.2em] text-orange-300 uppercase">
              {meta.category}
            </p>
            <h1 className="mt-3 text-2xl leading-tight font-semibold md:text-3xl">{meta.title}</h1>
            <div className="mt-4 flex flex-wrap items-center gap-4 text-sm text-neutral-200">
              <span className="inline-flex items-center gap-1.5">
                <Calendar className="size-3.5" />
                {meta.date}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Clock className="size-3.5" />
                {meta.readTime}
              </span>
            </div>
          </div>
        </div>
      ) : (
        <div className="rounded-t-lg bg-gradient-to-br from-neutral-800 to-neutral-900 px-6 py-10 text-center text-white">
          <p className="text-xs font-semibold tracking-[0.2em] text-orange-300 uppercase">
            {meta.category}
          </p>
          <h1 className="mt-3 text-2xl leading-tight font-semibold md:text-3xl">{meta.title}</h1>
          <div className="mt-4 flex flex-wrap items-center justify-center gap-4 text-sm text-neutral-300">
            <span className="inline-flex items-center gap-1.5">
              <Calendar className="size-3.5" />
              {meta.date}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Clock className="size-3.5" />
              {meta.readTime}
            </span>
          </div>
        </div>
      )}

      <div className="px-6 py-8">
        {onRegenerateSection ? (
          <p className="text-muted-foreground mb-4 text-xs">
            Hover a paragraph and click <strong>Edit</strong> to update that section only.
          </p>
        ) : null}
        {intro ? (
          <BlockView block={intro} edit={blockEdit} reviewContext={reviewContext} />
        ) : null}

        {meta.excerpt && meta.excerpt !== intro?.text ? (
          <p className="text-muted-foreground mt-4 text-sm leading-relaxed">{meta.excerpt}</p>
        ) : null}

        <div className="mt-8">{rendered}</div>

        {meta.tags.length > 0 && !reviewContext ? (
          <div className="mt-10 flex flex-wrap gap-2 border-t pt-6">
            {meta.tags.map((tag) => (
              <Badge key={tag} variant="secondary" className="font-normal">
                {tag}
              </Badge>
            ))}
          </div>
        ) : null}

        {!reviewContext ? (
          <div className="mt-8 rounded-xl border border-orange-100 bg-orange-50/40 p-5">
            <p className="text-xs font-semibold tracking-wide text-orange-700 uppercase">Written by</p>
            <p className="mt-1 font-semibold text-neutral-900">{meta.author}</p>
            <p className="text-muted-foreground mt-2 text-sm leading-relaxed">{meta.authorBio}</p>
          </div>
        ) : null}

        {!reviewContext ? (
          <p className="text-muted-foreground mt-6 text-center text-xs">
            CPA review preview — click a source to open the fetched page at the quoted passage.
          </p>
        ) : null}
      </div>
    </article>
  );
}
