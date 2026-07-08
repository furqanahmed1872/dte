import { prisma } from '../../../../lib/prisma';
import type { SourceIntelligenceGraphState } from '../graph-state';

export async function loadTopicNode(
  state: SourceIntelligenceGraphState,
): Promise<Partial<SourceIntelligenceGraphState>> {
  const topic = await prisma.topic.findUnique({ where: { id: state.topicId } });
  if (!topic) {
    return {
      status: 'BLOCKED',
      blockedReason: 'Topic not found',
      sources: [],
      sourceIds: [],
    };
  }

  const links = await prisma.topicSource.findMany({
    where: { topicId: state.topicId },
    include: { source: true },
  });

  const rawSources = links.length
    ? links.map((l: { source: NonNullable<Awaited<ReturnType<typeof prisma.source.findUnique>>> }) => l.source)
    : topic.sourceReferenceId
      ? [await prisma.source.findUnique({ where: { id: topic.sourceReferenceId } })].filter(
          (s): s is NonNullable<typeof s> => s !== null,
        )
      : [];

  if (!rawSources.length) {
    return {
      topicTitle: topic.topicTitle,
      topicSummary: topic.topicSummary,
      sources: [],
      sourceIds: [],
    };
  }

  return {
    topicTitle: topic.topicTitle,
    topicSummary: topic.topicSummary,
    sources: rawSources.map((s) => ({
      businessKey: s.businessKey,
      sourceTier: s.sourceTier,
      approvalState: s.approvalState,
      freshnessStatus: s.freshnessStatus,
      primaryUrl: s.primaryUrl,
      sourceUrl: s.sourceUrl,
    })),
    sourceIds: rawSources.map((s) => s.id),
  };
}
