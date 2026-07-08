import { END, START, StateGraph } from '@langchain/langgraph';
import { prisma } from '../../../lib/prisma';
import { AuthorityEvidenceState } from './graph-state';

async function checkUnsupportedNode(state: {
  evidencePacketId: string;
}): Promise<{ blocked: boolean; reason?: string }> {
  const unsupported = await prisma.citationRecord.count({
    where: { evidencePacketId: state.evidencePacketId, supportSufficiency: 'UNSUPPORTED' },
  });
  if (unsupported > 0) {
    return { blocked: true, reason: 'DR-15: Evidence packet contains unsupported claims' };
  }
  return { blocked: false };
}

let compiledAuthorityGraph: ReturnType<typeof buildAuthorityGraph> | null = null;

function buildAuthorityGraph() {
  return new StateGraph(AuthorityEvidenceState)
    .addNode('check_unsupported', checkUnsupportedNode)
    .addEdge(START, 'check_unsupported')
    .addEdge('check_unsupported', END)
    .compile();
}

export async function runAuthorityEvidenceGraph(
  evidencePacketId: string,
): Promise<{ blocked: boolean; reason?: string }> {
  const graph = compiledAuthorityGraph ?? buildAuthorityGraph();
  compiledAuthorityGraph = graph;
  const result = await graph.invoke({ evidencePacketId, blocked: false, reason: undefined });
  return { blocked: result.blocked ?? false, reason: result.reason };
}
