const GOVERNANCE_TAIL_RE = /\n---\s*\n+##\s*Sources[\s\S]*$/i;

/** Adult blog reading speed (words/min) — drives readTime labels from actual word count. */
export const BLOG_WORDS_PER_MINUTE = 200;

/** Default STANDARD-tier targets — actual min/max come from topic + evidence profile. */
export const BLOG_DRAFT_TARGET_MIN_WORDS = 450;
export const BLOG_DRAFT_TARGET_MAX_WORDS = 1400;

export function estimateReadMinutes(wordCount: number): number {
  return Math.max(1, Math.ceil(wordCount / BLOG_WORDS_PER_MINUTE));
}

/** Strip markdown chrome before counting reader-facing words. */
export function stripDraftBodyForWordCount(body: string): string {
  return body
    .replace(GOVERNANCE_TAIL_RE, '')
    .replace(/^>\s*\*\*Source:\*\*.*$/gim, '')
    .replace(/<!--\s*bae:S\d+\s*-->/gi, '')
    .replace(/^#{1,6}\s+/gm, '')
    .replace(/^>\s*\*\*INTRO\*\*\s*[—–-]?\s*/gim, '')
    .replace(/^>\s*/gm, '')
    .replace(/[*_`|[\]()]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function countReadableWords(body: string): number {
  const cleaned = stripDraftBodyForWordCount(body);
  if (!cleaned) return 0;
  return cleaned.split(/\s+/).filter((w) => /[a-zA-Z0-9]/.test(w)).length;
}

export function formatReadTime(wordCount: number): string {
  return `${estimateReadMinutes(wordCount)} min read`;
}

export function computeReadTimeFromBody(body: string): string {
  return formatReadTime(countReadableWords(body));
}

export function formatDraftDate(date = new Date()): string {
  return date.toLocaleDateString('en-US', {
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  });
}

export function setFrontmatterValue(frontmatter: string, key: string, value: string): string {
  const lines = frontmatter.split('\n');
  const keyLower = key.toLowerCase();
  const idx = lines.findIndex((l) => l.trim().toLowerCase().startsWith(`${keyLower}:`));
  const line = `${key}: ${value}`;
  if (idx >= 0) {
    lines[idx] = line;
  } else {
    lines.push(line);
  }
  return lines.join('\n');
}

export function parseContentBodyFrontmatter(
  contentBody: string,
): { frontmatter: string; body: string } | null {
  const match = contentBody.match(/^---\r?\n([\s\S]*?)\r?\n---\s*\r?\n([\s\S]*)$/);
  if (!match?.[1] || match[2] === undefined) return null;
  return { frontmatter: match[1], body: match[2] };
}

export function readFrontmatterScalar(frontmatter: string, key: string): string {
  const line = frontmatter
    .split('\n')
    .find((l) => l.trim().toLowerCase().startsWith(`${key.toLowerCase()}:`));
  if (!line) return '';
  return line.slice(line.indexOf(':') + 1).trim();
}

export function patchContentBodyImage(contentBody: string, imageUrl: string): string {
  const parsed = parseContentBodyFrontmatter(contentBody);
  if (!parsed) return contentBody;
  const updatedFrontmatter = setFrontmatterValue(parsed.frontmatter, 'image', imageUrl);
  return `---\n${updatedFrontmatter}\n---\n${parsed.body}`;
}
