import type { DraftBlockAttribution } from "@/lib/bae/types/dashboard.types";
import {
  parseBlogDraftForReviewPreview,
  type BlogPreviewBlock,
  type ParsedSourceAttribution,
  type SourceUrlCatalogItem,
} from "@/lib/bae/blog-draft-preview";

export type WebinarSpeaker = {
  name: string;
  role: string;
  bio: string;
  initials: string;
};

export type WebinarFaq = {
  question: string;
  answer: string;
};

export type WebinarLearningObjective = {
  title: string;
  description: string;
};

export type WebinarDraftReviewMeta = {
  title: string;
  category: string;
  statusLabel: string;
  scheduledDate: string;
  scheduledTime: string;
  durationMinutes: string;
  featuredSpeaker: string;
  featuredSpeakerRole: string;
  heroImage?: string;
  quoteText?: string;
  quoteAuthor?: string;
  cardSummary?: string;
};

export type WebinarDraftReviewPreview = {
  meta: WebinarDraftReviewMeta;
  blocks: BlogPreviewBlock[];
  speakers: WebinarSpeaker[];
  faqs: WebinarFaq[];
  learningObjectives: WebinarLearningObjective[];
  commonChallenges: string[];
};

function parseFrontmatter(raw: string): { frontmatter: string; body: string } | null {
  const match = raw.match(/^---\r?\n([\s\S]*?)\r?\n---\s*\r?\n([\s\S]*)$/);
  if (!match) return null;
  return { frontmatter: match[1], body: match[2] };
}

const FEATURED_SPEAKER_NAME = "Derek Grills";

function normalizeSpeakerName(name: string): string {
  const trimmed = name.trim();
  if (!trimmed || trimmed === "Derek") return FEATURED_SPEAKER_NAME;
  return trimmed;
}

function readScalar(frontmatter: string, key: string): string {
  const line = frontmatter
    .split("\n")
    .find((l) => l.trim().toLowerCase().startsWith(`${key.toLowerCase()}:`));
  if (!line) return "";
  return line.slice(line.indexOf(":") + 1).trim();
}

function readListItems(frontmatter: string, key: string): string[] {
  const lines = frontmatter.split("\n");
  const start = lines.findIndex((l) => l.trim().toLowerCase() === `${key.toLowerCase()}:`);
  if (start < 0) return [];
  const items: string[] = [];
  for (let i = start + 1; i < lines.length; i++) {
    const line = lines[i];
    const m = line.match(/^\s*-\s+(.+)$/);
    if (m) items.push(m[1].trim());
    else if (line.trim() && !line.startsWith(" ")) break;
  }
  return items;
}

function readSpeakers(frontmatter: string): WebinarSpeaker[] {
  const lines = frontmatter.split("\n");
  const start = lines.findIndex((l) => l.trim().toLowerCase() === "speakers:");
  if (start < 0) return [];
  const speakers: WebinarSpeaker[] = [];
  let current: Partial<WebinarSpeaker> | null = null;

  for (let i = start + 1; i < lines.length; i++) {
    const line = lines[i];
    if (/^\s*-\s+name:/i.test(line)) {
      if (current?.name) speakers.push(current as WebinarSpeaker);
      current = { name: line.replace(/^\s*-\s+name:\s*/i, "").trim(), role: "", bio: "", initials: "" };
      continue;
    }
    if (!current) {
      if (line.trim() && !line.startsWith(" ")) break;
      continue;
    }
    if (/^\s+role:/i.test(line)) current.role = line.replace(/^\s+role:\s*/i, "").trim();
    if (/^\s+bio:/i.test(line)) current.bio = line.replace(/^\s+bio:\s*/i, "").trim();
    if (/^\s+initials:/i.test(line)) current.initials = line.replace(/^\s+initials:\s*/i, "").trim();
    if (line.trim() && !line.startsWith(" ") && !/^\s+\w+:/.test(line)) break;
  }
  if (current?.name) speakers.push(current as WebinarSpeaker);
  return speakers.map((speaker) => ({
    ...speaker,
    name: normalizeSpeakerName(speaker.name),
    initials: speaker.initials || speaker.name.split(/\s+/).map((p) => p[0]).join("").slice(0, 2).toUpperCase(),
  }));
}

function readLearningObjectives(frontmatter: string): WebinarLearningObjective[] {
  const lines = frontmatter.split("\n");
  const start = lines.findIndex((l) => l.trim().toLowerCase() === "learningobjectives:");
  if (start < 0) return [];
  const objectives: WebinarLearningObjective[] = [];
  let current: Partial<WebinarLearningObjective> | null = null;

  for (let i = start + 1; i < lines.length; i++) {
    const line = lines[i];
    if (/^\s*-\s+title:/i.test(line)) {
      if (current?.title) objectives.push(current as WebinarLearningObjective);
      current = { title: line.replace(/^\s*-\s+title:\s*/i, "").trim(), description: "" };
      continue;
    }
    if (!current) {
      if (line.trim() && !line.startsWith(" ")) break;
      continue;
    }
    if (/^\s+description:/i.test(line)) {
      current.description = line.replace(/^\s+description:\s*/i, "").trim();
    }
    if (line.trim() && !line.startsWith(" ") && !/^\s+\w+:/.test(line)) break;
  }
  if (current?.title) objectives.push(current as WebinarLearningObjective);
  return objectives;
}

function readFaqs(frontmatter: string): WebinarFaq[] {
  const lines = frontmatter.split("\n");
  const start = lines.findIndex((l) => l.trim().toLowerCase() === "faqs:");
  if (start < 0) return [];
  const faqs: WebinarFaq[] = [];
  let current: Partial<WebinarFaq> | null = null;

  for (let i = start + 1; i < lines.length; i++) {
    const line = lines[i];
    if (/^\s*-\s+question:/i.test(line)) {
      if (current?.question) faqs.push(current as WebinarFaq);
      current = { question: line.replace(/^\s*-\s+question:\s*/i, "").trim(), answer: "" };
      continue;
    }
    if (!current) {
      if (line.trim() && !line.startsWith(" ")) break;
      continue;
    }
    if (/^\s+answer:/i.test(line)) {
      current.answer = line.replace(/^\s+answer:\s*/i, "").trim();
    }
    if (line.trim() && !line.startsWith(" ") && !/^\s+\w+:/.test(line)) break;
  }
  if (current?.question) faqs.push(current as WebinarFaq);
  return faqs;
}

export function isWebinarDraftMarkdown(raw: string): boolean {
  const parsed = parseFrontmatter(raw);
  if (!parsed) return false;
  return /contentKind:\s*webinar/i.test(parsed.frontmatter);
}

export function parseWebinarDraftForReviewPreview(
  raw: string,
  fallback?: { title?: string; category?: string },
  sourceCatalog: SourceUrlCatalogItem[] = [],
  blockAttributions: DraftBlockAttribution[] = [],
): WebinarDraftReviewPreview {
  const blogPreview = parseBlogDraftForReviewPreview(raw, fallback, sourceCatalog, blockAttributions);
  const parsed = parseFrontmatter(raw);
  const fm = parsed?.frontmatter ?? "";

  const bodyBlocks = blogPreview.blocks.filter(
    (b) =>
      b.kind !== "intro" &&
      !b.text.match(/^Sources$/i) &&
      !b.text.match(/^Evidence Register$/i),
  );

  return {
    meta: {
      title: readScalar(fm, "title") || blogPreview.meta.title,
      category: readScalar(fm, "category") || blogPreview.meta.category,
      statusLabel: readScalar(fm, "statusLabel") || "Live Session",
      scheduledDate: readScalar(fm, "scheduledDate") || blogPreview.meta.date,
      scheduledTime: readScalar(fm, "scheduledTime") || "",
      durationMinutes: readScalar(fm, "durationMinutes") || "60",
      featuredSpeaker: normalizeSpeakerName(readScalar(fm, "featuredSpeaker") || FEATURED_SPEAKER_NAME),
      featuredSpeakerRole: readScalar(fm, "featuredSpeakerRole") || "Risk Advisory Partner",
      heroImage: readScalar(fm, "image") || blogPreview.meta.heroImage,
      quoteText: readScalar(fm, "quoteText") || undefined,
      quoteAuthor: (() => {
        const author = readScalar(fm, "quoteAuthor");
        return author ? normalizeSpeakerName(author) : undefined;
      })(),
      cardSummary: readScalar(fm, "cardSummary") || undefined,
    },
    blocks: bodyBlocks,
    speakers: readSpeakers(fm),
    faqs: readFaqs(fm),
    learningObjectives: readLearningObjectives(fm),
    commonChallenges: readListItems(fm, "commonChallenges"),
  };
}

export type { ParsedSourceAttribution, BlogPreviewBlock };
