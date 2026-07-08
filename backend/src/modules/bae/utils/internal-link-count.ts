/** Count markdown-style internal links in draft body (best-effort for web asset QA). */
export function countInternalLinks(body: string | null | undefined): number {
  if (!body?.trim()) return 0;
  const markdownLinks = body.match(/\[[^\]]+\]\([^)]+\)/g) ?? [];
  const htmlLinks = body.match(/<a\s+[^>]*href\s*=\s*["'][^"']+["']/gi) ?? [];
  return markdownLinks.length + htmlLinks.length;
}
