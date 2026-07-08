const GOVERNANCE_TAIL_RE =
  /\n(?:---\s*\n+)?##\s*(?:Sources|Evidence Register(?:\s*\([^)]*\))?)[\s\S]*$/i;
const WORDS_PER_MINUTE = 200;

export function stripDraftBodyForWordCount(body: string): string {
  return body
    .replace(GOVERNANCE_TAIL_RE, "")
    .replace(/^>\s*\*\*Source:\*\*.*$/gim, "")
    .replace(/<!--\s*bae:S\d+\s*-->/gi, "")
    .replace(/^#{1,6}\s+/gm, "")
    .replace(/^>\s*\*\*INTRO\*\*\s*[—–-]?\s*/gim, "")
    .replace(/^>\s*/gm, "")
    .replace(/[*_`|[\]()]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function countReadableWords(body: string): number {
  const cleaned = stripDraftBodyForWordCount(body);
  if (!cleaned) return 0;
  return cleaned.split(/\s+/).filter((w) => /[a-zA-Z0-9]/.test(w)).length;
}

export function formatReadTime(wordCount: number): string {
  const minutes = Math.max(1, Math.ceil(wordCount / WORDS_PER_MINUTE));
  return `${minutes} min read`;
}

export function computeReadTimeFromBody(body: string): string {
  return formatReadTime(countReadableWords(body));
}
