import { END, START, StateGraph } from '@langchain/langgraph';
import { prisma } from '../../../lib/prisma';
import { ResearchValidationState } from './graph-state';

async function validateCitationsNode(state: { evidencePacketId: string }): Promise<{ updatedCount: number }> {
  const citations = await prisma.citationRecord.findMany({
    where: { evidencePacketId: state.evidencePacketId },
    include: { authoritySource: { include: { source: true } } },
  });

  let updatedCount = 0;
  for (const citation of citations) {
    const tier = citation.authoritySource.source.sourceTier;
    let sufficiency = citation.supportSufficiency;
    if (tier === 'T5' || tier === 'T6') {
      sufficiency = 'PARTIALLY_SUPPORTED';
    }
    if (tier === 'T4') {
      sufficiency = 'PARTIALLY_SUPPORTED';
    }
    if (!citation.sourceExcerptSummary.trim()) {
      sufficiency = 'UNSUPPORTED';
    }
    if (sufficiency !== citation.supportSufficiency) {
      await prisma.citationRecord.update({
        where: { id: citation.id },
        data: { supportSufficiency: sufficiency },
      });
      updatedCount += 1;
    }
  }
  return { updatedCount };
}

let compiledResearchGraph: ReturnType<typeof buildResearchGraph> | null = null;

function buildResearchGraph() {
  return new StateGraph(ResearchValidationState)
    .addNode('validate_citations', validateCitationsNode)
    .addEdge(START, 'validate_citations')
    .addEdge('validate_citations', END)
    .compile();
}

export async function runResearchValidationGraph(evidencePacketId: string): Promise<{ updated: number }> {
  const graph = compiledResearchGraph ?? buildResearchGraph();
  compiledResearchGraph = graph;
  const result = await graph.invoke({ evidencePacketId, updatedCount: 0 });
  return { updated: result.updatedCount ?? 0 };
}
