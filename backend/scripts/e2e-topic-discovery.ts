#!/usr/bin/env bun
/**
 * E2E: Topic discovery enqueue → poll → intake → verify topics list.
 * Usage: bun run scripts/e2e-topic-discovery.ts
 */
import { prisma } from '../src/lib/prisma';

const API_BASE = process.env.E2E_API_BASE ?? 'http://localhost:3001/api/v1';
const EMAIL = process.env.E2E_ADMIN_EMAIL ?? 'admin@adminael.com';
const PASSWORD = process.env.E2E_ADMIN_PASSWORD ?? 'Admin123!';
const POLL_MS = 2500;
const TIMEOUT_MS = 5 * 60 * 1000;

type ApiOk<T> = { success: true; data: T };

function sleep(ms: number) {
  return new Promise((r) => setTimeout(r, ms));
}

async function login(): Promise<string> {
  const res = await fetch(`${API_BASE}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: EMAIL, password: PASSWORD }),
  });
  if (!res.ok) {
    throw new Error(`Login failed HTTP ${res.status}: ${await res.text()}`);
  }
  const body = (await res.json()) as ApiOk<{ token: string }>;
  if (!body.data?.token) throw new Error('Login response missing token');
  return body.data.token;
}

async function apiGet<T>(token: string, path: string): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`GET ${path} HTTP ${res.status}: ${text}`);
  return JSON.parse(text).data as T;
}

async function apiPost<T>(token: string, path: string, body: unknown = {}): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(body),
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`POST ${path} HTTP ${res.status}: ${text}`);
  return JSON.parse(text).data as T;
}

type JobStatus = {
  jobId?: string;
  status: string;
  stepLabel?: string;
  result?: {
    suggestions?: Array<{
      title: string;
      summary: string;
      suggestedFormat: 'BLOG' | 'WEBINAR';
      categories: string[];
    }>;
    tiersScanned?: string[];
    sourcesFetched?: number;
  };
  errorMessage?: string;
};

type TopicRow = {
  id: string;
  title: string;
  topicType: string;
  status: string;
  topicCategories: string[];
};

async function pollJob(token: string, jobId: string): Promise<JobStatus> {
  const started = Date.now();
  let lastLabel = '';
  while (Date.now() - started < TIMEOUT_MS) {
    const status = await apiGet<JobStatus>(token, `/bae/jobs/${jobId}`);
    if (status.stepLabel && status.stepLabel !== lastLabel) {
      console.log(`  poll: ${status.status} — ${status.stepLabel}`);
      lastLabel = status.stepLabel;
    }
    if (status.status === 'COMPLETED') return status;
    if (status.status === 'FAILED' || status.status === 'BLOCKED') {
      throw new Error(status.errorMessage ?? `Job ${status.status}`);
    }
    await sleep(POLL_MS);
  }
  throw new Error('Discovery job timed out');
}

async function main() {
  console.log('=== E2E Topic Discovery ===\n');
  console.log(`API: ${API_BASE}`);

  const approvedCount = await prisma.source.count({
    where: { approvalState: 'APPROVED', businessKey: { startsWith: 'ASR-' } },
  });
  console.log(`Approved ASR sources in DB: ${approvedCount}`);
  if (approvedCount === 0) {
    console.error('FAIL: No approved sources — run seed first');
    process.exit(1);
  }

  console.log('\n1) Login…');
  const token = await login();
  console.log('   OK');

  const topicsBefore = await apiGet<TopicRow[]>(token, '/bae/dashboard/topics');
  console.log(`\n2) Topics before: ${topicsBefore.length}`);

  console.log('\n3) POST /bae/topics/discover…');
  const { jobId } = await apiPost<{ jobId: string; status: string }>(token, '/bae/topics/discover');
  console.log(`   jobId=${jobId}`);

  console.log('\n4) Poll job until COMPLETED…');
  const final = await pollJob(token, jobId);
  const suggestions = final.result?.suggestions ?? [];
  console.log(
    `   ${suggestions.length} suggestions, tiers=${(final.result?.tiersScanned ?? []).join(',')}, fetched=${final.result?.sourcesFetched ?? 0}`,
  );

  if (!suggestions.length) {
    console.error('FAIL: No suggestions in job result');
    process.exit(1);
  }

  const pick = suggestions[0]!;
  const intakeTitle = `[E2E-DISCOVERY] ${pick.title}`.slice(0, 200);
  const format = pick.suggestedFormat === 'WEBINAR' ? 'WEBINAR' : 'BLOG';

  console.log(`\n5) POST /bae/topics/intake — "${intakeTitle}" (${format})…`);
  const created = await apiPost<{ id: string; topicTitle: string }>(token, '/bae/topics/intake', {
    topicTitle: intakeTitle,
    topicSummary: pick.summary,
    contentFormat: format,
  });
  console.log(`   topic id=${created.id}`);

  console.log('\n6) Verify topic in dashboard list…');
  const topicsAfter = await apiGet<TopicRow[]>(token, '/bae/dashboard/topics');
  const row = topicsAfter.find((t) => t.id === created.id);
  if (!row) {
    console.error('FAIL: Created topic not found in /bae/dashboard/topics');
    process.exit(1);
  }

  const checks: Array<[string, boolean]> = [
    ['title matches', row.title === intakeTitle],
    ['topicType matches intake format', row.topicType === format],
    ['status is INTAKE', row.status === 'INTAKE'],
    ['has categories', (row.topicCategories?.length ?? 0) > 0],
    ['list grew by 1', topicsAfter.length === topicsBefore.length + 1],
  ];

  let failed = false;
  for (const [label, ok] of checks) {
    console.log(`   ${ok ? '✓' : '✗'} ${label}`);
    if (!ok) failed = true;
  }

  console.log('\n7) Verify job row in DB…');
  const jobRow = await prisma.contentGenerationJob.findUnique({ where: { id: jobId } });
  console.log(`   status=${jobRow?.status} topicId=${jobRow?.topicId ?? 'null'}`);
  if (jobRow?.status !== 'COMPLETED') {
    console.error('FAIL: Job not COMPLETED in DB');
    failed = true;
  }
  if (jobRow?.topicId != null) {
    console.error('FAIL: Discovery job should have null topicId');
    failed = true;
  }

  console.log('\n8) Cleanup E2E topic…');
  await fetch(`${API_BASE}/bae/topics/${created.id}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${token}` },
  });
  console.log('   deleted');

  if (failed) {
    console.error('\n=== E2E FAILED ===');
    process.exit(1);
  }

  console.log('\n=== E2E PASSED ===');
}

main()
  .catch((err) => {
    console.error('\nE2E error:', err instanceof Error ? err.message : err);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
