import type { HeroImagePromptContext } from './build-hero-image-prompt';
import { loadBaePrompt } from './prompt-registry';
import { appendRealisticImageStyle } from './blog-image-prompt-style';

export function buildBannerImagePrompt(ctx: HeroImagePromptContext): string {
  const { text } = loadBaePrompt('BLOG_BANNER_IMAGE');
  const template = text.trim();
  const topicSummary =
    ctx.topicSummary?.trim() ||
    'Accounting and tax guidance for small businesses and individuals.';
  const category = ctx.category?.trim() || 'Tax Planning & Strategy';
  const topicCategories = (ctx.topicCategories ?? []).join(', ') || category;

  const filled = template
    .replaceAll('{{contentTitle}}', ctx.contentTitle.trim() || 'Untitled article')
    .replaceAll('{{topicSummary}}', topicSummary)
    .replaceAll('{{category}}', category)
    .replaceAll('{{topicCategories}}', topicCategories);

  return appendRealisticImageStyle(
    `${filled} 21:9 cinematic wide blog header composition with atmospheric depth.`,
  );
}
