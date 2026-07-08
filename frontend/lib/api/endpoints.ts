export const AUTH_ENDPOINTS = {
  LOGIN: "/auth/login",
  REGISTER: "/auth/register",
  VERIFY_EMAIL: "/auth/verify-email",
  FORGOT_PASSWORD: "/auth/forgot-password",
  RESET_PASSWORD: "/auth/reset-password",
} as const;

export const LEAD_ENDPOINTS = {
  LIST: "/leads",
} as const;

export const PAP_ENDPOINTS = {
  ARTICLES: (status: string) =>
    `/pap/articles${status !== "all" ? `?status=${encodeURIComponent(status)}` : ""}`,
  ARTICLE: (id: string) => `/pap/articles/${encodeURIComponent(id)}`,
  ARTICLE_PUBLISH: (id: string) => `/pap/articles/${encodeURIComponent(id)}/publish`,
  MEETINGS: "/pap/calendly-bookings",
  MEETING: (id: string) => `/pap/calendly-bookings/${encodeURIComponent(id)}`,
  MEETING_SUMMARY: (id: string) => `/pap/calendly-bookings/${encodeURIComponent(id)}/summary`,
} as const;

export const CLIENT_ENDPOINTS = {
  LIST: (page: number, limit: number) => `/clients?page=${page}&limit=${limit}`,
  DETAIL: (clientId: string) =>
    `/clients/${encodeURIComponent(clientId)}?id=${encodeURIComponent(clientId)}`,
  DOCS: (clientId: string) =>
    `/clients/${encodeURIComponent(clientId)}/docs/?id=${encodeURIComponent(clientId)}`,
} as const;

export const BAE_ENDPOINTS = {
  SYSTEM_LLM_STATUS: "/bae/system/llm-status",
  DASHBOARD_EXECUTIVE: "/bae/dashboard/executive",
  DASHBOARD_STATUS_BREAKDOWN: "/bae/dashboard/status-breakdown",
  DASHBOARD_SOURCE_PANELS: "/bae/dashboard/source-panels",
  DASHBOARD_SOURCE_INTELLIGENCE: "/bae/dashboard/source-intelligence?limit=100",
  SOURCE_DETAIL: (id: string) => `/bae/sources/${encodeURIComponent(id)}`,
  SOURCE_INTAKE: "/bae/sources/intake",
  SOURCE_UPDATE: (id: string) => `/bae/sources/${encodeURIComponent(id)}`,
  SOURCE_RETIRE: (id: string) => `/bae/sources/${encodeURIComponent(id)}`,
  DASHBOARD_TIER_DISTRIBUTION: "/bae/dashboard/tier-distribution",
  DASHBOARD_RUNTIME_AUDIT: "/bae/dashboard/runtime-audit",
  DASHBOARD_TOPICS: "/bae/dashboard/topics",
  DASHBOARD_CONTENT_QUEUE: "/bae/dashboard/content-queue?limit=100",
  CONTENT_DETAIL: (id: string) => `/bae/content/${encodeURIComponent(id)}`,
  CONTENT_HERO_IMAGE_DATA: (id: string) =>
    `/bae/content/${encodeURIComponent(id)}/hero-image-data`,
  CONTENT_ROLLBACK: (id: string) => `/bae/content/${encodeURIComponent(id)}/rollback`,
  CONTENT_REGENERATE_SECTION: (id: string) =>
    `/bae/content/${encodeURIComponent(id)}/regenerate-section`,
  CONTENT_SUBMIT_APPROVAL: (id: string) =>
    `/bae/content/${encodeURIComponent(id)}/submit-for-approval`,
  GENERATE_DRAFT: (topicId: string) =>
    `/bae/topics/${encodeURIComponent(topicId)}/generate-draft`,
  RETRY_GENERATION: (topicId: string) =>
    `/bae/topics/${encodeURIComponent(topicId)}/retry-generation`,
  GENERATION_STATUS: (topicId: string) =>
    `/bae/topics/${encodeURIComponent(topicId)}/generation-status`,
  JOB_STATUS: (jobId: string) => `/bae/jobs/${encodeURIComponent(jobId)}`,
  TOPIC_INTAKE: "/bae/topics/intake",
  TOPIC_DISCOVER: "/bae/topics/discover",
  TOPIC_DELETE: (topicId: string) => `/bae/topics/${encodeURIComponent(topicId)}`,
  FETCH_SOURCES: (topicId: string) =>
    `/bae/topics/${encodeURIComponent(topicId)}/fetch-sources`,
  DASHBOARD_APPROVALS: "/bae/dashboard/approvals",
  APPROVAL_ACTION: (id: string) => `/bae/approvals/${encodeURIComponent(id)}`,
  APPROVAL_RELEASE_PUBLISH: (id: string) =>
    `/bae/approvals/${encodeURIComponent(id)}/release/publish`,
  APPROVAL_RELEASE_SCHEDULE: (id: string) =>
    `/bae/approvals/${encodeURIComponent(id)}/release/schedule-intent`,
  PUBLISH_SCHEDULER_RUN: "/bae/jobs/publish-scheduler/run",
  DASHBOARD_ROUTING: "/bae/dashboard/routing",
  DESTINATIONS: "/bae/destinations",
  DESTINATION: (id: string) => `/bae/destinations/${encodeURIComponent(id)}`,
  CONTENT_ROUTING: (id: string) => `/bae/content/${encodeURIComponent(id)}/routing`,
  ROUTING_VERIFY_URL: "/bae/routing/verify-url",
  DASHBOARD_CALENDAR: "/bae/dashboard/calendar",
  DASHBOARD_PLATFORM_PACKS: "/bae/dashboard/platform-packs",
  CONTENT_PLATFORM_PACKS: (id: string) =>
    `/bae/content/${encodeURIComponent(id)}/platform-packs`,
  PLATFORM_PACK: (id: string) => `/bae/platform-packs/${encodeURIComponent(id)}`,
  PLATFORM_PACK_SCHEDULE: (id: string) =>
    `/bae/platform-packs/${encodeURIComponent(id)}/schedule`,
  PLATFORM_PACK_PUBLISH: (id: string) =>
    `/bae/platform-packs/${encodeURIComponent(id)}/publish`,
  PLATFORM_PACK_SEND_TO_PAP: (id: string) =>
    `/bae/platform-packs/${encodeURIComponent(id)}/send-to-pap`,
  DASHBOARD_WEB: "/bae/dashboard/web",
  DASHBOARD_CRM: "/bae/dashboard/crm",
  DASHBOARD_CRM_LEAD: (id: string) => `/bae/dashboard/crm/${encodeURIComponent(id)}`,
  DASHBOARD_SCREEN_ISSUES: (context: string) =>
    `/bae/dashboard/screen-issues?context=${encodeURIComponent(context)}`,
  DASHBOARD_ANALYTICS: "/bae/dashboard/analytics",
  DASHBOARD_MEDIA: "/bae/dashboard/media",
  DASHBOARD_GOVERNANCE: "/bae/dashboard/governance",
  DASHBOARD_QUEUES: "/bae/dashboard/queues",
} as const;
