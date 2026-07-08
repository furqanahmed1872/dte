import { describe, expect, test } from 'bun:test';
import {
  appendRealisticImageStyle,
  sanitizeImageAltText,
} from '../blog-image-prompt-style';
import { buildBodyImagePrompt } from '../build-body-image-prompt';

describe('blog-image-prompt-style', () => {
  test('sanitizeImageAltText replaces chart-like alt text', () => {
    expect(sanitizeImageAltText('Infographic of tax credits', 'fallback scene')).toBe('fallback scene');
    expect(sanitizeImageAltText('Desk with organized tax folders', 'fallback')).toBe(
      'Desk with organized tax folders',
    );
  });

  test('appendRealisticImageStyle adds photorealistic and negative cues', () => {
    const prompt = appendRealisticImageStyle('Base prompt.');
    expect(prompt).toMatch(/Photorealistic/i);
    expect(prompt).toMatch(/infographic/i);
    expect(prompt).toMatch(/readable text/i);
  });
});

describe('buildBodyImagePrompt', () => {
  test('builds photographic prompt without chart steering', () => {
    const prompt = buildBodyImagePrompt({
      altText: 'Chart showing EITC eligibility criteria',
      sectionHeading: 'Eligibility for the EITC',
      description: 'Supports eligibility section.',
      tags: ['tax-credits'],
    });

    expect(prompt).toMatch(/Photorealistic/i);
    expect(prompt).not.toMatch(/Chart showing/i);
    expect(prompt).toMatch(/Eligibility for the EITC/i);
  });
});
