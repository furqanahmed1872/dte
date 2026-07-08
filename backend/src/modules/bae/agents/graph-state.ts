import { Annotation } from '@langchain/langgraph';
import type { ExtractedClaim } from './nodes/claim-extraction';
import type { SourceFetchLogDto } from '../models/source-intelligence.types';
import type { GovernanceSource } from '../services/tier-governance.service';

export type GraphExcerpt = {
  businessKey: string;
  sourceName: string;
  text: string;
  authoritySourceId?: string;
  fetchLogId: string;
};

export const SourceIntelligenceState = Annotation.Root({
  topicId: Annotation<string>,
  reviewerId: Annotation<string>,
  /** When true, skip TTL reuse and hit source URLs again (Create draft / Regenerate). */
  forceLiveFetch: Annotation<boolean>({
    reducer: (_prev, next) => next,
    default: () => false,
  }),
  topicTitle: Annotation<string | undefined>,
  topicSummary: Annotation<string | null | undefined>,
  status: Annotation<'COMPLETED' | 'BLOCKED' | 'PARTIAL'>,
  blockedReason: Annotation<string | undefined>,
  sources: Annotation<GovernanceSource[]>({
    reducer: (_prev, next) => next,
    default: () => [],
  }),
  sourceIds: Annotation<string[]>({
    reducer: (_prev, next) => next,
    default: () => [],
  }),
  fetchLogs: Annotation<SourceFetchLogDto[]>({
    reducer: (prev, next) => [...prev, ...next],
    default: () => [],
  }),
  excerpts: Annotation<GraphExcerpt[]>({
    reducer: (prev, next) => [...prev, ...next],
    default: () => [],
  }),
  claims: Annotation<ExtractedClaim[]>({
    reducer: (_prev, next) => next,
    default: () => [],
  }),
  evidencePacketId: Annotation<string | undefined>,
  selectedBusinessKeys: Annotation<string[]>({
    reducer: (_prev, next) => next,
    default: () => [],
  }),
  tierBreakdown: Annotation<Record<string, number>>({
    reducer: (_prev, next) => next,
    default: () => ({}),
  }),
  gateFailures: Annotation<string[]>({
    reducer: (prev, next) => [...prev, ...next],
    default: () => [],
  }),
  fetchDurationMs: Annotation<number | undefined>,
});

export type SourceIntelligenceGraphState = typeof SourceIntelligenceState.State;

export const ResearchValidationState = Annotation.Root({
  evidencePacketId: Annotation<string>,
  updatedCount: Annotation<number>({
    reducer: (_prev, next) => next,
    default: () => 0,
  }),
});

export const AuthorityEvidenceState = Annotation.Root({
  evidencePacketId: Annotation<string>,
  blocked: Annotation<boolean>({
    reducer: (_prev, next) => next,
    default: () => false,
  }),
  reason: Annotation<string | undefined>,
});
