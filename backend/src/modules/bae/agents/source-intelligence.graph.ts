import { END, START, StateGraph } from '@langchain/langgraph';
import type { FetchSourcesResultDto } from '../models/source-intelligence.types';
import { SourceIntelligenceState } from './graph-state';
import { loadTopicNode } from './nodes/load-topic';
import { selectSourcesNode } from './nodes/select-sources';
import { fetchSourcesNode } from './nodes/fetch-sources';
import {
  buildEvidencePacketNode,
  extractClaimsNode,
  persistCitationsNode,
} from './nodes/extract-and-evidence';
import { validateGatesNode } from './nodes/validate-gates';
import { runAuthorityEvidenceGraph } from './authority-evidence.graph';
import { runResearchValidationGraph } from './research-validation.graph';

let compiledGraph: ReturnType<typeof buildGraph> | null = null;

function buildGraph() {
  return new StateGraph(SourceIntelligenceState)
    .addNode('load_topic', loadTopicNode)
    .addNode('select_sources', selectSourcesNode)
    .addNode('fetch_sources', fetchSourcesNode)
    .addNode('extract_claims', extractClaimsNode)
    .addNode('build_evidence', buildEvidencePacketNode)
    .addNode('persist_citations', persistCitationsNode)
    .addNode('validate_gates', validateGatesNode)
    .addEdge(START, 'load_topic')
    .addConditionalEdges('load_topic', (state) =>
      state.status === 'BLOCKED' ? END : 'select_sources',
    )
    .addConditionalEdges('select_sources', (state) =>
      state.status === 'BLOCKED' ? END : 'fetch_sources',
    )
    .addConditionalEdges('fetch_sources', (state) =>
      state.status === 'BLOCKED' || state.excerpts.length === 0 ? 'validate_gates' : 'extract_claims',
    )
    .addEdge('extract_claims', 'build_evidence')
    .addEdge('build_evidence', 'persist_citations')
    .addEdge('persist_citations', 'validate_gates')
    .addEdge('validate_gates', END)
    .compile();
}

function getCompiledGraph() {
  if (!compiledGraph) {
    compiledGraph = buildGraph();
  }
  return compiledGraph;
}

export async function runSourceIntelligenceGraph(
  topicId: string,
  reviewerId: string,
  options?: { forceLiveFetch?: boolean },
): Promise<FetchSourcesResultDto> {
  const graph = getCompiledGraph();
  const finalState = await graph.invoke({
    topicId,
    reviewerId,
    forceLiveFetch: options?.forceLiveFetch ?? false,
    status: 'COMPLETED',
    blockedReason: undefined,
    evidencePacketId: undefined,
  });

  if (finalState.evidencePacketId) {
    await runResearchValidationGraph(finalState.evidencePacketId);
    const authority = await runAuthorityEvidenceGraph(finalState.evidencePacketId);
    if (authority.blocked) {
      return {
        topicId,
        status: 'PARTIAL',
        fetchLogs: finalState.fetchLogs,
        evidencePacketId: finalState.evidencePacketId,
        selectedBusinessKeys: finalState.selectedBusinessKeys,
        selectedTiers: finalState.tierBreakdown,
        fetchDurationMs: finalState.fetchDurationMs,
        blockedReason: authority.reason,
      };
    }
  }

  return {
    topicId,
    status:
      finalState.evidencePacketId && (finalState.status === 'COMPLETED' || finalState.status === 'PARTIAL')
        ? (finalState.status ?? 'COMPLETED')
        : 'BLOCKED',
    fetchLogs: finalState.fetchLogs,
    evidencePacketId: finalState.evidencePacketId,
    selectedBusinessKeys: finalState.selectedBusinessKeys,
    selectedTiers: finalState.tierBreakdown,
    fetchDurationMs: finalState.fetchDurationMs,
    blockedReason:
      finalState.evidencePacketId
        ? finalState.blockedReason
        : (finalState.blockedReason ?? 'No evidence packet — source fetch did not complete'),
  };
}
