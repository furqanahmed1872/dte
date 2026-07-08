import type { DraftBlockAttribution, ExcerptBinding } from '../models/block-attribution.types';
import { fragmentGroundedInExcerpts, parseSourceAttributionLines } from './grounding';

const BAE_REF_RE = /<!--\s*bae:(S\d+)\s*-->/i;
const GOVERNANCE_SECTION_RE = /\n---\s*\n+##\s*Sources[\s\S]*$/i;

export function parseSourceRefFromLine(line: string): string | null {
  const m = line.match(BAE_REF_RE);
  return m?.[1] ?? null;
}

export function stripBaeRefComments(markdown: string): string {
  return markdown.replace(/\s*<!--\s*bae:S\d+\s*-->/gi, '');
}

export function attachSourceRefComment(line: string, sourceRef: string): string {
  if (BAE_REF_RE.test(line)) return line;
  return `${line.trimEnd()} <!--bae:${sourceRef}-->`;
}

export function findFragmentHighlight(
  fragment: string,
  excerpt: string,
): { start: number; end: number } {
  const frag = fragment.replace(/…$/, '').trim();
  if (!frag || !excerpt.trim()) return { start: 0, end: 0 };

  const lowerExcerpt = excerpt.toLowerCase();
  const lowerFrag = frag.toLowerCase();
  const exactIdx = lowerExcerpt.indexOf(lowerFrag);
  if (exactIdx >= 0) {
    return { start: exactIdx, end: exactIdx + frag.length };
  }

  const prefix = lowerFrag.slice(0, Math.min(50, lowerFrag.length));
  if (prefix.length >= 12) {
    const prefixIdx = lowerExcerpt.indexOf(prefix);
    if (prefixIdx >= 0) {
      return { start: prefixIdx, end: Math.min(excerpt.length, prefixIdx + frag.length) };
    }
  }

  const words = lowerFrag.split(/\s+/).filter((w) => w.length > 3);
  if (!words.length) {
    return { start: 0, end: Math.min(excerpt.length, frag.length) };
  }

  let bestStart = 0;
  let bestHits = 0;
  const windowLen = Math.max(frag.length * 2, 100, 80);
  for (let i = 0; i < excerpt.length; i += 20) {
    const window = lowerExcerpt.slice(i, i + windowLen);
    const hits = words.filter((w) => window.includes(w)).length;
    if (hits > bestHits) {
      bestHits = hits;
      bestStart = i;
    }
  }

  const end = Math.min(excerpt.length, bestStart + Math.max(frag.length, 80));
  return { start: bestStart, end };
}

function stripGovernanceSections(body: string): string {
  return body.replace(GOVERNANCE_SECTION_RE, '').trim();
}

function parseSourceLineFields(line: string): {
  org: string;
  fragment: string;
  url?: string;
  sourceRef: string | null;
} | null {
  const sourceRef = parseSourceRefFromLine(line);
  const cleaned = line.replace(BAE_REF_RE, '').trim();
  const parsed = parseSourceAttributionLines(`${cleaned}\n`)[0];
  if (!parsed) return null;
  return {
    org: parsed.org,
    fragment: parsed.fragment,
    url: parsed.url,
    sourceRef,
  };
}

function resolveExcerptBinding(
  fields: { org: string; fragment: string; url?: string; sourceRef: string | null },
  excerpts: ExcerptBinding[],
): ExcerptBinding | null {
  if (fields.sourceRef) {
    const byRef = excerpts.find((e) => e.sourceRef === fields.sourceRef);
    if (byRef) return byRef;
  }

  const orgLower = fields.org.toLowerCase();
  const byName = excerpts.find((e) => {
    const name = e.sourceName.toLowerCase();
    return orgLower.includes(name) || name.includes(orgLower);
  });
  if (byName) return byName;

  if (fields.url) {
    try {
      const host = new URL(fields.url).hostname.replace(/^www\./i, '');
      const byHost = excerpts.find((e) => e.pageUrl.includes(host));
      if (byHost) return byHost;
    } catch {
      /* ignore */
    }
  }

  for (const excerpt of excerpts) {
    if (fragmentGroundedInExcerpts(fields.fragment, [excerpt.text])) {
      return excerpt;
    }
  }

  return excerpts[0] ?? null;
}

type DraftBlock = {
  kind: DraftBlockAttribution['blockKind'];
  text: string;
  sourceLine?: string;
};

function parseDraftBlocks(body: string): DraftBlock[] {
  const blocks: DraftBlock[] = [];
  const lines = stripGovernanceSections(body).split('\n');

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (!line) continue;
    const trimmed = line.trim();
    if (!trimmed || trimmed === '---') continue;

    if (trimmed.startsWith('> **Source:**')) {
      const prev = blocks[blocks.length - 1];
      if (prev && !prev.sourceLine) prev.sourceLine = trimmed;
      continue;
    }

    if (/^>\s*\*\*INTRO\*\*/i.test(trimmed)) {
      blocks.push({
        kind: 'intro',
        text: trimmed.replace(/^>\s*\*\*INTRO\*\*\s*[—–-]\s*/i, '').trim(),
      });
      continue;
    }

    if (trimmed.startsWith('## ') || trimmed.startsWith('# ')) continue;

    if (trimmed.startsWith('- ') || trimmed.startsWith('* ')) {
      blocks.push({ kind: 'bullet', text: trimmed.replace(/^[-*]\s+/, '') });
      continue;
    }

    if (trimmed.startsWith('>') && !/^\*\*Source:\*\*/i.test(trimmed)) {
      const quoteLines: string[] = [trimmed.replace(/^>\s*/, '')];
      while (i + 1 < lines.length) {
        const nextLine = lines[i + 1];
        if (!nextLine?.trim().startsWith('>')) break;
        i++;
        const q = nextLine.trim().replace(/^>\s*/, '');
        if (!q.startsWith('**Source:**')) quoteLines.push(q);
      }
      blocks.push({ kind: 'quote', text: quoteLines.join('\n') });
      continue;
    }

    if (trimmed.startsWith('|')) continue;

    if (trimmed.length > 20) {
      blocks.push({ kind: 'paragraph', text: trimmed });
    }
  }

  return blocks;
}

export function enrichSourceLinesWithRefs(body: string, excerpts: ExcerptBinding[]): string {
  if (!excerpts.length) return body;

  let rotateIdx = 0;
  return body
    .split('\n')
    .map((line) => {
      if (!line.trim().startsWith('> **Source:**')) return line;
      if (BAE_REF_RE.test(line)) return line;

      const fields = parseSourceLineFields(line);
      if (!fields) return line;

      const binding = resolveExcerptBinding(fields, excerpts);
      if (binding) return attachSourceRefComment(line, binding.sourceRef);

      const fallback = excerpts[rotateIdx % excerpts.length]!;
      rotateIdx++;
      return attachSourceRefComment(line, fallback.sourceRef);
    })
    .join('\n');
}

export function buildBlockAttributions(
  markdown: string,
  excerpts: ExcerptBinding[],
): DraftBlockAttribution[] {
  const bodyMatch = markdown.match(/^---\r?\n[\s\S]*?\r?\n---\s*\r?\n([\s\S]*)$/);
  const body = bodyMatch?.[1] ?? markdown;
  const blocks = parseDraftBlocks(body);
  const attributions: DraftBlockAttribution[] = [];

  blocks.forEach((block, blockIndex) => {
    if (!block.sourceLine) return;
    const fields = parseSourceLineFields(block.sourceLine);
    if (!fields) return;

    const binding = resolveExcerptBinding(fields, excerpts);
    if (!binding) return;

    const highlight = findFragmentHighlight(fields.fragment, binding.text);

    attributions.push({
      blockIndex,
      blockKind: block.kind,
      blockText: block.text.slice(0, 500),
      sourceRef: binding.sourceRef,
      fetchLogId: binding.fetchLogId,
      businessKey: binding.businessKey,
      sourceName: binding.sourceName,
      pageUrl: binding.pageUrl,
      quotedFragment: fields.fragment,
      excerptHighlightStart: highlight.start,
      excerptHighlightEnd: highlight.end,
    });
  });

  return attributions;
}
