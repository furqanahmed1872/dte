import {
  appendRealisticImageStyle,
  sanitizeImageAltText,
} from './blog-image-prompt-style';

export function buildBodyImagePrompt(meta: {
  altText: string;
  description?: string | null;
  sectionHeading?: string | null;
  tags: string[];
}): string {
  const section = meta.sectionHeading?.trim() ? `Section topic: ${meta.sectionHeading.trim()}.` : '';
  const description = meta.description?.trim() ? `Scene context: ${meta.description.trim()}.` : '';
  const tags = meta.tags.length ? `Related themes: ${meta.tags.join(', ')}.` : '';
  const subject = sanitizeImageAltText(
    meta.altText.trim(),
    meta.sectionHeading
      ? `Professional scene illustrating ${meta.sectionHeading}`
      : 'Professional editorial photograph for a CPA blog article',
  );

  const core = [
    'Professional editorial photograph for a CPA accounting firm blog article section.',
    section,
    description,
    tags,
    `Visual subject: ${subject}.`,
    '16:9 wide composition with natural depth and a single clear focal point.',
  ]
    .filter(Boolean)
    .join(' ');

  return appendRealisticImageStyle(core);
}
