import { afterAll, beforeAll, describe, expect, test } from 'bun:test';
import { PrismaClient } from '@prisma/client';
import { sourceIntelligenceRepository } from '../repositories/source-intelligence.repository';
import { sourceFetchLogRepository } from '../repositories/source-fetch-log.repository';
import { RegistryApprovalState, SourceTier } from '../models/enums';

const prisma = new PrismaClient();
const runIntegration = process.env.BAE_INTEGRATION_TESTS === 'true';

describe.skipIf(!runIntegration)('Source Intelligence integration', () => {
  let testUserId: string;
  let testSourceId: string;
  let testTopicId: string;

  beforeAll(async () => {
    const user = await prisma.user.findFirst({ where: { activeFlag: true } });
    if (!user) throw new Error('Seed required — run prisma:seed');
    testUserId = user.id;

    const source = await prisma.source.upsert({
      where: { businessKey: 'ASR-T9-999' },
      update: { approvalState: RegistryApprovalState.PROPOSED },
      create: {
        businessKey: 'ASR-T9-999',
        sourceName: 'Integration Test Source',
        sourceType: 'OTHER',
        sourceUrl: 'https://example.com',
        primaryUrl: 'https://example.com',
        sourceReliabilityLevel: 'HIGH',
        sourceTier: SourceTier.T3,
        approvalState: RegistryApprovalState.PROPOSED,
        freshnessStatus: 'CURRENT',
      },
    });
    testSourceId = source.id;

    const topic = await prisma.topic.create({
      data: {
        topicTitle: 'Integration Test Topic',
        topicType: 'FINANCIAL_NEWS',
        status: 'INTAKE',
        createdById: testUserId,
      },
    });
    testTopicId = topic.id;
  });

  afterAll(async () => {
    if (testTopicId) {
      await prisma.citationRecord.deleteMany({ where: { evidencePacket: { topicId: testTopicId } } });
      await prisma.evidencePacket.deleteMany({ where: { topicId: testTopicId } });
      await prisma.sourceFetchLog.deleteMany({ where: { topicId: testTopicId } });
      await prisma.topicSource.deleteMany({ where: { topicId: testTopicId } });
      await prisma.topic.deleteMany({ where: { id: testTopicId } });
    }
    await prisma.sourceApprovalAudit.deleteMany({ where: { sourceId: testSourceId } });
    await prisma.source.deleteMany({ where: { businessKey: 'ASR-T9-999' } });
    await prisma.$disconnect();
  });

  test('AC-01 intake creates PROPOSED source with tier', async () => {
    const row = await sourceIntelligenceRepository.createIntakeSource({
      businessKey: 'ASR-T3-999',
      sourceName: 'AC01 Test',
      sourceType: 'OTHER',
      sourceUrl: 'https://example.org',
      primaryUrl: 'https://example.org',
      sourceReliabilityLevel: 'HIGH',
      sourceTier: SourceTier.T3,
      approvalState: RegistryApprovalState.PROPOSED,
      freshnessStatus: 'REVIEW_REQUIRED',
    });
    expect(row.approvalState).toBe(RegistryApprovalState.PROPOSED);
    expect(row.sourceTier).toBe(SourceTier.T3);
    await prisma.source.delete({ where: { id: row.id } });
  });

  test('AC-02 approval writes audit row', async () => {
    await sourceIntelligenceRepository.updateSourceApproval(
      testSourceId,
      RegistryApprovalState.APPROVED,
      testUserId,
      'AC-02 test',
    );
    const audit = await prisma.sourceApprovalAudit.findFirst({
      where: { sourceId: testSourceId, toState: RegistryApprovalState.APPROVED },
    });
    expect(audit).not.toBeNull();
  });

  test('AC-03 topic from source links ASR', async () => {
    const topic = await sourceIntelligenceRepository.createTopicFromSource({
      topicTitle: 'From Source Topic',
      topicType: 'FINANCIAL_NEWS',
      sourceId: testSourceId,
      sourceUrl: 'https://example.com',
      createdById: testUserId,
    });
    const link = await prisma.topicSource.findUnique({
      where: { topicId_sourceId: { topicId: topic.id, sourceId: testSourceId } },
    });
    expect(link).not.toBeNull();
    await prisma.topicSource.delete({ where: { topicId_sourceId: { topicId: topic.id, sourceId: testSourceId } } });
    await prisma.topic.delete({ where: { id: topic.id } });
  });

  test('AC-13 panels include 10 registry panels', async () => {
    const panels = await sourceIntelligenceRepository.getPanels();
    expect(panels.length).toBe(10);
    expect(panels.some((p) => p.id === 'ges-reliance-warnings')).toBe(true);
    expect(panels.some((p) => p.id === 'source-tier-distribution')).toBe(true);
  });

  test('AC-15 fetch logs reconstructable for seeded topic', async () => {
    const seededTopic = await prisma.topic.findFirst({ where: { topicTitle: { contains: 'Mid-Year Tax' } } });
    if (!seededTopic) return;
    const logs = await sourceFetchLogRepository.findByTopic(seededTopic.id);
    expect(logs.length).toBeGreaterThan(0);
    expect(logs[0]?.fetchUrl).toBeTruthy();
    expect(logs[0]?.fetchedAt).toBeTruthy();
  });

  test('registry has ASR sources after seed', async () => {
    const count = await prisma.source.count({ where: { businessKey: { startsWith: 'ASR-' } } });
    expect(count).toBeGreaterThanOrEqual(85);
  });
});
