import { HumanMessage, SystemMessage } from '@langchain/core/messages';
import type { Prisma } from '@prisma/client';
import { prisma } from '../../../lib/prisma';
import { NotFoundError, ValidationError } from '../../../errors/app-error';
import { countReadableWords } from '../utils/draft-meta';
import { buildBlockAttributions } from '../utils/block-attribution';
import type { ExcerptBinding } from '../models/block-attribution.types';
import type { RegenerateSectionInput } from '../models/content-generation.schema';
import type { RegenerateSectionResultDto } from '../models/content-generation.types';
import { createBaeChatModel, isLlmConfigured } from './llm-client';
import { getActiveEvidencePacket } from './evidence-packet.service';
import { excerptForLlmPrompt, isUsableExcerpt } from '../utils/excerpt';
import { findPassageInDraft } from '../utils/section-passage-match';
import {
  mergeSectionRegenBody,
  validateSectionRegenResult,
} from '../utils/section-regen-merge';
import { runWorkPacketPipeline } from '../agents/work-packet/work-packet-pipeline';

function buildSourceIndex(
  excerpts: Array<{ sourceRef: string; sourceName: string; website: string; text: string }>,
): string {
  return excerpts
    .map(
      (e, i) =>
        `[S${i + 1}] ${e.sourceName}${e.website !== e.sourceName ? ` · ${e.website}` : ''}\n${e.text}`,
    )
    .join('\n\n');
}

export class ContentSectionRegenerateService {
  async regenerateSection(
    contentAssetId: string,
    input: RegenerateSectionInput,
    reviewerId?: string,
  ): Promise<RegenerateSectionResultDto> {
    if (!isLlmConfigured()) {
      throw new ValidationError('LLM not configured — set OPENROUTER_API_KEY');
    }

    const asset = await prisma.contentAsset.findUnique({
      where: { id: contentAssetId },
      include: { topic: true },
    });
    if (!asset?.contentBody?.trim()) {
      throw new NotFoundError('Content asset or draft body not found');
    }

    const pastedText = input.selectedText.trim();
    const resolvedPassage = findPassageInDraft(asset.contentBody, pastedText);
    if (!resolvedPassage) {
      throw new ValidationError(
        'Could not find that passage in the current draft — copy paragraph text from CPA preview or BAE markdown (same version).',
      );
    }
    const selectedText = resolvedPassage;

    const evidencePacket = await getActiveEvidencePacket(asset.topicId);
    if (!evidencePacket) {
      throw new ValidationError('No evidence packet — fetch sources before editing sections');
    }

    const sources = evidencePacket.authoritySourceLinks
      .map((l) => l.authoritySource.source)
      .filter((s): s is NonNullable<typeof s> => s != null);

    const fetchLogs = await prisma.sourceFetchLog.findMany({
      where: { topicId: asset.topicId },
      orderBy: { fetchedAt: 'desc' },
      take: 40,
    });

    const excerpts: Array<{
      sourceRef: string;
      sourceName: string;
      website: string;
      text: string;
      fetchLogId: string;
      businessKey: string;
      pageUrl: string;
      fullText: string;
    }> = [];

    for (const source of sources) {
      const log = fetchLogs.find(
        (l) => l.sourceId === source.id && isUsableExcerpt(l.excerptText, l.fetchUrl),
      );
      if (!log?.excerptText) continue;
      const text = excerptForLlmPrompt(log.excerptText, 500, log.fetchUrl);
      if (!text) continue;
      excerpts.push({
        sourceRef: `S${excerpts.length + 1}`,
        sourceName: source.sourceName,
        website: source.sourceName,
        text,
        fetchLogId: log.id,
        businessKey: source.businessKey ?? 'UNKNOWN',
        pageUrl: log.fetchUrl ?? source.primaryUrl ?? '',
        fullText: text,
      });
    }

    const model = createBaeChatModel('content');
    if (!model) throw new ValidationError('LLM client could not be created');

    const instruction =
      input.instruction?.trim() ||
      'Rewrite this section with clearer CPA-review prose grounded in the numbered sources.';

    const prompt = `You are editing ONE section of a BAE CPA-review blog draft.

Topic: ${asset.topic.topicTitle}
User instruction: ${instruction}

**Rules:**
- Rewrite ONLY the passage marked SELECTED PASSAGE below.
- Return the **complete updated markdown draft** (frontmatter + full body) with the passage replaced.
- Keep all other sections **unchanged** unless a typo must be fixed for grammar next to the edit.
- Every paragraph/bullet needs \`> **Source:**\` lines.
- Use organization names only — no ASR/tier codes.
- The rewritten passage must be **meaningfully different** from the original while staying source-grounded.

SELECTED PASSAGE:
"""
${selectedText}
"""

FULL CURRENT DRAFT:
"""
${asset.contentBody}
"""

Numbered sources:
${buildSourceIndex(excerpts)}`;

    const response = await model.invoke([
      new SystemMessage(
        'You surgically rewrite one blog section and return the full markdown document.',
      ),
      new HumanMessage(prompt),
    ]);

    const raw =
      typeof response.content === 'string' ? response.content : JSON.stringify(response.content);
    const nextBody = mergeSectionRegenBody(asset.contentBody, selectedText, raw);

    const originalWordCount = countReadableWords(asset.contentBody);
    const validationError = validateSectionRegenResult(
      asset.contentBody,
      nextBody,
      selectedText,
      originalWordCount,
    );
    if (validationError) {
      throw new ValidationError(validationError);
    }

    const bindings: ExcerptBinding[] = excerpts.map((e) => ({
      sourceRef: e.sourceRef,
      fetchLogId: e.fetchLogId,
      businessKey: e.businessKey,
      sourceName: e.sourceName,
      pageUrl: e.pageUrl,
      text: e.fullText,
    }));
    const blockAttributions = buildBlockAttributions(nextBody, bindings);

    const titleMatch = nextBody.match(/^title:\s*(.+)$/m);
    const summaryMatch = nextBody.match(/^excerpt:\s*(.+)$/m);

    await prisma.contentAsset.update({
      where: { id: asset.id },
      data: {
        contentBody: nextBody,
        contentTitle: titleMatch?.[1]?.trim() ?? asset.contentTitle,
        contentSummary: summaryMatch?.[1]?.trim() ?? asset.contentSummary,
        blockAttributions: blockAttributions as unknown as Prisma.InputJsonValue,
      },
    });

    const warnings: string[] = [];
    if (reviewerId) {
      try {
        await runWorkPacketPipeline({
          topicId: asset.topicId,
          contentAssetId: asset.id,
          reviewerId,
        });
      } catch (err) {
        warnings.push(err instanceof Error ? err.message : 'Work packet refresh failed');
      }
    }

    return {
      contentAssetId: asset.id,
      versionNumber: asset.versionNumber,
      warnings,
    };
  }
}

export const contentSectionRegenerateService = new ContentSectionRegenerateService();
