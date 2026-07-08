const FRONTMATTER_SCALAR =
  /^(title|slug|date|excerpt|summary|category|readTime|author|authorBio|authorThumb|authorImage|image|baeDraft|tags|categories):\s*.+$/i;

const CATEGORY_ENUM_ITEM = /^\s*-\s+[A-Z][A-Z0-9_]*\s*$/;

/** Remove LLM-injected yaml fences and duplicate frontmatter blocks from draft body. */
export function stripEmbeddedYamlArtifacts(body: string): string {
  let result = body;

  result = result.replace(/```ya?ml\s*\n[\s\S]*?```/gi, "");
  result = result.replace(/(?:^|\n)yaml\s*\n---\s*\n[\s\S]*?\n---\s*(?:\n|$)/gi, "\n");
  result = result.replace(
    /\n---\s*\n(?:(?:title|slug|date|excerpt|category|readTime|author|categories):[\s\S]*?\n)---\s*\n/gi,
    "\n",
  );

  const lines: string[] = [];
  let skippingList = false;

  for (const line of result.split("\n")) {
    const trimmed = line.trim();
    if (!trimmed || trimmed === "---" || trimmed === "```" || trimmed.toLowerCase() === "yaml") {
      skippingList = false;
      continue;
    }

    if (/^(tags|categories):\s*$/i.test(trimmed)) {
      skippingList = true;
      continue;
    }

    if (skippingList) {
      if (/^\s*-\s+/.test(line) && !line.startsWith(">")) continue;
      skippingList = false;
    }

    if (FRONTMATTER_SCALAR.test(trimmed)) continue;
    if (CATEGORY_ENUM_ITEM.test(line) && !line.startsWith(">")) continue;
    if (/^\s*-\s+/.test(line) && !line.startsWith(">") && !trimmed.startsWith("- **")) continue;

    lines.push(line);
  }

  return lines.join("\n").replace(/\n{3,}/g, "\n\n").trim();
}
