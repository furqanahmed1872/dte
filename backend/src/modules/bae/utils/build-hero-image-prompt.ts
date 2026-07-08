import { formatCategoryLabels } from './category-labels';
import { loadBaePrompt } from './prompt-registry';
import { appendRealisticImageStyle } from './blog-image-prompt-style';

export type HeroImagePromptContext = {
  contentTitle: string;
  topicSummary?: string | null;
  category?: string | null;
  topicCategories?: string[];
};

function loadHeroImagePromptTemplate(): string {
  const { text } = loadBaePrompt('BLOG_HERO_IMAGE');
  if (text.trim()) return text;
  return [
      'Professional hero image for a CPA accounting blog article titled: "{{contentTitle}}".',
      'Topic: {{topicSummary}}.',
      'Category: {{category}}.',
      'Domains: {{topicCategories}}.',
      'Editorial, trustworthy, modern — directly related to the title, not generic tax imagery.',
      'Photorealistic editorial photography — natural light, believable environment.',
    ].join('\n');
}

function fillTemplate(template: string, ctx: HeroImagePromptContext): string {
  const topicSummary =
    ctx.topicSummary?.trim() ||
    'Accounting and tax guidance for small businesses and individuals.';
  const category =
    ctx.category?.trim() ||
    (ctx.topicCategories?.length ? formatCategoryLabels(ctx.topicCategories) : 'Accounting');
  const topicCategories = ctx.topicCategories?.length
    ? formatCategoryLabels(ctx.topicCategories)
    : category;

  return template
    .replaceAll('{{contentTitle}}', ctx.contentTitle.trim() || 'Untitled article')
    .replaceAll('{{topicSummary}}', topicSummary)
    .replaceAll('{{category}}', category)
    .replaceAll('{{topicCategories}}', topicCategories);
}

/** Assemble a first-try hero prompt anchored on the blog/topic title. */
export function buildHeroImagePrompt(ctx: HeroImagePromptContext): string {
  const title = ctx.contentTitle?.trim() || 'Untitled article';
  const template = loadHeroImagePromptTemplate();
  const body = fillTemplate(template, ctx);

  return appendRealisticImageStyle(
    [
      `Professional hero photograph for a CPA accounting blog article titled: "${title}".`,
      body,
      '4:3 blog card thumbnail composition with a single clear focal subject.',
    ]
      .filter(Boolean)
      .join('\n')
      .trim(),
  );
}
