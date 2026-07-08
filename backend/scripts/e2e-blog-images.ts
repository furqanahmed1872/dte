/**
 * End-to-end: regenerate draft → persist image metas → hero + body S3 → API payload.
 * Usage: bun run scripts/e2e-blog-images.ts
 */
import { prisma } from '../src/lib/prisma';
import { ContentGenerationJobType } from '../src/modules/bae/models/enums';
import { contentGenerationJobRepository } from '../src/modules/bae/repositories/content-generation-job.repository';
import { processBlogGenerateJob } from '../src/modules/bae/jobs/blog-generate.processor';
import { ContentGenerationRepository } from '../src/modules/bae/repositories/content-generation.repository';
import { buildPublishedBlogPayload } from '../src/modules/pap/services/blog-post.builder';
import { isPersistedBlogImageUrl } from '../src/modules/bae/utils/image-url';
import { pruneStaleImageMetasForAsset } from '../src/modules/bae/services/blog-image-meta-sync.service';

const TOPIC_ID = '7c05d60c-8460-4c05-b377-ad3f2bf56ca0';
const ASSET_ID = '9d67b04f-5e46-43f4-ae9a-8a4cbf47ffef';

async function main(): Promise<void> {
  const user = await prisma.user.findFirst({ where: { activeFlag: true }, select: { id: true } });
  if (!user) throw new Error('No active user for reviewer');

  const pruned = await pruneStaleImageMetasForAsset(ASSET_ID);
  if (pruned > 0) {
    console.log('Pruned stale image meta rows before E2E:', pruned);
  }

  const before = await prisma.contentAsset.findUnique({
    where: { id: ASSET_ID },
    select: { versionNumber: true, heroImageUrl: true, imageMetas: true },
  });
  console.log('\n=== BEFORE ===');
  console.log('version:', before?.versionNumber);
  console.log('hero:', before?.heroImageUrl);
  console.log('imageMetas:', before?.imageMetas.length);

  const active = await contentGenerationJobRepository.findActiveByTopicAndType(
    TOPIC_ID,
    ContentGenerationJobType.BLOG_GENERATE,
  );
  if (active) {
    console.log('Cancelling stale active job', active.id);
    await prisma.contentGenerationJob.update({
      where: { id: active.id },
      data: { status: 'FAILED', errorMessage: 'E2E test pre-empt' },
    });
  }

  const job = await contentGenerationJobRepository.create({
    jobType: ContentGenerationJobType.BLOG_GENERATE,
    topicId: TOPIC_ID,
    requestedById: user.id,
    contentAssetId: ASSET_ID,
    payload: {
      contentType: 'BLOG',
      regenerate: true,
      refetchSources: false,
      contentAssetId: ASSET_ID,
    },
  });

  console.log('\n=== RUNNING JOB', job.id, '===');
  const started = Date.now();
  await processBlogGenerateJob(job);
  console.log('Job finished in', Math.round((Date.now() - started) / 1000), 's');

  const finished = await contentGenerationJobRepository.findById(job.id);
  console.log('Job status:', finished?.status);
  if (finished?.errorMessage) console.log('Error:', finished.errorMessage);
  if (finished?.warnings?.length) console.log('Warnings:', finished.warnings);

  const asset = await prisma.contentAsset.findUnique({
    where: { id: ASSET_ID },
    select: {
      id: true,
      versionNumber: true,
      heroImageUrl: true,
      contentBody: true,
    },
  });

  const currentVersion = asset?.versionNumber ?? 0;
  const currentMetas = await prisma.contentAssetImageMeta.findMany({
    where: { contentAssetId: ASSET_ID, versionNumber: currentVersion },
    orderBy: { sortOrder: 'asc' },
  });
  const totalMetaRows = await prisma.contentAssetImageMeta.count({
    where: { contentAssetId: ASSET_ID },
  });

  console.log('\n=== AFTER DB ===');
  console.log('version:', currentVersion);
  console.log('heroImageUrl:', asset?.heroImageUrl);
  console.log('image meta rows (current version):', currentMetas.length);
  console.log('image meta rows (all versions):', totalMetaRows);
  console.log(
    'body has metadata block:',
    asset?.contentBody?.includes('BAE_IMAGE_METADATA') ?? false,
  );
  for (const row of currentMetas) {
    const ok = isPersistedBlogImageUrl(row.imageUrl);
    console.log(
      ` meta[${row.sortOrder}] ${row.placementKey ?? '—'} | S3=${ok} | ${row.imageUrl}`,
    );
  }

  const repo = new ContentGenerationRepository();
  const detail = await repo.getById(ASSET_ID);
  console.log('\n=== CONTENT API (preview) ===');
  console.log('images count:', detail?.images.length);
  for (const img of detail?.images ?? []) {
    console.log(
      ` - ${img.placementKey ?? img.sectionHeading} | S3=${isPersistedBlogImageUrl(img.imageUrl)}`,
    );
  }

  const ingest = await prisma.pendingPublishContent.findFirst({
    where: { contentAssetId: ASSET_ID },
    orderBy: { ingestedAt: 'desc' },
  });
  if (ingest) {
    const payload = buildPublishedBlogPayload(
      {
        id: ingest.id,
        platformPackId: ingest.platformPackId,
        contentAssetId: ingest.contentAssetId,
        title: ingest.title,
        status: 'PENDING',
        seoCluster: null,
        ingestedAt: ingest.ingestedAt.toISOString(),
        publishedAt: null,
        platformUrl: null,
        sourceLabel: 'BAE',
        body: ingest.body,
        ctaText: ingest.ctaText,
        destinationUrl: ingest.destinationUrl,
        trackingCode: ingest.trackingCode,
        approvalId: ingest.approvalId,
      },
      new Date(),
      {
        heroImageUrl: asset?.heroImageUrl,
        images: detail?.images.map((img) => ({
          imageUrl: img.imageUrl,
          altText: img.altText,
          description: img.description,
          tags: img.tags,
          placementKey: img.placementKey,
          sectionHeading: img.sectionHeading,
          sortOrder: img.sortOrder,
        })),
        markdown: asset?.contentBody ?? ingest.body,
      },
    );
    console.log('\n=== PUBLISH PAYLOAD ===');
    console.log('post.image:', payload.image);
    const withSectionImage = payload.sections.filter((s) => s.image);
    console.log('sections with image:', withSectionImage.length);
    for (const s of withSectionImage) {
      console.log(` - ${s.heading}: ${s.image?.url}`);
    }
  } else {
    console.log('\n(PAP ingest not found — publish payload skipped)');
  }

  const bodyS3 = currentMetas.filter(
    (r) => r.placementKey?.toLowerCase() !== 'hero' && isPersistedBlogImageUrl(r.imageUrl),
  );
  const heroOk = isPersistedBlogImageUrl(asset?.heroImageUrl);
  const noStaleMetaRows = totalMetaRows === currentMetas.length;
  const noPlatformPackFkWarning = !(finished?.warnings ?? []).some((w) =>
    w.includes('publication_records_platform_pack_id_fkey'),
  );
  const passed =
    finished?.status === 'COMPLETED' &&
    heroOk &&
    bodyS3.length >= 1 &&
    noStaleMetaRows &&
    noPlatformPackFkWarning &&
    !(asset?.contentBody?.includes('BAE_IMAGE_METADATA') ?? false);

  console.log('\n=== E2E RESULT:', passed ? 'PASS' : 'FAIL', '===');
  process.exit(passed ? 0 : 1);
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
