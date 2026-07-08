/** Shared visual direction for BAE blog image generation (hero, banner, body). */

export const REALISTIC_IMAGE_POSITIVE_STYLE = [
  'Photorealistic editorial photography or subtle documentary still life.',
  'Natural lighting, shallow depth of field, authentic materials and environments.',
  'Trustworthy CPA-firm aesthetic — calm, professional, believable real-world scene.',
  'Topic-specific props and setting — not generic stock clichés.',
].join(' ');

export const REALISTIC_IMAGE_NEGATIVE_STYLE = [
  'STRICTLY AVOID:',
  'infographics, charts, diagrams, flowcharts, tables, dashboards, UI mockups,',
  'cartoon, clipart, 3D render, glossy AI illustration, surreal composition,',
  'readable text, words, letters, numbers, labels, captions, watermarks, logos,',
  'busy collage, floating icons, fake statistics, misleading government seals.',
].join(' ');

export function appendRealisticImageStyle(prompt: string): string {
  return [prompt.trim(), REALISTIC_IMAGE_POSITIVE_STYLE, REALISTIC_IMAGE_NEGATIVE_STYLE]
    .filter(Boolean)
    .join(' ')
    .trim();
}

/** Alt text must describe a photographic scene — never steer the model toward charts. */
export function sanitizeImageAltText(alt: string, fallback: string): string {
  const trimmed = alt.trim();
  if (!trimmed) return fallback;

  const chartLike =
    /\b(chart|graph|infographic|diagram|flowchart|dashboard|table|checklist with text)\b/i;
  if (chartLike.test(trimmed)) {
    return fallback;
  }

  return trimmed;
}
