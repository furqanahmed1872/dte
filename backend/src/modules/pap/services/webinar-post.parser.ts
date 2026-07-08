import type {
  WebinarContentSection,
  WebinarFAQ,
  WebinarObjective,
  WebinarSpeaker,
  WebsiteWebinar,
} from '../models/webinar-post.types';
import { FEATURED_SPEAKER_NAME, normalizeSpeakerName } from '../utils/speaker-name';
import { slugifyTitle } from './blog-post.parser';

const DEFAULT_ICON = 'flaticon-knowledge';
const DEFAULT_IMAGE = '/assets/images/webinars/webinar-1.jpg';
const DEFAULT_SPEAKER_IMAGE = '/speakers/speaker-1.jpg';
const BLOG_HERO_PLACEHOLDER = '/assets/images/blogs/blog-placeholder.jpg';
const GOVERNANCE_TAIL_RE = /\n---\s*\n+##\s*Sources[\s\S]*$/i;

function isPlaceholderHeroImage(url: string | undefined | null): boolean {
  if (!url?.trim()) return true;
  const trimmed = url.trim();
  return (
    trimmed === BLOG_HERO_PLACEHOLDER ||
    trimmed === DEFAULT_IMAGE ||
    trimmed.endsWith('/blog-placeholder.jpg')
  );
}

function resolveHeroImage(
  frontmatterImage: string | undefined,
  fallbacks: Pick<WebinarParseFallbacks, 'heroImageUrl'>,
): string {
  if (frontmatterImage && !isPlaceholderHeroImage(frontmatterImage)) {
    return frontmatterImage;
  }
  if (fallbacks.heroImageUrl && !isPlaceholderHeroImage(fallbacks.heroImageUrl)) {
    return fallbacks.heroImageUrl;
  }
  return frontmatterImage ?? DEFAULT_IMAGE;
}

function parseFrontmatter(md: string): { frontmatter: string; body: string } | null {
  const match = md.match(/^---\r?\n([\s\S]*?)\r?\n---\s*\r?\n([\s\S]*)$/);
  if (!match?.[1] || match[2] === undefined) return null;
  return { frontmatter: match[1], body: match[2] };
}

function readScalar(frontmatter: string, key: string): string | undefined {
  const line = frontmatter
    .split('\n')
    .find((l) => l.trim().toLowerCase().startsWith(`${key.toLowerCase()}:`));
  if (!line) return undefined;
  let value = line.slice(line.indexOf(':') + 1).trim();
  if (
    (value.startsWith('"') && value.endsWith('"')) ||
    (value.startsWith("'") && value.endsWith("'"))
  ) {
    value = value.slice(1, -1);
  }
  return value || undefined;
}

function readListItems(frontmatter: string, key: string): string[] {
  const lines = frontmatter.split('\n');
  const start = lines.findIndex((l) => l.trim().toLowerCase() === `${key.toLowerCase()}:`);
  if (start < 0) return [];
  const items: string[] = [];
  for (let i = start + 1; i < lines.length; i++) {
    const line = lines[i];
    if (line === undefined) continue;
    const m = line.match(/^\s*-\s+(.+)$/);
    if (m?.[1]) items.push(m[1].trim());
    else if (line.trim() && !line.startsWith(' ')) break;
  }
  return items;
}

function readSpeakers(frontmatter: string): WebinarSpeaker[] {
  const lines = frontmatter.split('\n');
  const start = lines.findIndex((l) => l.trim().toLowerCase() === 'speakers:');
  if (start < 0) return [];
  const speakers: Partial<WebinarSpeaker>[] = [];
  let current: Partial<WebinarSpeaker> | null = null;

  for (let i = start + 1; i < lines.length; i++) {
    const line = lines[i];
    if (line === undefined) continue;
    if (/^\s*-\s+name:/i.test(line)) {
      if (current?.name) speakers.push(current);
      current = {
        name: line.replace(/^\s*-\s+name:\s*/i, '').trim(),
        role: '',
        bio: '',
        image: DEFAULT_SPEAKER_IMAGE,
      };
      continue;
    }
    if (!current) {
      if (line.trim() && !line.startsWith(' ')) break;
      continue;
    }
    if (/^\s+role:/i.test(line)) current.role = line.replace(/^\s+role:\s*/i, '').trim();
    if (/^\s+bio:/i.test(line)) current.bio = line.replace(/^\s+bio:\s*/i, '').trim();
    if (/^\s+image:/i.test(line)) current.image = line.replace(/^\s+image:\s*/i, '').trim();
    if (line.trim() && !line.startsWith(' ') && !/^\s+\w+:/.test(line)) break;
  }
  if (current?.name) speakers.push(current);
  return speakers.map((s) => ({
    name: normalizeSpeakerName(s.name),
    role: s.role ?? '',
    bio: s.bio ?? '',
    image: s.image ?? DEFAULT_SPEAKER_IMAGE,
  }));
}

function readLearningObjectives(frontmatter: string): WebinarObjective[] {
  const lines = frontmatter.split('\n');
  const start = lines.findIndex((l) => l.trim().toLowerCase() === 'learningobjectives:');
  if (start < 0) return [];
  const objectives: WebinarObjective[] = [];
  let current: Partial<WebinarObjective> | null = null;

  for (let i = start + 1; i < lines.length; i++) {
    const line = lines[i];
    if (line === undefined) continue;
    if (/^\s*-\s+title:/i.test(line)) {
      if (current?.title) objectives.push(current as WebinarObjective);
      current = { title: line.replace(/^\s*-\s+title:\s*/i, '').trim(), description: '' };
      continue;
    }
    if (!current) {
      if (line.trim() && !line.startsWith(' ')) break;
      continue;
    }
    if (/^\s+description:/i.test(line)) {
      current.description = line.replace(/^\s+description:\s*/i, '').trim();
    }
    if (line.trim() && !line.startsWith(' ') && !/^\s+\w+:/.test(line)) break;
  }
  if (current?.title) objectives.push(current as WebinarObjective);
  return objectives;
}

function readFaqs(frontmatter: string): WebinarFAQ[] {
  const lines = frontmatter.split('\n');
  const start = lines.findIndex((l) => l.trim().toLowerCase() === 'faqs:');
  if (start < 0) return [];
  const faqs: WebinarFAQ[] = [];
  let current: Partial<WebinarFAQ> | null = null;

  for (let i = start + 1; i < lines.length; i++) {
    const line = lines[i];
    if (line === undefined) continue;
    if (/^\s*-\s+question:/i.test(line)) {
      if (current?.question) faqs.push(current as WebinarFAQ);
      current = { question: line.replace(/^\s*-\s+question:\s*/i, '').trim(), answer: '' };
      continue;
    }
    if (!current) {
      if (line.trim() && !line.startsWith(' ')) break;
      continue;
    }
    if (/^\s+answer:/i.test(line)) {
      current.answer = line.replace(/^\s+answer:\s*/i, '').trim();
    }
    if (line.trim() && !line.startsWith(' ') && !/^\s+\w+:/.test(line)) break;
  }
  if (current?.question) faqs.push(current as WebinarFAQ);
  return faqs;
}

function parseBodyFaqs(body: string): WebinarFAQ[] {
  const faqBody = extractSectionBody(body, 'Frequently Asked Questions');
  if (!faqBody) return [];

  const faqs: WebinarFAQ[] = [];
  const chunks = faqBody.split(/\n(?=###\s+)/);

  for (const chunk of chunks) {
    const lines = chunk.trim().split('\n');
    const headingLine = lines[0];
    if (!headingLine?.startsWith('### ')) continue;
    const question = headingLine.replace(/^###\s+/, '').trim();
    const answer = stripSourceLines(lines.slice(1).join('\n')).trim();
    if (question && answer) {
      faqs.push({ question, answer });
    }
  }

  return faqs;
}

function mergeFaqs(frontmatter: string, body: string): WebinarFAQ[] {
  const merged = new Map<string, WebinarFAQ>();

  for (const faq of [...readFaqs(frontmatter), ...parseBodyFaqs(body)]) {
    if (!faq.question.trim() || !faq.answer.trim()) continue;
    merged.set(faq.question.trim().toLowerCase(), {
      question: faq.question.trim(),
      answer: faq.answer.trim(),
    });
  }

  return [...merged.values()];
}

function stripSourceLines(text: string): string {
  return text
    .split('\n')
    .filter((line) => !/^>\s*\*\*Source:\*\*/i.test(line.trim()))
    .join('\n')
    .trim();
}

function splitParagraphs(text: string): string[] {
  return stripSourceLines(text)
    .split(/\n{2,}/)
    .map((p) => p.replace(/^>\s*/gm, '').trim())
    .filter((p) => p.length > 0);
}

function parseBulletList(content: string): string[] {
  return stripSourceLines(content)
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => l.startsWith('- '))
    .map((l) => l.slice(2).trim())
    .filter(Boolean);
}

function parseQuote(content: string): { text: string; author: string } | null {
  const lines = stripSourceLines(content)
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);
  const quoteLines: string[] = [];
  let author = '';

  for (const line of lines) {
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
  return { text, author: normalizeSpeakerName(author || 'Speaker') };
}

function parseSectionBlock(raw: string): WebinarContentSection | null {
  const lines = raw.split('\n');
  const firstLine = lines[0];
  if (!firstLine?.startsWith('## ')) return null;
  const heading = firstLine.replace(/^##\s+/, '').trim();
  const content = lines.slice(1).join('\n').trim();
  if (!content) return heading ? { heading, paragraphs: [] } : null;

  const lower = heading.toLowerCase();
  if (lower === 'about this session' || lower === 'learning objectives' || lower === 'featured speakers' || lower === 'frequently asked questions') {
    return null;
  }

  if (lower === 'quote' || /^>\s*"/m.test(content)) {
    const quote = parseQuote(content);
    return quote ? { quote } : null;
  }

  const bullets = parseBulletList(content);
  if (bullets.length > 0) {
    return { heading, list: bullets };
  }

  return { heading, paragraphs: splitParagraphs(content) };
}

function extractSectionBody(body: string, heading: string): string {
  const pattern = new RegExp(`##\\s+${heading.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\s*\\n([\\s\\S]*?)(?=\\n##\\s+|$)`, 'i');
  const match = body.match(pattern);
  return match?.[1]?.trim() ?? '';
}

function mapStatus(statusLabel: string | undefined): 'upcoming' | 'on-demand' {
  const label = (statusLabel ?? '').toLowerCase();
  if (label.includes('demand') || label.includes('recording') || label.includes('replay')) {
    return 'on-demand';
  }
  return 'upcoming';
}

function buildTags(statusLabel: string, category: string): WebsiteWebinar['tags'] {
  const tags: WebsiteWebinar['tags'] = [];
  if (statusLabel) tags.push({ label: statusLabel });
  if (category) tags.push({ label: category, highlighted: true });
  return tags;
}

export type WebinarParseFallbacks = {
  title: string;
  seoCluster?: string | null;
  heroImageUrl?: string | null;
};

export function parseWebinarMarkdownToPost(
  markdown: string,
  fallbacks: WebinarParseFallbacks,
): WebsiteWebinar {
  const parsed = parseFrontmatter(markdown);
  const frontmatter = parsed?.frontmatter ?? '';
  const rawBody = (parsed?.body ?? markdown).replace(GOVERNANCE_TAIL_RE, '').trim();

  const title = readScalar(frontmatter, 'title') ?? fallbacks.title;
  const slug = readScalar(frontmatter, 'slug') ?? slugifyTitle(title);
  const category = readScalar(frontmatter, 'category') ?? 'Tax Planning & Strategy';
  const statusLabel = readScalar(frontmatter, 'statusLabel') ?? 'Live Session';
  const scheduledDate = readScalar(frontmatter, 'scheduledDate') ?? '';
  const scheduledTime = readScalar(frontmatter, 'scheduledTime') ?? '';
  const durationMinutes = readScalar(frontmatter, 'durationMinutes') ?? '60';
  const featuredSpeaker = normalizeSpeakerName(
    readScalar(frontmatter, 'featuredSpeaker') ?? FEATURED_SPEAKER_NAME,
  );
  const featuredSpeakerRole = readScalar(frontmatter, 'featuredSpeakerRole') ?? 'Risk Advisory Partner';
  const cardSummary = readScalar(frontmatter, 'cardSummary') ?? '';
  const image = resolveHeroImage(readScalar(frontmatter, 'image'), fallbacks);
  const quoteText = readScalar(frontmatter, 'quoteText');
  const quoteAuthor = readScalar(frontmatter, 'quoteAuthor');

  const speakers = readSpeakers(frontmatter);
  const objectives = readLearningObjectives(frontmatter);
  const faqs = mergeFaqs(frontmatter, rawBody);
  const commonChallenges = readListItems(frontmatter, 'commonChallenges');

  const aboutBody = extractSectionBody(rawBody, 'About This Session');
  const aboutParagraphs = splitParagraphs(aboutBody);
  const intro = aboutParagraphs[0] ?? cardSummary ?? title;
  const paragraphs = aboutParagraphs.slice(1);

  const sectionChunks = rawBody.split(/\n(?=## )/);
  const sections: WebinarContentSection[] = [];
  for (const chunk of sectionChunks) {
    if (!chunk.startsWith('## ')) continue;
    const section = parseSectionBlock(chunk);
    if (section) sections.push(section);
  }

  if (quoteText) {
    sections.push({
      quote: {
        text: quoteText,
        author: normalizeSpeakerName(quoteAuthor ?? featuredSpeaker),
      },
    });
  }

  const whoShouldAttend = faqs
    .find((f) => /who should attend/i.test(f.question))
    ?.answer.split(/[,;]\s*/)
    .filter(Boolean) ?? [];

  const dateParts = [scheduledDate, scheduledTime].filter(Boolean);
  const date = dateParts.length > 0 ? dateParts.join(' · ') : scheduledDate || 'TBD';

  const resolvedSpeakers =
    speakers.length > 0
      ? speakers
      : [
          {
            name: featuredSpeaker,
            role: featuredSpeakerRole,
            image: DEFAULT_SPEAKER_IMAGE,
            bio: '',
          },
        ];

  return {
    slug,
    title,
    tags: buildTags(statusLabel, category),
    icon: DEFAULT_ICON,
    date,
    duration: `${durationMinutes} min`,
    image,
    status: mapStatus(statusLabel),
    description: cardSummary || intro.slice(0, 200),
    excerpt: cardSummary || intro.slice(0, 160),
    overview: aboutParagraphs.join(' ') || intro,
    bannerTitle: title,
    objectives,
    intro,
    paragraphs,
    sections,
    presenter: featuredSpeaker,
    presenterRole: featuredSpeakerRole,
    speakers: resolvedSpeakers,
    whoShouldAttend:
      whoShouldAttend.length > 0
        ? whoShouldAttend
        : commonChallenges.length > 0
          ? commonChallenges
          : [],
    faq: faqs.filter((f) => !/who should attend/i.test(f.question)),
  };
}
