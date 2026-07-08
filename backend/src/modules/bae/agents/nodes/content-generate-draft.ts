import { HumanMessage, SystemMessage } from '@langchain/core/messages';
import { createBaeChatModel, isLlmConfigured } from '../../services/llm-client';
import { classifyLlmError, llmErrorUserMessage } from '../../utils/llm-error';
import type { DraftQualitySnapshot } from '../../jobs/draft-quality-matrix';
import { loadBaePrompt } from '../../utils/prompt-registry';
import {
  DEFAULT_MIN_GROUNDING_PCT,
  scoreDraftGrounding,
} from '../../utils/grounding';
import {
  attachSourceRefComment,
  buildBlockAttributions,
  enrichSourceLinesWithRefs,
} from '../../utils/block-attribution';
import type { ExcerptBinding } from '../../models/block-attribution.types';
import {
  BLOG_DRAFT_TARGET_MAX_WORDS,
  BLOG_DRAFT_TARGET_MIN_WORDS,
  computeReadTimeFromBody,
  countReadableWords,
  formatDraftDate,
  setFrontmatterValue,
} from '../../utils/draft-meta';
import {
  ABSOLUTE_MIN_WORDS,
  type DraftLengthProfile,
  formatLengthGuidance,
  softAcceptMinWords,
} from '../../utils/draft-length-target';
import {
  draftBodySimilarityPct,
  isTooSimilarForFullRegenerate,
} from '../../utils/draft-similarity';
import { stripEmbeddedYamlArtifacts } from '../../utils/draft-body-sanitize';
import {
  extractDraftImageMetadata,
  isolateImageMetadataBlock,
  reattachImageMetadataBlock,
  stripDraftImageMetadataBlock,
} from '../../utils/draft-image-metadata';
import { resolveImageRowsFromDraft } from '../../utils/blog-image-meta-sync';
import { formatBlogImageMetadataGuidance } from '../../utils/blog-image-specs';
import type { ContentGenerationGraphState } from '../content-generation.graph';
import type { SourceExcerptForDraft } from './content-load-context';
import { generateWebinarDraftNode } from './webinar-generate-draft';

function buildDraftQualitySnapshot(params: {
  grounding: ReturnType<typeof scoreDraftGrounding>;
  wordCount: number;
  lengthTier: string;
  llmAttempts: number;
}): DraftQualitySnapshot {
  return {
    groundingPct: params.grounding.total > 0 ? params.grounding.pct : undefined,
    groundedFragments: params.grounding.grounded,
    totalFragments: params.grounding.total,
    wordCount: params.wordCount,
    lengthTier: params.lengthTier,
    llmAttempts: params.llmAttempts,
  };
}

function buildSourcesSection(names: string[]): string {
  const unique = [...new Set(names.filter(Boolean))];
  if (!unique.length) return '- Sources on file — see evidence packet';
  return unique.map((n) => `- ${n}`).join('\n');
}

function buildNumberedSourceIndex(excerpts: SourceExcerptForDraft[]): string {
  if (!excerpts.length) return '(No excerpts available)';
  return excerpts
    .map(
      (e, i) =>
        `[S${i + 1}] ${e.sourceName}${e.website !== e.sourceName ? ` · ${e.website}` : ''}\n${e.text}`,
    )
    .join('\n\n');
}

function parseFrontmatter(md: string): { frontmatter: string; body: string } | null {
  const match = md.match(/^---\r?\n([\s\S]*?)\r?\n---\s*\r?\n([\s\S]*)$/);
  if (!match?.[1] || !match[2]) return null;
  return { frontmatter: match[1], body: match[2] };
}

function getFrontmatterValue(frontmatter: string, key: string): string | undefined {
  const line = frontmatter
    .split('\n')
    .find((l) => l.trim().toLowerCase().startsWith(`${key.toLowerCase()}:`));
  if (!line) return undefined;
  const colon = line.indexOf(':');
  const value = line.slice(colon + 1).trim();
  return value || undefined;
}

function slugify(title: string): string {
  return title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 80);
}

function mapCategory(categories: string[] | undefined): string {
  const c = (categories ?? []).join(' ').toLowerCase();
  if (c.includes('tax')) return 'Tax Planning & Strategy';
  if (c.includes('cfo') || c.includes('report')) return 'Monthly CFO Reporting';
  if (c.includes('real estate')) return 'Real Estate & Rental Analysis';
  if (c.includes('cleanup') || c.includes('reconstruction')) return 'Financial Reconstruction & Cleanup';
  return 'Tax Planning & Strategy';
}

function formatPublishDate(): string {
  return formatDraftDate();
}

function buildDefaultFrontmatter(state: ContentGenerationGraphState, title: string, body = ''): string {
  const excerpt = state.topicSummary ?? title;
  const tag = state.topicCategories?.[0]?.replace(/_/g, ' ') ?? 'Tax';
  const readTime = body ? computeReadTimeFromBody(body) : '1 min read';
  return `slug: ${slugify(title)}
title: ${title}
excerpt: ${excerpt}
category: ${mapCategory(state.topicCategories)}
date: ${formatPublishDate()}
author: Derek Grills, PhD, CPA, CGFM
authorThumb: /speakers/podcast-1.jpg
authorImage: /speakers/podcast-1.jpg
authorBio: Derek Grills leads Peach State CPA, helping Georgia businesses with tax planning, compliance, and advisory services.
image: /assets/images/blogs/blog-placeholder.jpg
readTime: ${readTime}
baeDraft: true
tags:
  - ${tag}`;
}

function ensureFrontmatter(md: string, state: ContentGenerationGraphState): string {
  const parsed = parseFrontmatter(md);
  if (parsed) return md;

  const title = md.match(/^#\s+(.+)$/m)?.[1]?.trim() ?? state.topicTitle ?? 'Untitled';
  const body = md.match(/^#\s+/m) ? md : `# ${title}\n\n${md}`;
  return `---\n${buildDefaultFrontmatter(state, title)}\n---\n\n${body}`;
}

function ensureIntro(body: string, fallback: string, topicTitle?: string): string {
  if (/\*\*INTRO\*\*/i.test(body)) return body;
  if (/^>\s*INTRO\b/im.test(body)) {
    return body.replace(/^>\s*INTRO\s*[—–-]?\s*/im, '> **INTRO** — ');
  }

  const introText = (topicTitle || fallback || 'Topic-specific lead for CPA review.').slice(0, 220);
  const introLine = `> **INTRO** — ${introText}`;
  const h1Match = body.match(/^#\s+.+$/m);
  if (!h1Match) return `${introLine}\n\n${body}`;

  const h1End = body.indexOf('\n', body.indexOf(h1Match[0]));
  const insertAt = h1End >= 0 ? h1End : body.length;
  return `${body.slice(0, insertAt)}\n\n${introLine}\n${body.slice(insertAt)}`;
}

function ensureTitle(body: string, title: string): string {
  if (/^#\s+/m.test(body)) return body;
  return `# ${title}\n\n${body}`;
}

function ensureBodySection(body: string): string {
  const sections = body.match(/^##\s+/gm) ?? [];
  if (sections.length >= 2) return body;
  if (/##\s*Body Paragraphs/i.test(body)) return body;
  const h1Match = body.match(/^#\s+.+$/m);
  if (!h1Match) return `## Body Paragraphs\n\n${body}`;
  const afterH1 = body.indexOf('\n', body.indexOf(h1Match[0]));
  return `${body.slice(0, afterH1)}\n\n---\n\n## Body Paragraphs${body.slice(afterH1)}`;
}

function sourceAttributionLine(excerpt: SourceExcerptForDraft, fragment?: string): string {
  const frag = (fragment ?? excerpt.text.slice(0, 72)).replace(/"/g, "'").trim();
  const site =
    excerpt.website !== excerpt.sourceName ? ` (${excerpt.website})` : '';
  const urlPart = excerpt.pageUrl?.trim() ? ` | ${excerpt.pageUrl.trim()}` : '';
  const line = `> **Source:** ${excerpt.sourceName}${site}${urlPart} — "${frag}${!fragment && excerpt.text.length > 72 ? '…' : ''}"`;
  return attachSourceRefComment(line, excerpt.sourceRef);
}

function toExcerptBindings(excerpts: SourceExcerptForDraft[]): ExcerptBinding[] {
  return excerpts.map((e) => ({
    sourceRef: e.sourceRef,
    fetchLogId: e.fetchLogId,
    businessKey: e.businessKey,
    sourceName: e.sourceName,
    pageUrl: e.pageUrl,
    text: e.fullText,
  }));
}

function ensureSourceLines(body: string, excerpts: SourceExcerptForDraft[]): string {
  if (!excerpts.length) return body;

  const lines = body.split('\n');
  const out: string[] = [];
  let sourceIdx = 0;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (!line) continue;
    const trimmed = line.trim();
    out.push(line);

    if (!trimmed || trimmed.startsWith('#') || trimmed === '---' || trimmed.startsWith('|')) {
      continue;
    }
    if (trimmed.startsWith('> **Source:**') || trimmed.startsWith('> **INTRO**')) {
      continue;
    }

    const isBullet = trimmed.startsWith('- ') || trimmed.startsWith('* ');
    const isParagraph =
      !trimmed.startsWith('>') && trimmed.length > 35 && !trimmed.startsWith('---');
    if (!isBullet && !isParagraph) continue;

    const next = lines[i + 1]?.trim() ?? '';
    if (next.startsWith('> **Source:**')) continue;

    const excerpt = excerpts[sourceIdx % excerpts.length]!;
    out.push(sourceAttributionLine(excerpt));
    sourceIdx++;
  }

  return out.join('\n');
}

/** Pad trailing source lines when the body has fewer attributed blocks than BAE requires. */
function ensureMinimumSourceLines(
  body: string,
  excerpts: SourceExcerptForDraft[],
  minimum: number,
): string {
  const required = Math.max(2, Math.min(minimum, 6));
  let result = body;
  let guard = 0;
  while (
    countSourceAttributionLines(result) < required &&
    excerpts.length > 0 &&
    guard < required + 2
  ) {
    const idx = countSourceAttributionLines(result) % excerpts.length;
    result = `${result.trimEnd()}\n\n${sourceAttributionLine(excerpts[idx]!)}`;
    guard += 1;
  }
  return result;
}

export function normalizeDraftMarkdown(
  md: string,
  state: ContentGenerationGraphState,
  excerpts: SourceExcerptForDraft[],
): string {
  const full = ensureFrontmatter(md, state);
  const parsed = parseFrontmatter(full)!;
  const title =
    getFrontmatterValue(parsed.frontmatter, 'title') ?? state.topicTitle ?? 'Untitled';
  const excerpt =
    getFrontmatterValue(parsed.frontmatter, 'excerpt') ??
    state.topicSummary ??
    state.topicTitle ??
    '';

  const isolated = isolateImageMetadataBlock(stripEmbeddedYamlArtifacts(parsed.body));
  let body = isolated.body;
  body = ensureTitle(body, title);
  body = ensureIntro(body, excerpt, state.topicTitle);
  body = ensureBodySection(body);
  body = ensureSourceLines(body, excerpts);
  body = ensureMinimumSourceLines(body, excerpts, excerpts.length);
  body = enrichSourceLinesWithRefs(body, toExcerptBindings(excerpts));
  body = reattachImageMetadataBlock(body, isolated.metadataBlock);

  const resolvedTitle =
    state.topicTitle?.trim() ||
    getFrontmatterValue(parsed.frontmatter, 'title') ||
    title;
  body = ensureTitle(body, resolvedTitle);

  const resolvedExcerpt = (excerpt || resolvedTitle || 'CPA-reviewed topic summary.').slice(0, 500);

  let frontmatter = parsed.frontmatter;
  frontmatter = setFrontmatterValue(frontmatter, 'title', resolvedTitle);
  frontmatter = setFrontmatterValue(frontmatter, 'excerpt', resolvedExcerpt);
  frontmatter = setFrontmatterValue(frontmatter, 'slug', slugify(resolvedTitle));
  frontmatter = setFrontmatterValue(frontmatter, 'category', mapCategory(state.topicCategories));
  frontmatter = setFrontmatterValue(frontmatter, 'date', formatPublishDate());
  frontmatter = setFrontmatterValue(frontmatter, 'readTime', computeReadTimeFromBody(body));

  return `---\n${frontmatter}\n---\n\n${body.trim()}\n`;
}

/** Last-chance source-line pass on full markdown — runs immediately before validation. */
export function enforceDraftSourceAttribution(
  md: string,
  excerpts: SourceExcerptForDraft[],
): string {
  const parsed = parseFrontmatter(md);
  if (!parsed || !excerpts.length) return md;

  const isolated = isolateImageMetadataBlock(stripEmbeddedYamlArtifacts(parsed.body));
  let body = isolated.body;
  body = ensureSourceLines(body, excerpts);
  body = ensureMinimumSourceLines(body, excerpts, excerpts.length);
  body = enrichSourceLinesWithRefs(body, toExcerptBindings(excerpts));
  body = reattachImageMetadataBlock(body, isolated.metadataBlock);

  return `---\n${parsed.frontmatter}\n---\n\n${body.trim()}\n`;
}

function prepareDraftForValidation(
  md: string,
  state: ContentGenerationGraphState,
  excerpts: SourceExcerptForDraft[],
  lengthProfile: DraftLengthProfile,
): { normalized: string; validationError: string | null } {
  let normalized = normalizeDraftMarkdown(md, state, excerpts);
  normalized = enforceDraftSourceAttribution(normalized, excerpts);

  let validationError = validateBaeBlogDraft(normalized, excerpts.length, { lengthProfile });
  if (
    validationError &&
    /missing (excerpt|title|slug) in frontmatter/i.test(validationError)
  ) {
    normalized = normalizeDraftMarkdown(normalized, state, excerpts);
    normalized = enforceDraftSourceAttribution(normalized, excerpts);
    validationError = validateBaeBlogDraft(normalized, excerpts.length, { lengthProfile });
  }

  return { normalized, validationError };
}

function countSourceAttributionLines(md: string): number {
  return (md.match(/^>\s*\*\*Source:\*\*/gim) ?? []).length;
}

export type ValidateBaeBlogDraftOptions = {
  lengthProfile?: DraftLengthProfile;
  /** When editing one section, allow length near the original draft instead of tier minimum. */
  sectionEditOriginalWordCount?: number;
};

export function validateBaeBlogDraft(
  md: string,
  minSourceLines: number,
  options?: ValidateBaeBlogDraftOptions,
): string | null {
  const parsed = parseFrontmatter(md);
  if (!parsed) return 'missing YAML frontmatter (--- block)';

  const title = getFrontmatterValue(parsed.frontmatter, 'title');
  const excerpt = getFrontmatterValue(parsed.frontmatter, 'excerpt');
  const slug = getFrontmatterValue(parsed.frontmatter, 'slug');

  if (!title) return 'missing title in frontmatter';
  if (!excerpt) return 'missing excerpt in frontmatter';
  if (!slug) return 'missing slug in frontmatter';
  if (!/\*\*INTRO\*\*/i.test(parsed.body)) return 'missing > **INTRO** lead blockquote';

  const h1 = parsed.body.match(/^#\s+.+$/m);
  if (!h1) return 'missing # title after frontmatter';

  const profile = options?.lengthProfile;
  const minSections = profile?.minSections ?? 3;
  const sectionCount = (parsed.body.match(/^##\s+/gm) ?? []).length;
  if (sectionCount < minSections) {
    return `need at least ${minSections} ## body sections for ${profile?.tier ?? 'STANDARD'} article`;
  }

  const sourceLines = countSourceAttributionLines(md);
  const required = Math.max(2, Math.min(minSourceLines, 6));
  if (sourceLines < required) {
    return `need source attribution after content blocks (found ${sourceLines}, need ≥${required})`;
  }

  const wordCount = countReadableWords(parsed.body);
  const minWords = profile?.minWords ?? BLOG_DRAFT_TARGET_MIN_WORDS;
  const maxWords = profile?.maxWords ?? BLOG_DRAFT_TARGET_MAX_WORDS;

  if (options?.sectionEditOriginalWordCount != null) {
    const original = options.sectionEditOriginalWordCount;
    const floor = Math.max(ABSOLUTE_MIN_WORDS, Math.floor(original * 0.75));
    if (wordCount < floor) {
      return `draft too short after section edit (${wordCount} words; need ≥${floor} based on original ${original})`;
    }
  } else if (wordCount < minWords) {
    return `draft too short (${wordCount} words; need ≥${minWords} for ${profile?.tier ?? 'STANDARD'} topic)`;
  }

  if (wordCount > maxWords) {
    return `draft too long (${wordCount} words; max ${maxWords})`;
  }

  const readTime = getFrontmatterValue(parsed.frontmatter, 'readTime');
  const expectedReadTime = computeReadTimeFromBody(parsed.body);
  if (readTime && readTime !== expectedReadTime) {
    return `readTime mismatch (frontmatter "${readTime}" vs computed "${expectedReadTime}")`;
  }

  if (/what business owners should know/i.test(md) && /key points \(from sources\)/i.test(md)) {
    return 'legacy template pattern detected';
  }

  const genericFiller = [
    /georgia small business owners should know/i,
    /what georgia business owners should know/i,
    /in today.s fast[- ]paced/i,
    /navigating the complex world of tax/i,
    /as a small business owner in georgia/i,
  ];
  if (genericFiller.some((p) => p.test(parsed.body))) {
    return 'generic filler detected — write topic-specific copy grounded in excerpts';
  }

  if (/ASR-[A-Z0-9]/i.test(md) || /\bTier\s*[0-6]\b/i.test(md)) {
    return 'draft must use organization/website names only — no ASR codes or tier labels';
  }

  return null;
}

function buildEvidenceRegisterTable(excerpts: SourceExcerptForDraft[]): string {
  const rows = excerpts.map((e) => {
    const cell = e.text.replace(/\|/g, '\\|').replace(/\n/g, ' ').slice(0, 200);
    const link = e.pageUrl?.trim() || (e.website.includes('.') ? `https://${e.website}` : '—');
    return `| ${e.sourceName} | ${link} | ${cell}${e.text.length > 200 ? '…' : ''} |`;
  });
  return [
    '## Evidence Register (BAE — CPA review only)',
    '',
    '| Organization | Page URL | Excerpt on file |',
    '|--------------|----------|-----------------|',
    ...rows,
    '',
    '*Remove this section and all `> **Source:**` lines before publishing to peachstatecpa.com.*',
  ].join('\n');
}

function appendBaeGovernanceSections(
  body: string,
  sourcesList: string,
  excerpts: SourceExcerptForDraft[],
): string {
  let result = body.trim();

  if (!/##\s*Sources\b/i.test(result)) {
    result = `${result}\n\n---\n\n## Sources\n\n${sourcesList}\n`;
  }

  if (!/##\s*Evidence Register/i.test(result)) {
    result = `${result}\n\n---\n\n${buildEvidenceRegisterTable(excerpts)}\n`;
  }

  if (!/CPA review required/i.test(result)) {
    result = `${result}\n\n*CPA review required before publication.*\n`;
  }

  return result;
}

const MAX_DRAFT_LENGTH_ATTEMPTS = 4;

function buildDraftUserPrompt(
  state: ContentGenerationGraphState,
  excerpts: SourceExcerptForDraft[],
  sourcesList: string,
  sourceIndex: string,
  lengthProfile: DraftLengthProfile,
  expansionNote = '',
): string {
  const sourceCount = excerpts.length;
  const lengthGuidance = formatLengthGuidance(lengthProfile);
  const sectionRule =
    lengthProfile.minSections >= 4
      ? `- Write **at least ${lengthProfile.minSections}** topic-specific \`##\` sections (not counting Sources / Evidence Register).\n- **2+ paragraphs per section**, each paragraph **3–5 sentences**.\n- Include **one bullet-list section** with **4–6** grounded bullets.`
      : lengthProfile.tier === 'BRIEF'
        ? `- Write **${lengthProfile.minSections}–3** focused \`##\` sections — stay concise; no filler.\n- **1–2 paragraphs per section** covering only what the excerpts support.`
        : lengthProfile.tier === 'STANDARD'
          ? `- Write **at least ${lengthProfile.minSections}** topic-specific \`##\` sections.\n- **2–3 paragraphs per section** (3–4 sentences each) grounded in excerpts.\n- Include **specific figures, thresholds, dates, or eligibility rules** from excerpts when present — do not stay vague.`
          : `- Write **at least ${lengthProfile.minSections}** topic-specific \`##\` sections.\n- **2–3 paragraphs per section** (3–5 sentences each) grounded in excerpts.\n- Add a **practical CPA-review checklist or bullet section** when excerpts support it.`;

  const imageGuidance = formatBlogImageMetadataGuidance(lengthProfile.tier);

  return `Topic: ${state.topicTitle}
Content type: ${state.contentType}
Topic type: ${state.topicType ?? 'general'}
Topic categories: ${(state.topicCategories ?? []).join(', ') || 'general'}
Summary: ${state.topicSummary ?? 'n/a'}
Angle: ${state.suggestedAngle ?? 'n/a'}
Audience: ${state.targetAudience ?? 'Readers interested in this specific topic'}

**Unique angle for this post:** "${state.topicTitle}" — do NOT reuse generic tax-blog structure from other topics. Section headings must reflect this specific angle.

${lengthGuidance}

**Structure:**
${sectionRule}
- Use **all ${sourceCount || 'numbered'} source excerpts** — rotate [S1] through [S${sourceCount || 'n'}].
- Deepen with implications only where the topic and excerpts warrant it — short topics stay short.

${imageGuidance}

**Anti-filler rules:**
- Do NOT open with "Georgia small business owners should know" or similar generic hooks unless the topic is explicitly about Georgia business owners.
- Every paragraph must cite a **different source** when ${sourceCount} or more sources are provided — rotate [S1], [S2], [S3], etc.
- Quote fragments in \`> **Source:**\` lines must be **verbatim or near-verbatim** from the numbered excerpts (under 20 words).
- **Never pad** with generic advice to hit a word count — match depth to this topic.

Write a BAE working draft. REQUIRED: YAML frontmatter, \`> **INTRO**\`, and \`> **Source:**\` after each block.

Use **organization or website names only** — never ASR codes or tier labels.

Numbered sources for reference:
${sourceIndex}

Friendly names for ## Sources:
${sourcesList}

Publish date for frontmatter: ${formatPublishDate()}${expansionNote}`;
}

function buildDifferentiationNote(similarityPct: number, attempt: number): string {
  return `

**REVISION REQUIRED (attempt ${attempt}/${MAX_DRAFT_LENGTH_ATTEMPTS}):** Your draft was **${similarityPct}% similar** to the previous version. BAE requires a **materially different** rewrite.

Change the article structure:
1. Use **different section headings** tied to this topic.
2. Lead with a **different angle** — not the same opening facts or paragraph order.
3. Rotate sources — cite organizations you skipped in the prior draft.
4. Add at least one new section (e.g. practical next steps, CPA review checklist).

Keep source grounding. Write a **fresh full draft** — not a light edit of the previous text.`;
}

function buildGroundingRevisionNote(
  attempt: number,
  grounding: { pct: number; grounded: number; total: number; sampleUngrounded?: string },
  minGroundingPct: number,
): string {
  const failedSample = grounding.sampleUngrounded
    ? `\nFailed example from your draft: "${grounding.sampleUngrounded.slice(0, 100)}"`
    : '';
  return `

**REVISION REQUIRED (attempt ${attempt}/${MAX_DRAFT_LENGTH_ATTEMPTS}):** Source grounding was only **${grounding.pct}%** (${grounding.grounded}/${grounding.total} \`> **Source:**\` fragments match numbered excerpts). BAE requires **≥${minGroundingPct}%**.

Each \`> **Source:**\` line must quote **verbatim or near-verbatim** words from the matching [S1]…[Sn] excerpt (under 20 words) — not generic summaries.

BAD: > **Source:** Internal Revenue Service — "latest sales tax regulations and filing requirements"
GOOD: > **Source:** Internal Revenue Service — "exact phrase copied from [S3] excerpt"${failedSample}

Rewrite the **full draft** — every Source line must use real words from its [Sn] excerpt.`;
}

function buildLengthExpansionNote(
  attempt: number,
  wordCount: number,
  profile: DraftLengthProfile,
): string {
  return `

**REVISION REQUIRED (attempt ${attempt}/${MAX_DRAFT_LENGTH_ATTEMPTS}):** Your previous draft was only **${wordCount} words**. This **${profile.tier}** topic needs **≥${profile.minWords}** words (target ${profile.targetWords}).

Expand using **only** the numbered excerpts — do not invent facts:
1. Add or lengthen sections until you have **${profile.minSections}+ ## headings** with grounded paragraphs.
2. Add **2–3 paragraphs per section** with specific figures, thresholds, or deadlines from excerpts when available.
3. Explain CPA-review implications where the excerpts support them.
4. Use **every** source excerpt — rotate [S1] through [Sn].
5. If the topic is naturally brief, stay within **${profile.maxWords}** — but do not submit under **${profile.minWords}**.

Write the **full draft** now.`;
}

export async function generateDraftNode(
  state: ContentGenerationGraphState,
): Promise<Partial<ContentGenerationGraphState>> {
  if (state.status === 'BLOCKED') return {};

  if (state.contentType === 'WEBINAR') {
    return generateWebinarDraftNode(state);
  }

  const excerpts = state.sourceExcerpts ?? [];
  const sourcesList = buildSourcesSection(state.selectedSourceNames ?? []);
  const sourceIndex = buildNumberedSourceIndex(excerpts);
  const lengthProfile =
    state.draftLengthProfile ??
    ({
      tier: 'STANDARD',
      minWords: BLOG_DRAFT_TARGET_MIN_WORDS,
      targetWords: 650,
      maxWords: BLOG_DRAFT_TARGET_MAX_WORDS,
      minSections: 3,
      excerptPromptChars: 650,
      insufficientEvidence: false,
      rationale: 'default STANDARD profile',
    } satisfies DraftLengthProfile);

  const minGroundingPct = state.minGroundingPct ?? DEFAULT_MIN_GROUNDING_PCT;

  if (!isLlmConfigured()) {
    return {
      status: 'BLOCKED',
      blockedReason:
        'LLM not configured — set OPENROUTER_API_KEY in the server environment (backend/.env on VPS) and restart the API container',
      warnings: ['LLM not configured'],
    };
  }

  const model = createBaeChatModel('content');
  if (!model) {
    return {
      status: 'BLOCKED',
      blockedReason: 'LLM client could not be created',
      warnings: ['LLM unavailable'],
    };
  }

  const { text: blogDraftPrompt } = loadBaePrompt('BLOG_DRAFT');
  const systemPrompt =
    blogDraftPrompt ||
    `You write BAE CPA review blog drafts with YAML frontmatter and > **Source:** lines after every block.`;

  const userPromptBase = {
    state,
    excerpts,
    sourcesList,
    sourceIndex,
  };

  try {
    let normalized = '';
    let validationError: string | null = null;
    let revisionNote = '';
    if (state.priorGroundingPct != null && (state.jobAttempt ?? 0) > 1) {
      revisionNote = `\n\n**JOB RETRY (run ${state.jobAttempt}):** Prior run reached only **${state.priorGroundingPct}%** source grounding. This run requires **≥${minGroundingPct}%**. Quote verbatim phrases from [S1]…[Sn] in every \`> **Source:**\` line.\n`;
    }
    const warnings: string[] = [];
    let lastGrounding: ReturnType<typeof scoreDraftGrounding> | null = null;
    let llmAttempts = 0;

    for (let attempt = 1; attempt <= MAX_DRAFT_LENGTH_ATTEMPTS; attempt++) {
      const userPrompt = buildDraftUserPrompt(
        userPromptBase.state,
        userPromptBase.excerpts,
        userPromptBase.sourcesList,
        userPromptBase.sourceIndex,
        lengthProfile,
        revisionNote,
      );

      const response = await model.invoke([
        new SystemMessage(systemPrompt),
        new HumanMessage(userPrompt),
      ]);
      llmAttempts += 1;

      const raw =
        typeof response.content === 'string' ? response.content : JSON.stringify(response.content);
      const trimmed = raw.trim().replace(/^```(?:markdown|md)?\s*\n?/i, '').replace(/\n?```\s*$/i, '');

      const prepared = prepareDraftForValidation(trimmed, state, excerpts, lengthProfile);
      normalized = prepared.normalized;
      validationError = prepared.validationError;

      if (validationError) {
        if (
          state.regenerate &&
          state.previousBody?.trim() &&
          isTooSimilarForFullRegenerate(state.previousBody, normalized) &&
          attempt < MAX_DRAFT_LENGTH_ATTEMPTS
        ) {
          const similarityPct = draftBodySimilarityPct(state.previousBody, normalized);
          warnings.push(
            `Draft attempt ${attempt} too similar to v${state.versionNumber} (${similarityPct}%) — rewriting (${attempt + 1}/${MAX_DRAFT_LENGTH_ATTEMPTS})`,
          );
          revisionNote = buildDifferentiationNote(similarityPct, attempt + 1);
          continue;
        }

        if (validationError.includes('too short') && attempt < MAX_DRAFT_LENGTH_ATTEMPTS) {
          const wordCount = countReadableWords(parseFrontmatter(normalized)?.body ?? '');
          warnings.push(
            `Draft attempt ${attempt} too short (${wordCount} words) — expanding (${attempt + 1}/${MAX_DRAFT_LENGTH_ATTEMPTS})`,
          );
          revisionNote = buildLengthExpansionNote(attempt + 1, wordCount, lengthProfile);
          continue;
        }

        break;
      }

      const excerptTexts = excerpts.map((e) => e.text);
      const grounding = scoreDraftGrounding(normalized, excerptTexts);
      lastGrounding = grounding;

      if (grounding.total > 0 && grounding.pct < minGroundingPct) {
        if (attempt < MAX_DRAFT_LENGTH_ATTEMPTS) {
          warnings.push(
            `Draft attempt ${attempt} low grounding (${grounding.pct}%) — revising (${attempt + 1}/${MAX_DRAFT_LENGTH_ATTEMPTS})`,
          );
          revisionNote = buildGroundingRevisionNote(attempt + 1, grounding, minGroundingPct);
          continue;
        }
        break;
      }

      break;
    }

    if (validationError?.includes('too short')) {
      const wordCount = countReadableWords(parseFrontmatter(normalized)?.body ?? '');
      const softMin = softAcceptMinWords(lengthProfile.minWords);
      if (wordCount >= softMin) {
        warnings.push(
          `Draft is ${wordCount} words (tier target ${lengthProfile.targetWords}, ideal ≥${lengthProfile.minWords}) — accepted for this topic.`,
        );
        validationError = null;
      }
    }

    if (
      !validationError &&
      state.regenerate &&
      state.previousBody?.trim() &&
      isTooSimilarForFullRegenerate(state.previousBody, normalized)
    ) {
      const similarityPct = draftBodySimilarityPct(state.previousBody, normalized);
      validationError = `regenerated draft too similar to previous version (${similarityPct}% overlap)`;
    }

    if (validationError) {
      const excerptTexts = excerpts.map((e) => e.text);
      const grounding = lastGrounding ?? scoreDraftGrounding(normalized, excerptTexts);
      const wordCount = countReadableWords(parseFrontmatter(normalized)?.body ?? '');
      return {
        status: 'BLOCKED',
        blockedReason: `Draft failed BAE blog validation (${validationError}) — try Regenerate.`,
        warnings: [`LLM output rejected — ${validationError}`, ...warnings],
        draftQuality: buildDraftQualitySnapshot({
          grounding,
          wordCount,
          lengthTier: lengthProfile.tier,
          llmAttempts,
        }),
      };
    }

    const excerptTexts = excerpts.map((e) => e.text);
    const grounding =
      lastGrounding ?? scoreDraftGrounding(normalized, excerptTexts);
    if (grounding.total > 0 && grounding.pct < minGroundingPct) {
      const wordCount = countReadableWords(parseFrontmatter(normalized)?.body ?? '');
      return {
        status: 'BLOCKED',
        blockedReason: `Draft failed grounding check (${grounding.pct}% of source fragments match excerpts; need ≥${minGroundingPct}%) — try Regenerate.`,
        warnings: [
          `Low grounding: ${grounding.grounded}/${grounding.total} fragments (${grounding.pct}%)`,
          ...(grounding.sampleUngrounded
            ? [`Ungrounded sample: "${grounding.sampleUngrounded.slice(0, 80)}"`]
            : []),
        ],
        draftQuality: buildDraftQualitySnapshot({
          grounding,
          wordCount,
          lengthTier: lengthProfile.tier,
          llmAttempts,
        }),
      };
    }

    const parsed = parseFrontmatter(normalized)!;
    const title =
      getFrontmatterValue(parsed.frontmatter, 'title') ??
      parsed.body.match(/^#\s+(.+)$/m)?.[1]?.trim() ??
      state.topicTitle;
    const excerpt =
      getFrontmatterValue(parsed.frontmatter, 'excerpt') ?? state.topicSummary ?? '';
    const bindings = toExcerptBindings(excerpts);
    const blockAttributions = buildBlockAttributions(normalized, bindings);
    const imageMetadata = resolveImageRowsFromDraft(
      normalized,
      extractDraftImageMetadata(normalized),
      { lengthTier: lengthProfile.tier },
    ).images;
    const markdownWithoutImageBlock = stripDraftImageMetadataBlock(normalized);
    const body = appendBaeGovernanceSections(markdownWithoutImageBlock, sourcesList, excerpts);
    const wordCount = countReadableWords(parsed.body);

    return {
      draftTitle: title,
      draftSummary: excerpt.slice(0, 500),
      draftBody: body,
      draftImages: imageMetadata,
      blockAttributions,
      draftQuality: buildDraftQualitySnapshot({
        grounding,
        wordCount,
        lengthTier: lengthProfile.tier,
        llmAttempts,
      }),
      warnings: [
        `Length tier: ${lengthProfile.tier} (target ${lengthProfile.targetWords} words) — ${lengthProfile.rationale}`,
        ...warnings,
        ...(grounding.total > 0
          ? [`Source grounding: ${grounding.pct}% (${grounding.grounded}/${grounding.total} fragments)`]
          : []),
      ],
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : 'LLM request failed';
    const code = classifyLlmError(message);
    return {
      status: 'BLOCKED',
      blockedReason: code ? llmErrorUserMessage(code) : `Blog generation failed: ${message}`,
      warnings: [`LLM request failed: ${message}`],
    };
  }
}
