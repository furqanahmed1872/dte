import { prisma } from '../../../../lib/prisma';
import { sourceSelectionService } from '../../services/source-selection.service';
import { categoriesFromTopicRecord } from '../../services/topic-classification.service';
import type { SourceIntelligenceGraphState } from '../graph-state';

export async function selectSourcesNode(
  state: SourceIntelligenceGraphState,
): Promise<Partial<SourceIntelligenceGraphState>> {
  if (state.status === 'BLOCKED') return {};

  const topic = await prisma.topic.findUnique({ where: { id: state.topicId } });
  if (!topic) {
    return { status: 'BLOCKED', blockedReason: 'Topic not found' };
  }

  const selection = await sourceSelectionService.selectForTopic({
    topicTitle: topic.topicTitle,
    topicSummary: topic.topicSummary,
    topicCategories: categoriesFromTopicRecord(
      topic.topicCategories,
      topic.topicTitle,
      topic.topicSummary,
    ),
  });

  if (!selection.sourceIds.length) {
    return { status: 'BLOCKED', blockedReason: 'Agent could not select registry sources for this topic' };
  }

  await prisma.$transaction(async (tx) => {
    await tx.topicSource.deleteMany({ where: { topicId: state.topicId } });
    for (const sourceId of selection.sourceIds) {
      await tx.topicSource.create({ data: { topicId: state.topicId, sourceId } });
    }
    await tx.topic.update({
      where: { id: state.topicId },
      data: {
        topicType: selection.topicType,
        topicCategories: selection.topicCategories,
        sourceReferenceId: selection.sourceIds[0],
      },
    });
  });

  const sources = await prisma.source.findMany({
    where: { id: { in: selection.sourceIds } },
  });

  return {
    sourceIds: sources.map((s) => s.id),
    selectedBusinessKeys: selection.businessKeys,
    tierBreakdown: selection.tierBreakdown,
    sources: sources.map((s) => ({
      businessKey: s.businessKey,
      sourceTier: s.sourceTier,
      approvalState: s.approvalState,
      freshnessStatus: s.freshnessStatus,
      primaryUrl: s.primaryUrl,
      sourceUrl: s.sourceUrl,
    })),
  };
}
