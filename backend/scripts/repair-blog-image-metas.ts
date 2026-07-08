import { generateAndPersistBodyImages } from '../src/modules/bae/services/blog-body-image.service.ts';
import { generateAndPersistBannerImage } from '../src/modules/bae/services/blog-banner-image.service.ts';
import { syncBlogImageMetasForAsset } from '../src/modules/bae/services/blog-image-meta-sync.service.ts';

const contentAssetId = process.argv[2];
if (!contentAssetId) {
  console.error('Usage: bun scripts/repair-blog-image-metas.ts <contentAssetId>');
  process.exit(1);
}

const sync = await syncBlogImageMetasForAsset(contentAssetId);
console.log('Synced image metas:', sync);

const banner = await generateAndPersistBannerImage({ contentAssetId });
console.log('Banner:', banner);

const body = await generateAndPersistBodyImages({ contentAssetId });
console.log('Body images:', body);
