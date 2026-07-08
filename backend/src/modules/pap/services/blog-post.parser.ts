import { computeReadTimeFromBody, formatDraftDate } from '../../bae/utils/draft-meta';
import type { BlogPostSection, PublishContentEnvelope, PublishImageMeta, WebsiteBlogPost } from '../models/blog-post.types';

const DEFAULT_AUTHOR = 'Derek Grills, PhD, CPA, CGFM';
const DEFAULT_AUTHOR_THUMB = '/speakers/podcast-1.jpg';
const DEFAULT_AUTHOR_IMAGE = '/speakers/podcast-1.jpg';
const DEFAULT_AUTHOR_BIO =
  'Derek Grills leads Peach State CPA, helping Georgia businesses with tax planning, compliance, and advisory services.';
const DEFAULT_IMAGE = '/assets/images/blogs/blog-placeholder.jpg';
const DEFAULT_CATEGORY = 'Tax Planning & Strategy';

const GOVERNANCE_TAIL_RE =
  /\n(?:---\s*\n+)?##\s*(?:Sources|Evidence Register(?:\s*\([^)]*\))?)[\s\S]*$/i;
const CTA_SECTION_RE = /\n##\s+Call to action[\s\S]*$/i;
const IMAGE_METADATA_BLOCK_RE =
  /<!--\s*BAE_IMAGE_METADATA_START\s*-->\s*```json\s*[\s\S]*?\s*```\s*<!--\s*BAE_IMAGE_METADATA_END\s*-->/i;

export function slugifyTitle(title: string): string {
  return title
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
}

export function mapSeoClusterToCategory(seoCluster: string | null | undefined): string {
  const c = (seoCluster ?? '').toLowerCase();
  if (c.includes('cfo') || c.includes('report')) return 'Monthly CFO Reporting';
  if (c.includes('real-estate') || c.includes('rental')) return 'Real Estate & Rental Analysis';
  if (c.includes('cleanup') || c.includes('reconstruction')) return 'Financial Reconstruction & Cleanup';
  if (c.includes('tax')) return 'Tax Planning & Strategy';
  return DEFAULT_CATEGORY;
}

function parseFrontmatter(md: string): { frontmatter: string; body: string } | null {
  const match = md.match(/^---\r?\n([\s\S]*?)\r?\n---\s*\r?\n([\s\S]*)$/);
  if (!match?.[1] || match[2] === undefined) return null;
  return { frontmatter: match[1], body: match[2] };
}

function getFrontmatterScalar(frontmatter: string, key: string): string | undefined {
  const line = frontmatter
    .split('\n')
    .find((l) => l.trim().toLowerCase().startsWith(`${key.toLowerCase()}:`));
  if (!line) return undefined;
  const colon = line.indexOf(':');
  let value = line.slice(colon + 1).trim();
  if (
    (value.startsWith('"') && value.endsWith('"')) ||
    (value.startsWith("'") && value.endsWith("'"))
  ) {
    value = value.slice(1, -1);
  }
  return value || undefined;
}

function getFrontmatterList(frontmatter: string, key: string): string[] {
  const lines = frontmatter.split('\n');
  const keyLower = `${key.toLowerCase()}:`;
  const start = lines.findIndex((l) => l.trim().toLowerCase() === keyLower);
  if (start < 0) return [];

  const items: string[] = [];
  for (let i = start + 1; i < lines.length; i++) {
    const line = lines[i];
    if (!line) continue;
    if (/^\s*-\s+/.test(line)) {
      items.push(line.replace(/^\s*-\s+/, '').trim());
      continue;
    }
    if (line.trim() && !line.startsWith(' ')) break;
  }
  return items;
}

function stripTitleHeading(body: string, title: string): string {
  const lines = body.split('\n');
  if (lines[0]?.match(/^#\s+/)) {
    const h1 = lines[0].replace(/^#\s+/, '').trim();
    if (h1.toLowerCase() === title.toLowerCase()) {
      return lines.slice(1).join('\n').trim();
    }
  }
  return body.trim();
}

function cleanBodyForPublish(body: string): string {
  return body
    .replace(GOVERNANCE_TAIL_RE, '')
    .replace(CTA_SECTION_RE, '')
    .replace(IMAGE_METADATA_BLOCK_RE, '')
    .replace(/\*CPA review required[\s\S]*?\*/gi, '')
    .replace(/\n---\s*\n/g, '\n\n')
    .trim();
}

const SOURCE_ATTRIBUTION_RE = /\n?>?\s*\*\*Source:\*\*[^\n]*/gi;
const BAE_BLOCK_MARKER_RE = /<!--bae:[^>]+-->/gi;

function stripReviewArtifacts(text: string): string {
  return text
    .replace(SOURCE_ATTRIBUTION_RE, '')
    .replace(BAE_BLOCK_MARKER_RE, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function splitParagraphs(text: string): string[] {
  return text
    .split(/\n{2,}/)
    .map((p) => stripReviewArtifacts(p.replace(/^>\s*/gm, '').trim()))
    .filter((p) => p.length > 0 && !/^>\s*\*\*INTRO\*\*/i.test(p));
}

function parseBulletList(content: string): string[] {
  return content
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => l.startsWith('- '))
    .map((l) => l.slice(2).trim())
    .filter(Boolean);
}

function parseQuote(content: string): { text: string; author: string } | null {
  const lines = content.split('\n').map((l) => l.trim());
  const quoteLines: string[] = [];
  let author = DEFAULT_AUTHOR;

  for (const line of lines) {
    if (!line) continue;
    const authorMatch = line.match(/^—\s*(.+)$/);
    if (authorMatch?.[1]) {
      author = authorMatch[1].trim();
      continue;
    }
    if (line.startsWith('>')) {
      quoteLines.push(line.replace(/^>\s*/, '').replace(/^"|"$/g, ''));
    }
  }

  const text = quoteLines.join(' ').trim();
  if (!text) return null;
  return { text, author };
}

function parseHighlights(heading: string, content: string): BlogPostSection {
  const highlights: { title: string; text: string }[] = [];
  const chunks = content.split(/\n(?=###\s+)/);

  for (const chunk of chunks) {
    const lines = chunk.split('\n');
    const titleLine = lines.find((l) => l.startsWith('### '));
    if (!titleLine) continue;
    const title = titleLine.replace(/^###\s+/, '').trim();
    const text = lines
      .slice(lines.indexOf(titleLine) + 1)
      .join('\n')
      .trim();
    if (title && text) highlights.push({ title, text });
  }

  return { heading, highlights };
}

function parseSectionBlock(raw: string): BlogPostSection | null {
  const lines = raw.split('\n');
  const firstLine = lines[0];
  if (!firstLine) return null;
  const heading = firstLine.replace(/^##\s+/, '').trim();
  const content = lines.slice(1).join('\n').trim();
  if (!content) return heading ? { heading, paragraphs: [] } : null;

  if (heading.toLowerCase() === 'quote' || /^>\s*"/m.test(content)) {
    const quote = parseQuote(content);
    return quote ? { quote } : null;
  }

  if (/^###\s+/m.test(content)) {
    return parseHighlights(heading, content);
  }

  const bullets = parseBulletList(content);
  if (bullets.length > 0) {
    return { heading, list: bullets };
  }

  return { heading, paragraphs: splitParagraphs(content) };
}

function extractIntroAndPreamble(preamble: string): { intro: string; paragraphs: string[] } {
  const cleaned = preamble.trim();
  if (!cleaned) return { intro: '', paragraphs: [] };

  if (/^>\s*\*\*INTRO\*\*/im.test(cleaned)) {
    const introLead = cleaned.match(/^>\s*\*\*INTRO\*\*\s*[—–-]\s*(.+)$/im)?.[1]?.trim() ?? '';
    const afterIntroBlock = cleaned.replace(/^>\s*\*\*INTRO\*\*[^\n]*\n?/im, '').trim();
    const beforeBreak = afterIntroBlock.split(/\n---\s*\n/)[0]?.trim() ?? '';
    const followUp = splitParagraphs(beforeBreak);
    const intro = [introLead, ...followUp].filter(Boolean).join(' ').trim();
    const remainder = afterIntroBlock.slice(beforeBreak.length).replace(/^---\s*\n?/, '').trim();
    return { intro, paragraphs: splitParagraphs(remainder) };
  }

  const parts = splitParagraphs(cleaned);
  if (parts.length <= 1) {
    return { intro: parts[0] ?? '', paragraphs: [] };
  }
  const [first, ...rest] = parts;
  return { intro: first ?? '', paragraphs: rest };
}

function parseBodyContent(body: string, title: string): Pick<WebsiteBlogPost, 'intro' | 'paragraphs' | 'sections'> {
  const normalized = stripTitleHeading(cleanBodyForPublish(body), title);
  const chunks = normalized.split(/\n(?=## )/);
  let preamble = '';
  const sections: BlogPostSection[] = [];

  for (const chunk of chunks) {
    if (chunk.startsWith('## ')) {
      const section = parseSectionBlock(chunk);
      if (section?.heading?.toLowerCase() === 'sources') continue;
      if (section) sections.push(section);
    } else {
      preamble = preamble ? `${preamble}\n\n${chunk}` : chunk;
    }
  }

  const { intro, paragraphs } = extractIntroAndPreamble(preamble);
  return { intro, paragraphs, sections };
}

export type BlogPostParseFallbacks = {
  title: string;
  excerpt?: string | null;
  seoCluster?: string | null;
  publishedAt: Date;
  tags?: string[];
};

export function parseBlogMarkdownToPost(
  markdown: string,
  fallbacks: BlogPostParseFallbacks,
): WebsiteBlogPost {
  const parsed = parseFrontmatter(markdown);
  const bodySource = parsed?.body ?? markdown;
  const { intro, paragraphs, sections } = parseBodyContent(bodySource, fallbacks.title);

  const frontmatter = parsed?.frontmatter ?? '';
  const title = getFrontmatterScalar(frontmatter, 'title') ?? fallbacks.title;
  const slug = getFrontmatterScalar(frontmatter, 'slug') ?? slugifyTitle(title);
  const excerpt =
    getFrontmatterScalar(frontmatter, 'excerpt') ??
    fallbacks.excerpt ??
    (intro.slice(0, 160) || title);
  const category =
    getFrontmatterScalar(frontmatter, 'category') ?? mapSeoClusterToCategory(fallbacks.seoCluster);
  const date =
    getFrontmatterScalar(frontmatter, 'date') ?? formatDraftDate(fallbacks.publishedAt);
  const author = getFrontmatterScalar(frontmatter, 'author') ?? DEFAULT_AUTHOR;
  const authorThumb = getFrontmatterScalar(frontmatter, 'authorThumb') ?? DEFAULT_AUTHOR_THUMB;
  const authorImage = getFrontmatterScalar(frontmatter, 'authorImage') ?? DEFAULT_AUTHOR_IMAGE;
  const authorBio = getFrontmatterScalar(frontmatter, 'authorBio') ?? DEFAULT_AUTHOR_BIO;
  const image = getFrontmatterScalar(frontmatter, 'image') ?? DEFAULT_IMAGE;
  const tags = getFrontmatterList(frontmatter, 'tags');
  const resolvedTags =
    tags.length > 0
      ? tags
      : fallbacks.tags?.length
        ? fallbacks.tags
        : fallbacks.seoCluster
          ? [fallbacks.seoCluster.replace(/-/g, ' ')]
          : ['Blog'];

  const readTime =
    getFrontmatterScalar(frontmatter, 'readTime') ?? computeReadTimeFromBody(bodySource);

  return {
    slug,
    title,
    excerpt,
    category,
    date,
    author,
    authorThumb,
    authorImage,
    authorBio,
    image,
    readTime,
    tags: resolvedTags,
    intro: intro || excerpt,
    paragraphs,
    sections,
  };
}

export function buildPublishContentEnvelope(
  markdown: string,
  images: PublishImageMeta[],
): PublishContentEnvelope {
  const parsed = parseFrontmatter(markdown);
  const bodySource = parsed?.body ?? markdown;
  return {
    version: 1,
    markdown: cleanBodyForPublish(bodySource),
    images: [...images].sort((a, b) => a.sortOrder - b.sortOrder),
  };
}
