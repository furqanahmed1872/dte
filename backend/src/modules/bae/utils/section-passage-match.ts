/** Match user-pasted CPA preview text back to the markdown passage in the draft body. */

const SKIP_LINE =
  /^(>\s*\*\*Source:\*\*|#{1,6}\s|>\s*\*\*INTRO\*\*|---\s*$|>\s*CPA review|\|[-\s|]+\|)/i;

const PREVIEW_SOURCE_LINE = /^(?:Source:\s|>\s*\*\*Source:\*\*)/i;

export function normalizePassageText(text: string): string {
  return text
    .split('\n')
    .filter((line) => {
      const t = line.trim();
      if (!t) return false;
      if (PREVIEW_SOURCE_LINE.test(t)) return false;
      if (/^Opens source page/i.test(t)) return false;
      return true;
    })
    .join('\n')
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/^>\s*\*\*INTRO\*\*\s*[—–-]?\s*/gim, '')
    .replace(/^#{1,6}\s+/gm, '')
    .replace(/^>\s*/gm, '')
    .replace(/[*_`]/g, '')
    .replace(/[""]/g, '"')
    .replace(/['']/g, "'")
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

function passageTokenSet(text: string): Set<string> {
  const norm = normalizePassageText(text);
  return new Set(norm.split(/\s+/).filter((w) => w.length > 2));
}

export function passageOverlapScore(a: string, b: string): number {
  const setA = passageTokenSet(a);
  const setB = passageTokenSet(b);
  if (setA.size === 0 || setB.size === 0) return 0;
  let intersection = 0;
  for (const token of setA) {
    if (setB.has(token)) intersection++;
  }
  const smaller = Math.min(setA.size, setB.size);
  return smaller === 0 ? 0 : intersection / smaller;
}

type PassageBlock = { original: string; start: number; end: number };

function extractPassageBlocks(body: string): PassageBlock[] {
  const blocks: PassageBlock[] = [];
  const lines = body.split('\n');
  let chunk: string[] = [];
  let chunkStart = 0;
  let pos = 0;

  const flush = (endPos: number) => {
    if (!chunk.length) return;
    const original = chunk.join('\n').trim();
    if (original.length >= 20 && !SKIP_LINE.test(original.split('\n')[0]?.trim() ?? '')) {
      blocks.push({ original, start: chunkStart, end: endPos });
    }
    chunk = [];
  };

  for (const line of lines) {
    const lineStart = pos;
    pos += line.length + 1;
    const trimmed = line.trim();

    if (!trimmed) {
      flush(lineStart);
      chunkStart = pos;
      continue;
    }
    if (SKIP_LINE.test(trimmed)) {
      flush(lineStart);
      chunkStart = pos;
      continue;
    }
    if (!chunk.length) chunkStart = lineStart;
    chunk.push(line);
  }
  flush(pos);

  return blocks;
}

function tryCombinedBlocks(blocks: PassageBlock[], normPaste: string): string | null {
  for (let i = 0; i < blocks.length; i++) {
    let combined = '';
    for (let j = i; j < blocks.length && j < i + 4; j++) {
      combined = combined ? `${combined}\n\n${blocks[j]!.original}` : blocks[j]!.original;
      const normCombined = normalizePassageText(combined);
      if (normCombined === normPaste) return combined;
      if (normCombined.includes(normPaste) || normPaste.includes(normCombined)) {
        const score = passageOverlapScore(combined, normPaste);
        if (score >= 0.82) return combined;
      }
    }
  }
  return null;
}

/**
 * Resolve pasted text (from CPA preview or markdown tab) to the exact draft substring.
 */
export function findPassageInDraft(body: string, userPaste: string): string | null {
  const paste = userPaste.trim();
  if (!paste || paste.length < 20) return null;

  if (body.includes(paste)) return paste;

  const normPaste = normalizePassageText(paste);
  if (normPaste.length < 20) return null;

  const blocks = extractPassageBlocks(body);
  let best: { original: string; score: number } | null = null;

  for (const block of blocks) {
    const normBlock = normalizePassageText(block.original);
    if (!normBlock) continue;

    if (normBlock === normPaste || normBlock.includes(normPaste) || normPaste.includes(normBlock)) {
      return block.original;
    }

    const score = passageOverlapScore(block.original, paste);
    if (score >= 0.75 && (!best || score > best.score)) {
      best = { original: block.original, score };
    }
  }

  if (best) return best.original;

  const combined = tryCombinedBlocks(blocks, normPaste);
  if (combined) return combined;

  return null;
}
