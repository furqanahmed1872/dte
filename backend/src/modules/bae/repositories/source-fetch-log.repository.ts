import { prisma } from '../../../lib/prisma';
import type { SourceFetchLogDto } from '../models/source-intelligence.types';

function toDto(row: {
  id: string;
  topicId: string;
  businessKey: string;
  fetchUrl: string;
  contentType: string;
  excerptText: string | null;
  fetchStatus: string;
  fetchedAt: Date;
  httpStatus: number | null;
}): SourceFetchLogDto {
  return {
    id: row.id,
    topicId: row.topicId,
    businessKey: row.businessKey,
    fetchUrl: row.fetchUrl,
    contentType: row.contentType,
    excerptText: row.excerptText,
    fetchStatus: row.fetchStatus,
    fetchedAt: row.fetchedAt.toISOString(),
    httpStatus: row.httpStatus,
  };
}

export class SourceFetchLogRepository {
  async findByTopic(topicId: string): Promise<SourceFetchLogDto[]> {
    const rows = await prisma.sourceFetchLog.findMany({
      where: { topicId },
      orderBy: { fetchedAt: 'desc' },
    });
    return rows.map(toDto);
  }

  async findById(id: string) {
    return prisma.sourceFetchLog.findUnique({ where: { id } });
  }

  async countAll(): Promise<number> {
    return prisma.sourceFetchLog.count();
  }

  async listRecent(limit = 50): Promise<SourceFetchLogDto[]> {
    const rows = await prisma.sourceFetchLog.findMany({
      orderBy: { fetchedAt: 'desc' },
      take: limit,
      select: {
        id: true,
        topicId: true,
        businessKey: true,
        fetchUrl: true,
        contentType: true,
        excerptText: true,
        fetchStatus: true,
        fetchedAt: true,
        httpStatus: true,
      },
    });
    return rows.map(toDto);
  }
}

export const sourceFetchLogRepository = new SourceFetchLogRepository();
