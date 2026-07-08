import { Annotation, END, START, StateGraph } from '@langchain/langgraph';
import type { CitationRecord } from '@prisma/client';
import type { DraftBlockAttribution } from '../models/block-attribution.types';
import { generateDraftNode } from './nodes/content-generate-draft';
import type { SourceExcerptForDraft } from './nodes/content-load-context';
import type { DraftLengthProfile } from '../utils/draft-length-target';
import type { DraftQualitySnapshot } from '../jobs/draft-quality-matrix';
import type { DraftImageMeta } from '../utils/draft-image-metadata';
import { loadContentContextNode } from './nodes/content-load-context';
import { persistDraftNode, transitionToReviewNode } from './nodes/content-persist-draft';
import { generateWebinarDeliveryNode } from './nodes/webinar-generate-delivery';
import type { WebinarDeliveryPackDto } from '../models/webinar-delivery.types';

export const ContentGenerationState = Annotation.Root({
  topicId: Annotation<string>,
  contentType: Annotation<string>,
  regenerate: Annotation<boolean>,
  status: Annotation<'COMPLETED' | 'BLOCKED'>,
  blockedReason: Annotation<string | undefined>,
  warnings: Annotation<string[]>({
    reducer: (prev, next) => [...prev, ...next],
    default: () => [],
  }),
  gateFailures: Annotation<string[]>({
    reducer: (_prev, next) => next,
    default: () => [],
  }),
  selectedSourceNames: Annotation<string[]>({
    reducer: (_prev, next) => next,
    default: () => [],
  }),
  topicTitle: Annotation<string | undefined>,
  topicType: Annotation<string | undefined>,
  topicSummary: Annotation<string | null | undefined>,
  draftLengthProfile: Annotation<DraftLengthProfile | undefined>,
  suggestedAngle: Annotation<string | null | undefined>,
  targetAudience: Annotation<string | null | undefined>,
  topicStatus: Annotation<string | undefined>,
  topicCategories: Annotation<string[]>({
    reducer: (_prev, next) => next,
    default: () => [],
  }),
  evidencePacketId: Annotation<string | undefined>,
  citations: Annotation<CitationRecord[]>({
    reducer: (_prev, next) => next,
    default: () => [],
  }),
  sourceExcerpts: Annotation<SourceExcerptForDraft[]>({
    reducer: (_prev, next) => next,
    default: () => [],
  }),
  blockAttributions: Annotation<DraftBlockAttribution[]>({
    reducer: (_prev, next) => next,
    default: () => [],
  }),
  existingAssetId: Annotation<string | undefined>,
  versionNumber: Annotation<number | undefined>,
  previousBody: Annotation<string | undefined>,
  actorUserId: Annotation<string | undefined>,
  draftTitle: Annotation<string | undefined>,
  draftSummary: Annotation<string | undefined>,
  draftBody: Annotation<string | undefined>,
  draftImages: Annotation<DraftImageMeta[]>({
    reducer: (_prev, next) => next,
    default: () => [],
  }),
  webinarDeliveryPack: Annotation<WebinarDeliveryPackDto | undefined>,
  contentAssetId: Annotation<string | undefined>,
  draftQuality: Annotation<DraftQualitySnapshot | undefined>,
  minGroundingPct: Annotation<number | undefined>,
  priorGroundingPct: Annotation<number | undefined>,
  jobAttempt: Annotation<number | undefined>,
});

export type ContentGenerationGraphState = typeof ContentGenerationState.State;

let compiledGraph: ReturnType<typeof buildGraph> | null = null;
/** Bump when graph topology changes so dev/hot-reload picks up new nodes. */
const GRAPH_BUILD_ID = 1;
let compiledGraphBuildId = 0;

function buildGraph() {
  return new StateGraph(ContentGenerationState)
    .addNode('load_context', loadContentContextNode)
    .addNode('generate_draft', generateDraftNode)
    .addNode('generate_webinar_delivery', generateWebinarDeliveryNode)
    .addNode('persist_draft', persistDraftNode)
    .addNode('transition_review', transitionToReviewNode)
    .addEdge(START, 'load_context')
    .addConditionalEdges('load_context', (s) => (s.status === 'BLOCKED' ? END : 'generate_draft'))
    .addConditionalEdges('generate_draft', (s) => {
      if (s.status === 'BLOCKED' || !s.draftBody) return END;
      if (s.contentType === 'WEBINAR') return 'generate_webinar_delivery';
      return 'persist_draft';
    })
    .addConditionalEdges('generate_webinar_delivery', (s) =>
      s.status === 'BLOCKED' ? END : 'persist_draft',
    )
    .addEdge('persist_draft', 'transition_review')
    .addEdge('transition_review', END)
    .compile();
}

export type ContentGenerationGraphOptions = {
  minGroundingPct?: number;
  priorGroundingPct?: number;
  jobAttempt?: number;
};

export async function runContentGenerationGraph(
  topicId: string,
  contentType: string,
  regenerate: boolean,
  actorUserId?: string,
  options: ContentGenerationGraphOptions = {},
) {
  const graph =
    compiledGraph && compiledGraphBuildId === GRAPH_BUILD_ID
      ? compiledGraph
      : (() => {
          const built = buildGraph();
          compiledGraph = built;
          compiledGraphBuildId = GRAPH_BUILD_ID;
          return built;
        })();

  const finalState = await graph.invoke({
    topicId,
    contentType,
    regenerate,
    actorUserId,
    minGroundingPct: options.minGroundingPct,
    priorGroundingPct: options.priorGroundingPct,
    jobAttempt: options.jobAttempt,
    status: 'COMPLETED',
    warnings: [],
  });

  if (finalState.status === 'BLOCKED') {
    return {
      topicId,
      contentAssetId: finalState.contentAssetId ?? '',
      status: 'BLOCKED' as const,
      warnings: finalState.warnings ?? [],
      blockedReason: finalState.blockedReason ?? 'Generation blocked',
      draftQuality: finalState.draftQuality,
    };
  }

  return {
    topicId,
    contentAssetId: finalState.contentAssetId!,
    status: 'REVIEW_PENDING' as const,
    warnings: finalState.warnings ?? [],
    draftQuality: finalState.draftQuality,
  };
}
