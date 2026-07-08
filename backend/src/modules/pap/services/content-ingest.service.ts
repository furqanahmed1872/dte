import { prisma } from '../../../lib/prisma';
import { ConflictError } from '../../../errors/app-error';
import type { ContentIngestInput, ContentIngestResult } from '../models/content-ingest.schema';

export class PapContentIngestService {
  async ingest(input: ContentIngestInput): Promise<ContentIngestResult> {
    const existing = await prisma.pendingPublishContent.findUnique({
      where: { platformPackId: input.platformPackId },
    });
    if (existing) {
      throw new ConflictError(
        `Platform pack ${input.platformPackId} already ingested as ${existing.id}`,
      );
    }

    const row = await prisma.pendingPublishContent.create({
      data: {
        platformPackId: input.platformPackId,
        contentAssetId: input.contentAssetId,
        platformName: input.platformName,
        title: input.title,
        body: input.body,
        ctaText: input.ctaText,
        destinationUrl: input.destinationUrl,
        trackingCode: input.trackingCode,
        approvalId: input.approvalId,
        evidencePacketId: input.evidencePacketId,
        ingestStatus: 'PENDING',
      },
    });

    return {
      id: row.id,
      ingestStatus: row.ingestStatus,
      ingestedAt: row.ingestedAt.toISOString(),
    };
  }
}

export const papContentIngestService = new PapContentIngestService();
