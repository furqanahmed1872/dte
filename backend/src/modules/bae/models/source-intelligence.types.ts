export type SourceRegistryPanelBreakdown = {
  label: string;
  count: number;
  filterKey: string;
};

export type SourceRegistryPanelDto = {
  id: string;
  title: string;
  count: number;
  description: string;
  severity?: 'default' | 'warning' | 'danger';
  breakdown?: SourceRegistryPanelBreakdown[];
  action?: 'filter-table' | 'open-audit-sheet';
};

export type SourceIntelligenceRowDto = {
  id: string;
  sourceName: string;
  sourceType: string;
  reliability: string;
  freshness: string;
  jurisdiction: string;
  claimSupport: string;
  riskNote?: string;
  businessKey?: string;
  sourceTier?: string;
  approvalState?: string;
};

export type SourceDetailDto = SourceIntelligenceRowDto & {
  primaryUrl?: string | null;
  permittedUse?: string | null;
  prohibitedUse?: string | null;
  lastCheckedAt?: string | null;
  recentFetchLogs: SourceFetchLogDto[];
};

export type SourceFetchLogDto = {
  id: string;
  topicId: string;
  businessKey: string;
  fetchUrl: string;
  contentType: string;
  excerptText?: string | null;
  fetchStatus: string;
  fetchedAt: string;
  httpStatus?: number | null;
  errorMessage?: string | null;
};

export type FetchSourcesResultDto = {
  topicId: string;
  status: 'COMPLETED' | 'BLOCKED' | 'PARTIAL';
  fetchLogs: SourceFetchLogDto[];
  evidencePacketId?: string;
  blockedReason?: string;
  selectedBusinessKeys?: string[];
  selectedTiers?: Record<string, number>;
  fetchDurationMs?: number;
};

export type RuntimeErrorEventDto = {
  id: string;
  eventType: string;
  severity: string;
  recoveryStatus: string;
  message: string;
  createdAt: string;
};

export type RuntimeAuditDto = {
  fetchLogs: SourceFetchLogDto[];
  errors: RuntimeErrorEventDto[];
  breakdown: { fetchLogs: number; unresolvedErrors: number };
};
