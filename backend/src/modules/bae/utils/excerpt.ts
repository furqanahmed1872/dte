/** Minimum text length for LLM grounding (excludes HTML chrome / iframe junk). */
const MIN_EXCERPT_CHARS = 80;

const LANDING_CONTENT_PATTERNS = [
  /newsroom search/i,
  /search keywords/i,
  /join the irs in celebrating/i,
  /filter by year/i,
  /sort by:\s*relevance/i,
  /showing\s+\d+\s*[-–]\s*\d+\s+of\s+\d+/i,
];

const SHALLOW_PATH_PATTERNS = [
  /^\/$/,
  /^\/newsroom\/?$/i,
  /^\/news\/?$/i,
  /^\/search\/?$/i,
];

const JUNK_PATTERNS = [
  /<iframe/i,
  /<noscript/i,
  /googletagmanager/i,
  /skip to main content/i,
  /official website of the united states government/i,
  /here's how you know/i,
  /analytics\.dx\./i,
  /access denied/i,
  /you don't have permission to access/i,
  /you have been blocked/i,
  /please enable cookies/i,
  /security check before proceeding/i,
  /reference #\d+/i,
  /errors\.edgesuite\.net/i,
  /search tips/i,
  /advanced search docket search/i,
  /courtroom seating fellows program/i,
  /smtwtfs/i,
  /your ip address:/i,
  /reference id:/i,
  /why have i been blocked/i,
  /cloudflare/i,
  /captcha/i,
  /sorry,\s*that page doesn't exist/i,
  /page doesn't exist/i,
  /bad link/i,
];

const REGISTRY_METADATA_PATTERNS = [
  /\(ASR-T\d/i,
  /Binding or official support/i,
  /State Tax Authority \(ASR/i,
  /— Registry/i,
  /CPA review required for publication registry/i,
];

export function stripHtmlForDisplay(text: string): string {
  return text
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function isRegistryMetadataOnly(text: string): boolean {
  const normalized = stripHtmlForDisplay(text);
  return REGISTRY_METADATA_PATTERNS.some((p) => p.test(normalized));
}

/** Homepage, newsroom index, or site search UI — not topic-specific article text. */
export function isGenericLandingExcerpt(text: string, url?: string | null): boolean {
  const normalized = stripHtmlForDisplay(text);
  if (LANDING_CONTENT_PATTERNS.some((p) => p.test(normalized))) return true;

  const newsReleaseCount = (normalized.match(/news release/gi) ?? []).length;
  if (newsReleaseCount >= 4 && normalized.length < 4000) return true;

  if (!url?.trim()) return false;
  try {
    const path = new URL(url).pathname.replace(/\/$/, '') || '/';
    if (SHALLOW_PATH_PATTERNS.some((p) => p.test(path))) {
      if (/search|keywords|filter|news release/i.test(normalized.slice(0, 800))) return true;
      if (path === '/' && newsReleaseCount >= 2) return true;
    }
  } catch {
    /* ignore invalid URLs */
  }
  return false;
}

export function isUsableExcerpt(
  text: string | null | undefined,
  url?: string | null,
): boolean {
  if (!text?.trim()) return false;
  const normalized = stripHtmlForDisplay(text);
  if (normalized.length < MIN_EXCERPT_CHARS) return false;
  if (isRegistryMetadataOnly(normalized)) return false;
  if (JUNK_PATTERNS.some((p) => p.test(normalized))) return false;
  if (isGenericLandingExcerpt(normalized, url)) return false;
  const alphaRatio =
    (normalized.match(/[a-zA-Z]/g)?.length ?? 0) / Math.max(normalized.length, 1);
  return alphaRatio >= 0.35;
}

export function cleanExcerptText(text: string, maxLen = 8000): string {
  const cleaned = stripHtmlForDisplay(text);
  return cleaned.slice(0, maxLen);
}

/** Trim excerpt for LLM prompt — one clean paragraph per source. */
export function excerptForLlmPrompt(
  text: string,
  maxLen = 500,
  url?: string | null,
): string {
  const cleaned = cleanExcerptText(text, maxLen);
  if (!isUsableExcerpt(cleaned, url)) return '';
  return cleaned;
}
