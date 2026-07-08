/** Build URL that opens the source page and scrolls to quoted text (Chrome / Edge text fragments). */
export function buildSourceDeepLink(pageUrl: string, quotedFragment?: string): string {
  const base = pageUrl.trim();
  if (!base) return base;

  const fragment = quotedFragment?.replace(/…$/, "").trim();
  if (!fragment || fragment.length < 12) {
    return base;
  }

  try {
    const url = new URL(base);
    const words = fragment.split(/\s+/).filter(Boolean);
    const snippet =
      words.length > 8 ? words.slice(0, 8).join(" ") : fragment.slice(0, 120).trim();
    if (snippet.length < 12) return base;
    url.hash = `:~:text=${encodeURIComponent(snippet)}`;
    return url.toString();
  } catch {
    return base;
  }
}

export function findExcerptByFetchLogId<T extends { fetchLogId?: string }>(
  fetchLogId: string,
  sources: T[],
): T | undefined {
  return sources.find((s) => s.fetchLogId === fetchLogId);
}
