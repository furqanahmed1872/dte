/** Remove CPA-review source blocks before PAP handoff (see prompts/blog-draft.md). */
export function stripSourceAttribution(body: string): string {
  const lines = body.split('\n');
  const filtered: string[] = [];
  let inGovernanceSection = false;

  for (const line of lines) {
    const trimmed = line.trim();
    if (/^##\s+(?:Sources|Evidence Register)/i.test(trimmed)) {
      inGovernanceSection = true;
      continue;
    }
    if (inGovernanceSection) {
      if (/^##\s+/.test(trimmed) && !/^##\s+(?:Sources|Evidence Register)/i.test(trimmed)) {
        inGovernanceSection = false;
      } else {
        continue;
      }
    }
    if (/^>\s*\*\*Source:\*\*/i.test(trimmed)) {
      continue;
    }
    if (/^\*CPA review required/i.test(trimmed)) {
      continue;
    }
    filtered.push(line);
  }

  return filtered.join('\n').replace(/\n{3,}/g, '\n\n').trim();
}
