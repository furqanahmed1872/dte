import { env } from '../../../config/env';

/** Score how well BAE source attribution fragments overlap stored excerpts. */

export type SourceAttribution = {
  org: string;
  fragment: string;
  url?: string;
};

function normalize(s: string): string {
  return s
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function parseSourceAttributionLines(
  body: string,
): SourceAttribution[] {
  const out: SourceAttribution[] = [];
  for (const line of body.split('\n')) {
    const trimmed = line.trim().replace(/\s*<!--\s*bae:S\d+\s*-->/gi, '');
    const withUrl = trimmed.match(
      /^>\s*\*\*Source:\*\*\s*(.+?)(?:\s*\|\s*(https?:\/\/\S+))?\s*[—–-]\s*"(.*)"\s*$/i,
    );
    if (withUrl?.[1] && withUrl[3]) {
      out.push({
        org: withUrl[1].trim(),
        url: withUrl[2],
        fragment: withUrl[3].trim(),
      });
      continue;
    }
    const plain = trimmed.match(/^>\s*\*\*Source:\*\*\s*(.+?)\s*[—–-]\s*"(.*)"\s*$/i);
    if (plain?.[1] && plain[2]) {
      out.push({ org: plain[1].trim(), fragment: plain[2].trim() });
    }
  }
  return out;
}

export function fragmentGroundedInExcerpts(
  fragment: string,
  excerpts: string[],
): boolean {
  const f = normalize(fragment.replace(/…$/, ''));
  if (f.length < 8) return false;
  const fWords = f.split(' ').filter((w) => w.length > 3);
  for (const raw of excerpts) {
    const e = normalize(raw);
    if (f.length >= 12 && e.includes(f.slice(0, Math.min(50, f.length)))) return true;
    if (!fWords.length) continue;
    const hits = fWords.filter((w) => e.includes(w));
    if (hits.length / fWords.length >= 0.45) return true;
  }
  return false;
}

export function scoreDraftGrounding(
  draftBody: string,
  excerptTexts: string[],
): { pct: number; grounded: number; total: number; sampleUngrounded?: string } {
  const sources = parseSourceAttributionLines(draftBody);
  if (!sources.length || !excerptTexts.length) {
    return { pct: 0, grounded: 0, total: sources.length };
  }

  let grounded = 0;
  let sampleUngrounded: string | undefined;
  for (const s of sources) {
    if (fragmentGroundedInExcerpts(s.fragment, excerptTexts)) {
      grounded++;
    } else if (!sampleUngrounded) {
      sampleUngrounded = s.fragment;
    }
  }

  const pct = Math.round((grounded / sources.length) * 100);
  return { pct, grounded, total: sources.length, sampleUngrounded };
}

export const DEFAULT_MIN_GROUNDING_PCT = env.BAE_MIN_GROUNDING_PCT;

/** Progressive floor on later job attempts (see draft-retry.policy). */
export function resolveMinGroundingPctForJobAttempt(
  jobAttempt: number,
  maxAttempts: number,
): number {
  const base = env.BAE_MIN_GROUNDING_PCT;
  const floor = env.BAE_MIN_GROUNDING_PCT_FINAL;
  if (maxAttempts <= 1 || jobAttempt >= maxAttempts) {
    return Math.min(base, floor);
  }
  const progress = (jobAttempt - 1) / (maxAttempts - 1);
  return Math.round(base - progress * (base - floor));
}
