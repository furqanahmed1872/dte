import { HumanMessage, SystemMessage } from '@langchain/core/messages';
import { createBaeChatModel, isLlmConfigured } from '../../services/llm-client';
import { loadBaePrompt } from '../../utils/prompt-registry';
import { countReadableWords } from '../../utils/draft-meta';
import type { ContentGenerationGraphState } from '../content-generation.graph';
import type { WebinarDeliveryPackDto, WebinarSlideDto } from '../../models/webinar-delivery.types';
import {
  WEBINAR_DELIVERY_DURATION_MINUTES,
  WEBINAR_DELIVERY_MIN_SCRIPT_WORDS,
  WEBINAR_DELIVERY_TARGET_SCRIPT_WORDS,
} from '../../models/webinar-delivery.types';
import {
  assembleWebinarDeliveryPack,
  parseWebinarSlidesJson,
  validateWebinarDeliveryPack,
  validateWebinarSlideDeck,
} from '../../utils/webinar-delivery-parser';
import type { SourceExcerptForDraft } from './content-load-context';

const MAX_SLIDE_ATTEMPTS = 3;
const MAX_SEGMENT_ATTEMPTS = 4;
/** Two slides per call — smaller targets the model can reliably hit in one response. */
const SLIDES_PER_SCRIPT_CHUNK = 2;
const SCRIPT_CHUNK_MAX_TOKENS = 16384;
const SEGMENT_MIN_WORD_RATIO = 0.45;

function stripMarkdownFences(raw: string): string {
  return raw
    .trim()
    .replace(/^```(?:markdown|md)?\s*\n?/i, '')
    .replace(/\n?```\s*$/i, '')
    .trim();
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

function extractDetailPageOutline(detailPageMarkdown: string): string {
  const body = detailPageMarkdown.replace(/^---[\s\S]*?---\s*\n/, '');
  const sections = body.match(/^## .+$/gm) ?? [];
  return sections.join('\n') || '(See detail page body below)';
}

function chunkSlides(slides: WebinarSlideDto[]): WebinarSlideDto[][] {
  const chunks: WebinarSlideDto[][] = [];
  for (let i = 0; i < slides.length; i += SLIDES_PER_SCRIPT_CHUNK) {
    chunks.push(slides.slice(i, i + SLIDES_PER_SCRIPT_CHUNK));
  }
  return chunks;
}

function minWordsForChunk(chunk: WebinarSlideDto[], totalSlides: number): number {
  const share = chunk.length / totalSlides;
  return Math.max(400, Math.ceil(WEBINAR_DELIVERY_TARGET_SCRIPT_WORDS * share));
}

function formatSlideList(slides: WebinarSlideDto[]): string {
  return slides
    .map((s) => {
      const visual =
        s.visual && s.visual.type !== 'none'
          ? `\n  Visual: ${s.visual.type}${s.visual.items?.length ? ` — ${s.visual.items.join(' → ')}` : ''}`
          : '';
      return `Slide ${String(s.slideNumber).padStart(2, '0')}: ${s.title}\n  Bullets: ${s.bullets.join('; ') || '(none)'}${s.detail ? `\n  Detail: ${s.detail}` : ''}${visual}`;
    })
    .join('\n\n');
}

function buildSlidesUserPrompt(
  state: ContentGenerationGraphState,
  sourceIndex: string,
  revisionNote = '',
): string {
  const detailBody = state.draftBody ?? '';
  return `Webinar title: ${state.draftTitle ?? state.topicTitle}
Topic categories: ${(state.topicCategories ?? []).join(', ') || 'general'}
Target session: ${WEBINAR_DELIVERY_DURATION_MINUTES} minutes

Detail page (structure + facts):
---
${detailBody.slice(0, 10000)}
---

Outline:
${extractDetailPageOutline(detailBody)}

Sources:
${sourceIndex}

Return JSON with slides array only (16–20 slides).
${revisionNote}`;
}

function buildScriptSegmentPrompt(params: {
  state: ContentGenerationGraphState;
  sourceIndex: string;
  chunk: WebinarSlideDto[];
  chunkIndex: number;
  totalChunks: number;
  totalSlides: number;
  minWords: number;
  revisionNote?: string;
}): string {
  const isFirst = params.chunkIndex === 0;
  const firstSlide = params.chunk[0]?.slideNumber ?? 1;
  const lastSlide = params.chunk[params.chunk.length - 1]?.slideNumber ?? firstSlide;

  return `Webinar: ${params.state.draftTitle ?? params.state.topicTitle}
Segment ${params.chunkIndex + 1} of ${params.totalChunks} — slides ${firstSlide} through ${lastSlide} ONLY.

**Minimum ${params.minWords} words** in this segment (required for 50-minute pacing).

Slides to cover (in order):
${formatSlideList(params.chunk)}

Source excerpts:
${params.sourceIndex}

${isFirst ? 'Open with a brief welcome for slide 1, then teach each slide in order.' : 'Continue naturally from the prior segment — do not re-welcome the audience.'}
Include a > **CUE:** line before each slide's spoken content.
Return markdown only.
${params.revisionNote ?? ''}`;
}

async function generateSlides(
  state: ContentGenerationGraphState,
  sourceIndex: string,
  warnings: string[],
): Promise<{ slides: WebinarSlideDto[] } | { error: string }> {
  const model = createBaeChatModel('content', { maxTokens: 4096 });
  if (!model) return { error: 'LLM client could not be created' };

  const { text: slidesPrompt } = loadBaePrompt('WEBINAR_DELIVERY_SLIDES');
  const systemPrompt =
    slidesPrompt || 'Return JSON with slides array only for a CPA webinar deck.';

  let revisionNote = '';
  for (let attempt = 1; attempt <= MAX_SLIDE_ATTEMPTS; attempt++) {
    const response = await model.invoke([
      new SystemMessage(systemPrompt),
      new HumanMessage(buildSlidesUserPrompt(state, sourceIndex, revisionNote)),
    ]);

    const raw =
      typeof response.content === 'string' ? response.content : JSON.stringify(response.content);
    const slides = parseWebinarSlidesJson(raw);

    if (!slides) {
      if (attempt < MAX_SLIDE_ATTEMPTS) {
        warnings.push(`Slide deck attempt ${attempt} — invalid JSON`);
        revisionNote = '\n\nFix: return ONLY valid JSON with a slides array.';
        continue;
      }
      return { error: 'invalid slide deck JSON' };
    }

    const slideOnlyError = validateWebinarSlideDeck(slides);
    if (slideOnlyError) {
      if (attempt < MAX_SLIDE_ATTEMPTS) {
        warnings.push(`Slide deck attempt ${attempt} — ${slideOnlyError}`);
        revisionNote = `\n\nFix: ${slideOnlyError}`;
        continue;
      }
      return { error: slideOnlyError };
    }

    return { slides };
  }

  return { error: 'slide deck generation failed' };
}

async function generateScriptSegment(
  state: ContentGenerationGraphState,
  sourceIndex: string,
  chunk: WebinarSlideDto[],
  chunkIndex: number,
  totalChunks: number,
  totalSlides: number,
  warnings: string[],
): Promise<{ text: string } | { error: string }> {
  const model = createBaeChatModel('content', { maxTokens: SCRIPT_CHUNK_MAX_TOKENS });
  if (!model) return { error: 'LLM client could not be created' };

  const { text: scriptPrompt } = loadBaePrompt('WEBINAR_DELIVERY_SCRIPT');
  const systemPrompt =
    scriptPrompt || 'Write markdown presenter script with CUE lines for assigned slides only.';

  const minWords = minWordsForChunk(chunk, totalSlides);
  let revisionNote = '';

  for (let attempt = 1; attempt <= MAX_SEGMENT_ATTEMPTS; attempt++) {
    const response = await model.invoke([
      new SystemMessage(systemPrompt),
      new HumanMessage(
        buildScriptSegmentPrompt({
          state,
          sourceIndex,
          chunk,
          chunkIndex,
          totalChunks,
          totalSlides,
          minWords,
          revisionNote,
        }),
      ),
    ]);

    const raw =
      typeof response.content === 'string' ? response.content : JSON.stringify(response.content);
    const text = stripMarkdownFences(raw);
    const words = countReadableWords(text);

    if (words < minWords * SEGMENT_MIN_WORD_RATIO) {
      if (attempt < MAX_SEGMENT_ATTEMPTS) {
        warnings.push(
          `Script segment ${chunkIndex + 1} attempt ${attempt} short (${words}/${minWords} words)`,
        );
        revisionNote = `\n\nREVISION: Only ${words} words — expand to at least ${minWords} words. Add 3–4 paragraphs per slide with examples from the sources.`;
        continue;
      }
      warnings.push(
        `Script segment ${chunkIndex + 1} below target (${words}/${minWords} words) — will expand in final pass`,
      );
    }

    let missingCueSlide: WebinarSlideDto | null = null;
    for (const slide of chunk) {
      const cue = new RegExp(`\\[Slide\\s+0?${slide.slideNumber}\\]`, 'i');
      if (!cue.test(text)) {
        missingCueSlide = slide;
        break;
      }
    }

    if (missingCueSlide) {
      if (attempt < MAX_SEGMENT_ATTEMPTS) {
        warnings.push(
          `Script segment ${chunkIndex + 1} missing cue for slide ${missingCueSlide.slideNumber}`,
        );
        revisionNote = `\n\nREVISION: Add > **CUE:** [Slide ${String(missingCueSlide.slideNumber).padStart(2, '0')}] ${missingCueSlide.title} — advance slide`;
        continue;
      }
      return {
        error: `segment ${chunkIndex + 1} missing cue for slide ${missingCueSlide.slideNumber}`,
      };
    }

    return { text };
  }

  return { error: `script segment ${chunkIndex + 1} failed` };
}

async function expandScriptToTarget(
  state: ContentGenerationGraphState,
  sourceIndex: string,
  pack: WebinarDeliveryPackDto,
  warnings: string[],
): Promise<string> {
  const currentWords = countReadableWords(pack.script);
  if (currentWords >= WEBINAR_DELIVERY_MIN_SCRIPT_WORDS) {
    return pack.script;
  }

  const model = createBaeChatModel('content', { maxTokens: SCRIPT_CHUNK_MAX_TOKENS });
  if (!model) return pack.script;

  const gap = WEBINAR_DELIVERY_MIN_SCRIPT_WORDS - currentWords;
  warnings.push(`Script expansion pass (${currentWords} → ≥${WEBINAR_DELIVERY_MIN_SCRIPT_WORDS} words)`);

  const response = await model.invoke([
    new SystemMessage(
      'You expand CPA webinar presenter scripts. Return ONLY the full revised markdown script. Keep every existing > **CUE:** [Slide NN] line. Add teaching depth between cues using only provided sources. Do not remove slides or cues.',
    ),
    new HumanMessage(`Webinar: ${state.draftTitle ?? state.topicTitle}

Current script (${currentWords} words) — expand by ~${gap} words to reach a 50-minute live session (~${WEBINAR_DELIVERY_MIN_SCRIPT_WORDS}+ words total).

Slide deck for reference:
${formatSlideList(pack.slides)}

Sources:
${sourceIndex}

--- CURRENT SCRIPT ---
${pack.script}
--- END ---

Return the complete expanded script markdown with all slide cues preserved.`),
  ]);

  const raw =
    typeof response.content === 'string' ? response.content : JSON.stringify(response.content);
  const expanded = stripMarkdownFences(raw);
  return expanded.length > pack.script.length ? expanded : pack.script;
}

export async function generateWebinarDeliveryNode(
  state: ContentGenerationGraphState,
): Promise<Partial<ContentGenerationGraphState>> {
  if (state.status === 'BLOCKED') return {};
  if (state.contentType !== 'WEBINAR') return {};
  if (!state.draftBody?.trim()) {
    return {
      status: 'BLOCKED',
      blockedReason: 'Webinar detail page draft missing — cannot generate script and slides',
    };
  }

  if (!isLlmConfigured()) {
    return {
      status: 'BLOCKED',
      blockedReason: 'LLM not configured — cannot generate webinar script and slides',
      warnings: ['LLM not configured for webinar delivery pack'],
    };
  }

  const excerpts = state.sourceExcerpts ?? [];
  const sourceIndex = buildNumberedSourceIndex(excerpts);
  const warnings: string[] = [];

  try {
    const slidesResult = await generateSlides(state, sourceIndex, warnings);
    if ('error' in slidesResult) {
      return {
        status: 'BLOCKED',
        blockedReason: `Webinar slide deck failed (${slidesResult.error}) — try Regenerate.`,
        warnings: [...warnings, slidesResult.error],
      };
    }

    const { slides } = slidesResult;
    const chunks = chunkSlides(slides);
    const scriptParts: string[] = [];

    for (let i = 0; i < chunks.length; i++) {
      const chunk = chunks[i];
      if (!chunk?.length) continue;

      const segmentResult = await generateScriptSegment(
        state,
        sourceIndex,
        chunk,
        i,
        chunks.length,
        slides.length,
        warnings,
      );

      if ('error' in segmentResult) {
        return {
          status: 'BLOCKED',
          blockedReason: `Webinar script failed (${segmentResult.error}) — try Regenerate.`,
          warnings: [...warnings, segmentResult.error],
        };
      }

      scriptParts.push(segmentResult.text);
    }

    let pack = assembleWebinarDeliveryPack(slides, scriptParts.join('\n\n'));

    if (countReadableWords(pack.script) < WEBINAR_DELIVERY_MIN_SCRIPT_WORDS) {
      const expandedScript = await expandScriptToTarget(state, sourceIndex, pack, warnings);
      pack = assembleWebinarDeliveryPack(slides, expandedScript);
    }

    let validationError = validateWebinarDeliveryPack(pack);

    if (validationError?.includes('script too short')) {
      const expandedScript = await expandScriptToTarget(state, sourceIndex, pack, warnings);
      pack = assembleWebinarDeliveryPack(slides, expandedScript);
      validationError = validateWebinarDeliveryPack(pack);
    }

    if (validationError) {
      return {
        status: 'BLOCKED',
        blockedReason: `Webinar script/slides failed validation (${validationError}) — try Regenerate.`,
        warnings: [...warnings, validationError],
      };
    }

    const scriptWords = countReadableWords(pack.script);
    return {
      webinarDeliveryPack: pack,
      warnings: [
        ...warnings,
        `Webinar delivery pack: ${pack.slides.length} slides, ${scriptWords} script words (~${pack.durationMinutes} min), ${chunks.length} script segments`,
      ],
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : 'LLM request failed';
    return {
      status: 'BLOCKED',
      blockedReason: `Webinar script/slides generation failed: ${message}`,
      warnings: [`Delivery pack LLM failed: ${message}`],
    };
  }
}
