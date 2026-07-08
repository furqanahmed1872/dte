import { afterEach, describe, expect, test } from 'bun:test';
import {
  BAE_PROMPT_VERSIONS,
  clearBaePromptCache,
  getBaePromptVersionMap,
  loadBaePrompt,
} from '../prompt-registry';

afterEach(() => {
  clearBaePromptCache();
});

describe('prompt-registry', () => {
  test('loads blog draft prompt with stable version id', () => {
    const { text, version } = loadBaePrompt('BLOG_DRAFT');
    expect(version).toBe(BAE_PROMPT_VERSIONS.BLOG_DRAFT);
    expect(text).toContain('BAE blog working draft');
  });

  test('caches prompt text on second load', () => {
    const first = loadBaePrompt('BLOG_DRAFT');
    const second = loadBaePrompt('BLOG_DRAFT');
    expect(first.text).toBe(second.text);
    expect(first.text.length).toBeGreaterThan(100);
  });

  test('getBaePromptVersionMap returns requested versions', () => {
    const map = getBaePromptVersionMap(['BLOG_DRAFT', 'VOICE_TONE_CHECK']);
    expect(map.BLOG_DRAFT).toBe('blog-draft@v1');
    expect(map.VOICE_TONE_CHECK).toBe('voice-tone-check@v1');
  });
});
