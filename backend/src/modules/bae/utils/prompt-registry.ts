import { readFileSync } from 'node:fs';
import { join } from 'node:path';

export const BAE_PROMPT_VERSIONS = {
  BLOG_DRAFT: 'blog-draft@v1',
  WEBINAR_DRAFT: 'webinar-draft@v1',
  WEBINAR_DELIVERY: 'webinar-delivery@v1',
  WEBINAR_DELIVERY_SLIDES: 'webinar-delivery-slides@v1',
  WEBINAR_DELIVERY_SCRIPT: 'webinar-delivery-script-segment@v1',
  BLOG_HERO_IMAGE: 'blog-hero-image@v1',
  BLOG_BANNER_IMAGE: 'blog-banner-image@v1',
  VOICE_TONE_CHECK: 'voice-tone-check@v1',
} as const;

export type BaePromptId = keyof typeof BAE_PROMPT_VERSIONS;

const PROMPT_FILES: Record<BaePromptId, string> = {
  BLOG_DRAFT: 'blog-draft.md',
  WEBINAR_DRAFT: 'webinar-draft.md',
  WEBINAR_DELIVERY: 'webinar-delivery.md',
  WEBINAR_DELIVERY_SLIDES: 'webinar-delivery-slides.md',
  WEBINAR_DELIVERY_SCRIPT: 'webinar-delivery-script-segment.md',
  BLOG_HERO_IMAGE: 'blog-hero-image.md',
  BLOG_BANNER_IMAGE: 'blog-banner-image.md',
  VOICE_TONE_CHECK: 'voice-tone-check.md',
};

const cache = new Map<string, string>();

function promptsDir(): string {
  return join(process.cwd(), 'src/modules/bae/prompts');
}

export function loadBaePrompt(id: BaePromptId): { text: string; version: string } {
  const version = BAE_PROMPT_VERSIONS[id];
  const cacheKey = version;
  if (!cache.has(cacheKey)) {
    try {
      cache.set(cacheKey, readFileSync(join(promptsDir(), PROMPT_FILES[id]), 'utf8'));
    } catch {
      cache.set(cacheKey, '');
    }
  }
  return { text: cache.get(cacheKey) ?? '', version };
}

export function getBaePromptVersionMap(ids: BaePromptId[]): Record<string, string> {
  return Object.fromEntries(ids.map((id) => [id, BAE_PROMPT_VERSIONS[id]]));
}

/** Test helper — clear in-memory cache between tests. */
export function clearBaePromptCache(): void {
  cache.clear();
}
