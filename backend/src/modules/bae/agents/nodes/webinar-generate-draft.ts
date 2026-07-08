import { HumanMessage, SystemMessage } from '@langchain/core/messages';
import { createBaeChatModel, isLlmConfigured } from '../../services/llm-client';
import type { DraftQualitySnapshot } from '../../jobs/draft-quality-matrix';
import { loadBaePrompt } from '../../utils/prompt-registry';
import {
  DEFAULT_MIN_GROUNDING_PCT,
  scoreDraftGrounding,
} from '../../utils/grounding';
import {
  buildBlockAttributions,
} from '../../utils/block-attribution';
import type { ExcerptBinding } from '../../models/block-attribution.types';
import { countReadableWords } from '../../utils/draft-meta';
import type { ContentGenerationGraphState } from '../content-generation.graph';
import type { SourceExcerptForDraft } from './content-load-context';

const MAX_WEBINAR_ATTEMPTS = 3;

const REQUIRED_SECTIONS = [
  '## About This Session',
  '## Learning Objectives',
  '## What You Will Gain',
  '## Real-World Applications',
  '## Common Challenges Covered',
  '## Implementation Roadmap',
  '## Featured Speakers',
  '## Frequently Asked Questions',
] as const;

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

function defaultWebinarFrontmatter(state: ContentGenerationGraphState, title: string): string {
  const scheduled = new Date();
  scheduled.setDate(scheduled.getDate() + 14);
  const dateLabel = scheduled.toLocaleDateString('en-US', {
    month: 'short',
    day: '2-digit',
    year: 'numeric',
  });
  return `contentKind: webinar
title: ${title}
slug: ${slugify(title)}
category: ${mapCategory(state.topicCategories)}
statusLabel: Live Session
scheduledDate: ${dateLabel}
scheduledTime: 11:00 AM EST
durationMinutes: 50
featuredSpeaker: Derek Grills
featuredSpeakerRole: Risk Advisory Partner
cardSummary: ${state.topicSummary ?? title}
speakers:
  - name: Derek Grills
    role: Risk Advisory Partner
    bio: Derek Grills leads Peach State CPA, helping Georgia businesses with tax planning and advisory services.
    initials: DG
learningObjectives:
  - title: Apply topic-specific guidance
    description: Ground objectives in provided source excerpts.
commonChallenges:
  - Reactive, last-minute planning
quoteText: Tax planning should guide business strategy, not follow it.
quoteAuthor: Derek Grills
faqs:
  - question: Who should attend this webinar?
    answer: Business owners and operators seeking practical CPA-reviewed guidance on this topic.
image: /assets/images/blogs/blog-placeholder.jpg`;
}

function ensureWebinarFrontmatter(raw: string, state: ContentGenerationGraphState): string {
  const parsed = parseFrontmatter(raw);
  const title = state.topicTitle ?? 'Untitled webinar';
  if (parsed) {
    const fm = parsed.frontmatter.includes('contentKind:')
      ? parsed.frontmatter
      : `contentKind: webinar\n${parsed.frontmatter}`;
    return `---\n${fm}\n---\n\n${parsed.body.trim()}`;
  }
  return `---\n${defaultWebinarFrontmatter(state, title)}\n---\n\n${raw.trim()}`;
}

function validateWebinarDraft(raw: string): string | null {
  const parsed = parseFrontmatter(raw);
  if (!parsed) return 'missing YAML frontmatter';

  if (!/contentKind:\s*webinar/i.test(parsed.frontmatter)) {
    return 'frontmatter must include contentKind: webinar';
  }

  if (!getFrontmatterValue(parsed.frontmatter, 'title')?.trim()) {
    return 'frontmatter missing title';
  }

  for (const section of REQUIRED_SECTIONS) {
    if (!parsed.body.includes(section)) {
      return `missing section ${section}`;
    }
  }

  const wordCount = countReadableWords(parsed.body);
  if (wordCount < 280) {
    return `body too short (${wordCount} words)`;
  }

  return null;
}

function appendWebinarGovernanceSections(
  body: string,
  sourcesList: string,
  excerpts: SourceExcerptForDraft[],
): string {
  let result = body.trim();

  if (!/##\s*Sources\b/i.test(result)) {
    result = `${result}\n\n---\n\n## Sources\n\n${sourcesList}\n`;
  }

  if (!/##\s*Evidence Register/i.test(result) && excerpts.length) {
    const rows = excerpts
      .map(
        (e, i) =>
          `| S${i + 1} | ${e.sourceName.replace(/\|/g, '/')} | ${e.text.slice(0, 120).replace(/\|/g, '/')}… |`,
      )
      .join('\n');
    result = `${result}\n\n---\n\n## Evidence Register\n\n| Ref | Source | Excerpt |\n| --- | --- | --- |\n${rows}\n`;
  }

  return result;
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

function buildWebinarUserPrompt(
  state: ContentGenerationGraphState,
  sourcesList: string,
  sourceIndex: string,
  revisionNote = '',
): string {
  return `Topic: ${state.topicTitle}
Content type: WEBINAR
Topic categories: ${(state.topicCategories ?? []).join(', ') || 'general'}
Summary / angle: ${state.topicSummary ?? 'n/a'}

Write a complete webinar CPA review draft (frontmatter + all required ## sections).

Sources on file:
${sourcesList}

Numbered excerpts (cite with [S1]…[Sn] and > **Source:** lines):
${sourceIndex}

Rules:
- Match Peach State webinar detail page structure from the system prompt.
- cardSummary is frontmatter only (for PAP listing) — do not render a listing card in the body.
- scheduledDate / scheduledTime are display labels (e.g. Jul 03, 2026 · 11:00 AM EST).
- Include 3–5 learning objectives and 3–5 FAQs.
- Featured speaker defaults to Derek Grills unless topic clearly needs another role label.
${revisionNote}`;
}

function buildGroundingRevisionNote(
  attempt: number,
  grounding: ReturnType<typeof scoreDraftGrounding>,
  minGroundingPct: number,
): string {
  return `

**REVISION REQUIRED (attempt ${attempt}/${MAX_WEBINAR_ATTEMPTS}):** Grounding was ${grounding.pct}% (need ≥${minGroundingPct}%) — add or fix > **Source:** lines with verbatim phrases from [S1]…[Sn].`;
}

export async function generateWebinarDraftNode(
  state: ContentGenerationGraphState,
): Promise<Partial<ContentGenerationGraphState>> {
  if (state.status === 'BLOCKED') return {};

  const excerpts = state.sourceExcerpts ?? [];
  const sourcesList = buildSourcesSection(state.selectedSourceNames ?? []);
  const sourceIndex = buildNumberedSourceIndex(excerpts);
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

  const { text: webinarDraftPrompt } = loadBaePrompt('WEBINAR_DRAFT');
  const systemPrompt =
    webinarDraftPrompt ||
    'You write BAE CPA-review webinar drafts with YAML frontmatter and > **Source:** lines after every block.';

  try {
    let normalized = '';
    let validationError: string | null = null;
    let revisionNote = '';
    if (state.priorGroundingPct != null && (state.jobAttempt ?? 0) > 1) {
      revisionNote = `\n\n**JOB RETRY (run ${state.jobAttempt}):** Prior run reached only **${state.priorGroundingPct}%** grounding. This run requires **≥${minGroundingPct}%**.\n`;
    }
    const warnings: string[] = [];
    let lastGrounding: ReturnType<typeof scoreDraftGrounding> | null = null;
    let llmAttempts = 0;

    for (let attempt = 1; attempt <= MAX_WEBINAR_ATTEMPTS; attempt++) {
      const userPrompt = buildWebinarUserPrompt(
        state,
        sourcesList,
        sourceIndex,
        revisionNote,
      );

      const response = await model.invoke([
        new SystemMessage(systemPrompt),
        new HumanMessage(userPrompt),
      ]);
      llmAttempts += 1;

      const raw =
        typeof response.content === 'string' ? response.content : JSON.stringify(response.content);
      const trimmed = raw.trim().replace(/^```(?:markdown|md|yaml)?\s*\n?/i, '').replace(/\n?```\s*$/i, '');

      normalized = ensureWebinarFrontmatter(trimmed, state);
      validationError = validateWebinarDraft(normalized);

      if (validationError) {
        if (attempt < MAX_WEBINAR_ATTEMPTS) {
          warnings.push(`Webinar attempt ${attempt} failed validation — ${validationError}`);
          revisionNote = `\n\nFix validation error: ${validationError}. Return the full draft again.`;
          continue;
        }
        break;
      }

      const excerptTexts = excerpts.map((e) => e.text);
      const grounding = scoreDraftGrounding(normalized, excerptTexts);
      lastGrounding = grounding;

      if (grounding.total > 0 && grounding.pct < minGroundingPct) {
        if (attempt < MAX_WEBINAR_ATTEMPTS) {
          warnings.push(
            `Webinar attempt ${attempt} low grounding (${grounding.pct}%) — revising (${attempt + 1}/${MAX_WEBINAR_ATTEMPTS})`,
          );
          revisionNote = buildGroundingRevisionNote(attempt + 1, grounding, minGroundingPct);
          continue;
        }
        break;
      }

      break;
    }

    const draftQuality: DraftQualitySnapshot = {
      groundingPct: lastGrounding?.total ? lastGrounding.pct : undefined,
      groundedFragments: lastGrounding?.grounded,
      totalFragments: lastGrounding?.total,
      wordCount: countReadableWords(parseFrontmatter(normalized)?.body ?? ''),
      lengthTier: 'WEBINAR',
      llmAttempts,
    };

    if (validationError) {
      return {
        status: 'BLOCKED',
        blockedReason: `Draft failed BAE webinar validation (${validationError}) — try Regenerate.`,
        warnings: [`LLM output rejected — ${validationError}`, ...warnings],
        draftQuality,
      };
    }

    const excerptTexts = excerpts.map((e) => e.text);
    const grounding = lastGrounding ?? scoreDraftGrounding(normalized, excerptTexts);
    if (grounding.total > 0 && grounding.pct < minGroundingPct) {
      return {
        status: 'BLOCKED',
        blockedReason: `Draft failed grounding check (${grounding.pct}% of source fragments match excerpts; need ≥${minGroundingPct}%) — try Regenerate.`,
        warnings: [
          `Low grounding: ${grounding.grounded}/${grounding.total} fragments (${grounding.pct}%)`,
        ],
        draftQuality,
      };
    }

    const parsed = parseFrontmatter(normalized)!;
    const title =
      getFrontmatterValue(parsed.frontmatter, 'title') ?? state.topicTitle ?? 'Untitled webinar';
    const summary =
      getFrontmatterValue(parsed.frontmatter, 'cardSummary') ??
      state.topicSummary ??
      title;
    const bindings = toExcerptBindings(excerpts);
    const blockAttributions = buildBlockAttributions(normalized, bindings);
    const body = appendWebinarGovernanceSections(normalized, sourcesList, excerpts);

    return {
      draftTitle: title,
      draftSummary: summary.slice(0, 500),
      draftBody: body,
      blockAttributions,
      draftQuality,
      warnings: [
        ...warnings,
        ...(grounding.total > 0
          ? [`Source grounding: ${grounding.pct}% (${grounding.grounded}/${grounding.total} fragments)`]
          : []),
      ],
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : 'LLM request failed';
    return {
      status: 'BLOCKED',
      blockedReason: `Webinar generation failed: ${message}`,
      warnings: [`LLM request failed: ${message}`],
    };
  }
}
