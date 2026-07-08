import { HumanMessage, SystemMessage } from '@langchain/core/messages';
import { createBaeChatModel, isLlmConfigured } from '../../services/llm-client';

export type ExtractedClaim = {
  claimId: string;
  claimText: string;
  excerpt: string;
  supportSufficiency: string;
};

const EXCERPT_ONLY_PROMPT = `You extract factual claims ONLY from the provided source excerpts.
Do not invent facts. If unsupported, mark supportSufficiency as UNSUPPORTED.
Return JSON array: [{ "claimId": "...", "claimText": "...", "excerpt": "...", "supportSufficiency": "SUPPORTED|PARTIALLY_SUPPORTED|UNSUPPORTED" }]`;

export async function extractClaimsFromExcerpts(
  excerpts: Array<{ businessKey: string; sourceName?: string; text: string }>,
): Promise<ExtractedClaim[]> {
  const combined = excerpts
    .map((e) => `[${e.sourceName ?? e.businessKey}]\n${e.text}`)
    .join('\n\n---\n\n')
    .slice(0, 12000);

  if (!combined.trim()) {
    return [];
  }

  if (!isLlmConfigured()) {
    return excerpts.map((e, i) => ({
      claimId: `CLAIM-SEED-${i + 1}`,
      claimText: `Topic-relevant point from ${e.sourceName ?? e.businessKey}`,
      excerpt: e.text.slice(0, 500),
      supportSufficiency: e.text.length > 50 ? 'PARTIALLY_SUPPORTED' : 'UNSUPPORTED',
    }));
  }

  const model = createBaeChatModel('extraction');
  if (!model) {
    return [];
  }

  try {
    const response = await model.invoke([
      new SystemMessage(EXCERPT_ONLY_PROMPT),
      new HumanMessage(combined),
    ]);

    const content = typeof response.content === 'string' ? response.content : JSON.stringify(response.content);
    const match = content.match(/\[[\s\S]*\]/);
    if (!match) {
      throw new Error('No JSON array in LLM response');
    }
    return JSON.parse(match[0]) as ExtractedClaim[];
  } catch {
    return excerpts.map((e, i) => ({
      claimId: `CLAIM-FALLBACK-${i + 1}`,
      claimText: `Topic-relevant point from ${e.sourceName ?? e.businessKey}`,
      excerpt: e.text.slice(0, 500),
      supportSufficiency: e.text.length > 50 ? 'PARTIALLY_SUPPORTED' : 'UNSUPPORTED',
    }));
  }
}
