#!/usr/bin/env bun
/**
 * BAE content pipeline health check — RabbitMQ consumers, job rows, latest assets.
 * Usage: bun run scripts/bae-e2e-audit.ts
 */
import { prisma } from '../src/lib/prisma';

const RABBITMQ_MGMT = process.env.RABBITMQ_MGMT_URL ?? 'http://localhost:15672';
const RABBITMQ_USER = process.env.RABBITMQ_USER ?? 'guest';
const RABBITMQ_PASS = process.env.RABBITMQ_PASS ?? 'guest';

async function rabbitQueues() {
  const auth = Buffer.from(`${RABBITMQ_USER}:${RABBITMQ_PASS}`).toString('base64');
  const res = await fetch(`${RABBITMQ_MGMT}/api/queues`, {
    headers: { Authorization: `Basic ${auth}` },
  });
  if (!res.ok) throw new Error(`RabbitMQ mgmt HTTP ${res.status}`);
  return (await res.json()) as Array<{
    name: string;
    messages_ready: number;
    consumers: number;
  }>;
}

async function main() {
  console.log('=== BAE E2E Audit ===\n');

  try {
    const queues = await rabbitQueues();
    const bae = queues.find((q) => q.name === 'bae.blog.generate');
    const discover = queues.find((q) => q.name === 'bae.topic.discover');
    console.log('RabbitMQ bae.blog.generate:', bae ?? 'queue not found');
    console.log('RabbitMQ bae.topic.discover:', discover ?? 'queue not found');
    if (discover && discover.consumers === 0) {
      console.log('  ⚠ NO CONSUMERS on bae.topic.discover — restart worker after adding job types');
    }
    if (bae && bae.consumers === 0) {
      console.log('  ⚠ NO CONSUMERS — run: bun run worker (local) or admin-bae-worker-prod (Docker)');
    }
    if (bae && bae.messages_ready > 0) {
      console.log(`  ⚠ ${bae.messages_ready} message(s) waiting in queue`);
    }
  } catch (e) {
    console.log('RabbitMQ:', e instanceof Error ? e.message : e);
  }

  const jobCounts = await prisma.contentGenerationJob.groupBy({
    by: ['status'],
    _count: true,
  });
  console.log('\nJob status counts:', Object.fromEntries(jobCounts.map((r) => [r.status, r._count])));

  const recent = await prisma.contentGenerationJob.findMany({
    orderBy: { createdAt: 'desc' },
    take: 5,
    select: {
      id: true,
      status: true,
      currentStep: true,
      errorMessage: true,
      createdAt: true,
      payload: true,
    },
  });
  console.log('\nRecent jobs:');
  for (const j of recent) {
    const p = j.payload as { regenerate?: boolean; contentAssetId?: string };
    console.log(
      `  ${j.id.slice(0, 8)}… ${j.status} step=${j.currentStep} regen=${!!p.regenerate} asset=${p.contentAssetId?.slice(0, 8) ?? '-'} err=${j.errorMessage ?? '-'}`,
    );
  }

  const assets = await prisma.contentAsset.findMany({
    where: { contentType: 'BLOG', archivedFlag: false },
    orderBy: { updatedAt: 'desc' },
    take: 5,
    select: {
      id: true,
      contentTitle: true,
      versionNumber: true,
      workflowStateId: true,
      updatedAt: true,
      _count: { select: { contentVersions: true } },
    },
  });
  console.log('\nRecent blog assets:');
  for (const a of assets) {
    console.log(
      `  ${a.contentTitle} v${a.versionNumber} versions=${a._count.contentVersions} updated=${a.updatedAt.toISOString()}`,
    );
  }

  await prisma.$disconnect();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
