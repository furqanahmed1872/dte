import { prisma } from '../../../lib/prisma';

/** Deactivate prior evidence packets when a new fetch run succeeds. */
export async function archiveEvidencePacketsForTopic(topicId: string): Promise<void> {
  await prisma.evidencePacket.updateMany({
    where: { topicId, isActive: true },
    data: { isActive: false },
  });
}

export async function getActiveEvidencePacket(topicId: string) {
  return prisma.evidencePacket.findFirst({
    where: { topicId, isActive: true },
    orderBy: { createdAt: 'desc' },
    include: {
      citationRecords: true,
      authoritySourceLinks: { include: { authoritySource: { include: { source: true } } } },
    },
  });
}

/** True when the topic has an active evidence packet (skip re-extraction when refetchSources is false). */
export async function topicHasActiveEvidence(topicId: string): Promise<boolean> {
  const packet = await prisma.evidencePacket.findFirst({
    where: { topicId, isActive: true },
    select: { id: true },
  });
  return packet != null;
}
