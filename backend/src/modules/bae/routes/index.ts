import { Router } from 'express';
import { asyncHandler } from '../../../middleware/async-handler';
import { validate } from '../../../middleware/validate.middleware';
import { authenticate } from '../../../shared/auth/services/auth.guard';
import { contentLifecycleController } from '../controllers/content-lifecycle.controller';
import { contentGenerationController } from '../controllers/content-generation.controller';
import { systemStatusController } from '../controllers/system-status.controller';
import { approvalCenterController } from '../controllers/approval-center.controller';
import { approvalReleaseController } from '../controllers/approval-release.controller';
import { publishSchedulerController } from '../controllers/publish-scheduler.controller';
import { routingController, updateContentRouting } from '../controllers/routing.controller';
import { platformPackController } from '../controllers/platform-pack.controller';
import { webCrmDashboardController } from '../controllers/web-crm-dashboard.controller';
import { analyticsDashboardController } from '../controllers/analytics-dashboard.controller';
import { sourceIntelligenceController } from '../controllers/source-intelligence.controller';
import { topicDiscoveryController } from '../controllers/topic-discovery.controller';
import {
  clearControlStateSchema,
  enterControlStateSchema,
  listControlStateQuerySchema,
  transitionTopicSchema,
} from '../models/content-lifecycle.schema';
import {
  contentQueueQuerySchema,
  generateDraftSchema,
  regenerateSectionSchema,
  rollbackVersionSchema,
} from '../models/content-generation.schema';
import { approvalActionSchema } from '../models/approval-center.schema';
import {
  assignRoutingSchema,
  createDestinationSchema,
  listDestinationsQuerySchema,
  retireDestinationSchema,
  updateDestinationSchema,
  verifyUrlSchema,
} from '../models/routing.schema';
import {
  schedulePlatformPackSchema,
  updatePlatformPackSchema,
} from '../models/platform-pack.schema';
import {
  screenIssuesQuerySchema,
  updateCrmLeadSchema,
} from '../models/web-crm-dashboard.schema';
import {
  createCitationSchema,
  createEvidencePacketSchema,
  fetchSourcesSchema,
  sourceApprovalSchema,
  sourceIntakeSchema,
  sourceListQuerySchema,
  sourceUpdateSchema,
  topicFromSourceSchema,
  topicIntakeSchema,
} from '../models/source-intelligence.schema';

/** BAE domain API routes */
const router = Router();

router.get('/system/llm-status', authenticate, asyncHandler(systemStatusController.getLlmStatus));

// ── Content lifecycle ─────────────────────────────────────────────────────
router.get(
  '/control-state',
  authenticate,
  validate(listControlStateQuerySchema, 'query'),
  asyncHandler(contentLifecycleController.listControlState),
);

router.post(
  '/topics/:topicId/transitions',
  authenticate,
  validate(transitionTopicSchema, 'body'),
  asyncHandler(contentLifecycleController.transitionTopic),
);

router.post(
  '/topics/:topicId/control-state',
  authenticate,
  validate(enterControlStateSchema, 'body'),
  asyncHandler(contentLifecycleController.enterControlState),
);

router.delete(
  '/topics/:topicId/control-state',
  authenticate,
  validate(clearControlStateSchema, 'body'),
  asyncHandler(contentLifecycleController.clearControlState),
);

// ── Source Intelligence (BAE 02) ──────────────────────────────────────────
router.get(
  '/dashboard/source-panels',
  authenticate,
  asyncHandler(sourceIntelligenceController.getSourcePanels),
);

router.get(
  '/dashboard/source-intelligence',
  authenticate,
  validate(sourceListQuerySchema, 'query'),
  asyncHandler(sourceIntelligenceController.getSourceIntelligence),
);

router.get(
  '/sources',
  authenticate,
  validate(sourceListQuerySchema, 'query'),
  asyncHandler(sourceIntelligenceController.listSources),
);

router.get(
  '/sources/:id',
  authenticate,
  asyncHandler(sourceIntelligenceController.getSourceDetail),
);

router.post(
  '/sources/intake',
  authenticate,
  validate(sourceIntakeSchema, 'body'),
  asyncHandler(sourceIntelligenceController.intakeSource),
);

router.patch(
  '/sources/:id',
  authenticate,
  validate(sourceUpdateSchema, 'body'),
  asyncHandler(sourceIntelligenceController.updateSource),
);

router.delete(
  '/sources/:id',
  authenticate,
  asyncHandler(sourceIntelligenceController.retireSource),
);

router.patch(
  '/sources/:id/approval',
  authenticate,
  validate(sourceApprovalSchema, 'body'),
  asyncHandler(sourceIntelligenceController.updateApproval),
);

router.post(
  '/topics/intake',
  authenticate,
  validate(topicIntakeSchema, 'body'),
  asyncHandler(sourceIntelligenceController.createTopicIntake),
);

router.post(
  '/topics/discover',
  authenticate,
  asyncHandler(topicDiscoveryController.startDiscovery),
);

router.post(
  '/topics/from-source',
  authenticate,
  validate(topicFromSourceSchema, 'body'),
  asyncHandler(sourceIntelligenceController.createTopicFromSource),
);

router.post(
  '/topics/:id/fetch-sources',
  authenticate,
  validate(fetchSourcesSchema, 'body'),
  asyncHandler(sourceIntelligenceController.fetchSourcesForTopic),
);

router.delete(
  '/topics/:id',
  authenticate,
  asyncHandler(sourceIntelligenceController.deleteTopic),
);

router.get(
  '/topics/:id/fetch-logs',
  authenticate,
  asyncHandler(sourceIntelligenceController.getTopicFetchLogs),
);

router.get(
  '/evidence-packets',
  authenticate,
  asyncHandler(sourceIntelligenceController.listEvidencePackets),
);

router.post(
  '/evidence-packets',
  authenticate,
  validate(createEvidencePacketSchema, 'body'),
  asyncHandler(sourceIntelligenceController.createEvidencePacket),
);

router.post(
  '/citations',
  authenticate,
  validate(createCitationSchema, 'body'),
  asyncHandler(sourceIntelligenceController.createCitation),
);

router.get(
  '/dashboard/tier-distribution',
  authenticate,
  asyncHandler(sourceIntelligenceController.getTierDistribution),
);

router.get(
  '/dashboard/runtime-audit',
  authenticate,
  asyncHandler(sourceIntelligenceController.getRuntimeAudit),
);

// ── Content Generation (BAE 03) ───────────────────────────────────────────
router.get(
  '/dashboard/topics',
  authenticate,
  asyncHandler(contentGenerationController.getTopics),
);

router.get(
  '/dashboard/content-queue',
  authenticate,
  validate(contentQueueQuerySchema, 'query'),
  asyncHandler(contentGenerationController.getContentQueue),
);

router.get(
  '/content/:id',
  authenticate,
  asyncHandler(contentGenerationController.getContentDetail),
);

router.get(
  '/content/:id/hero-image-data',
  authenticate,
  asyncHandler(contentGenerationController.getHeroImageData),
);

router.post(
  '/content/:id/rollback',
  authenticate,
  validate(rollbackVersionSchema, 'body'),
  asyncHandler(contentGenerationController.rollbackVersion),
);

router.post(
  '/content/:id/regenerate-section',
  authenticate,
  validate(regenerateSectionSchema, 'body'),
  asyncHandler(contentGenerationController.regenerateSection),
);

router.patch(
  '/content/:id/routing',
  authenticate,
  validate(assignRoutingSchema, 'body'),
  asyncHandler(updateContentRouting),
);

router.get(
  '/topics/:topicId/generation-status',
  authenticate,
  asyncHandler(contentGenerationController.getGenerationStatus),
);

router.get(
  '/jobs/:jobId',
  authenticate,
  asyncHandler(contentGenerationController.getJobStatus),
);

router.post(
  '/topics/:topicId/generate-draft',
  authenticate,
  validate(generateDraftSchema, 'body'),
  asyncHandler(contentGenerationController.generateDraft),
);

router.post(
  '/topics/:topicId/retry-generation',
  authenticate,
  validate(generateDraftSchema, 'body'),
  asyncHandler(contentGenerationController.retryGeneration),
);

// ── Approval Center (BAE Stack §6) ────────────────────────────────────────
router.get(
  '/dashboard/approvals',
  authenticate,
  asyncHandler(approvalCenterController.listApprovals),
);

router.post(
  '/approvals/:id',
  authenticate,
  validate(approvalActionSchema, 'body'),
  asyncHandler(approvalCenterController.performAction),
);

router.post(
  '/content/:id/submit-for-approval',
  authenticate,
  asyncHandler(approvalCenterController.submitForApproval),
);

router.post(
  '/approvals/:id/release/publish',
  authenticate,
  asyncHandler(approvalReleaseController.publish),
);

router.post(
  '/approvals/:id/release/schedule-intent',
  authenticate,
  asyncHandler(approvalReleaseController.scheduleIntent),
);

router.post(
  '/jobs/publish-scheduler/run',
  authenticate,
  asyncHandler(publishSchedulerController.run),
);

// ── CTA / Routing (BAE §6.1 #6) ───────────────────────────────────────────
router.get(
  '/dashboard/routing',
  authenticate,
  asyncHandler(routingController.listQueue),
);

router.get(
  '/destinations',
  authenticate,
  validate(listDestinationsQuerySchema, 'query'),
  asyncHandler(routingController.listDestinations),
);

router.post(
  '/destinations',
  authenticate,
  validate(createDestinationSchema, 'body'),
  asyncHandler(routingController.createDestination),
);

router.patch(
  '/destinations/:id',
  authenticate,
  validate(updateDestinationSchema, 'body'),
  asyncHandler(routingController.updateDestination),
);

router.delete(
  '/destinations/:id',
  authenticate,
  validate(retireDestinationSchema, 'body'),
  asyncHandler(routingController.retireDestination),
);

router.post(
  '/routing/verify-url',
  authenticate,
  validate(verifyUrlSchema, 'body'),
  asyncHandler(routingController.verifyUrl),
);

// ── Platform Packs + Calendar (BAE §6.1) ───────────────────────────────────
router.get(
  '/dashboard/platform-packs',
  authenticate,
  asyncHandler(platformPackController.listDashboard),
);

router.get(
  '/dashboard/calendar',
  authenticate,
  asyncHandler(platformPackController.listCalendar),
);

router.get(
  '/content/:id/platform-packs',
  authenticate,
  asyncHandler(platformPackController.listByContent),
);

router.patch(
  '/platform-packs/:id',
  authenticate,
  validate(updatePlatformPackSchema, 'body'),
  asyncHandler(platformPackController.update),
);

router.patch(
  '/platform-packs/:id/schedule',
  authenticate,
  validate(schedulePlatformPackSchema, 'body'),
  asyncHandler(platformPackController.schedule),
);

router.post(
  '/platform-packs/:id/publish',
  authenticate,
  asyncHandler(platformPackController.publish),
);

router.post(
  '/platform-packs/:id/send-to-pap',
  authenticate,
  asyncHandler(platformPackController.sendToPap),
);

// ── Website / Blog & CRM Attribution (BAE §6.1 #9–10) ─────────────────────
router.get(
  '/dashboard/web',
  authenticate,
  asyncHandler(webCrmDashboardController.listWebAssets),
);

router.get(
  '/dashboard/crm',
  authenticate,
  asyncHandler(webCrmDashboardController.listCrmAttribution),
);

router.patch(
  '/dashboard/crm/:id',
  authenticate,
  validate(updateCrmLeadSchema, 'body'),
  asyncHandler(webCrmDashboardController.updateCrmLead),
);

router.get(
  '/dashboard/screen-issues',
  authenticate,
  validate(screenIssuesQuerySchema, 'query'),
  asyncHandler(webCrmDashboardController.listScreenIssues),
);

router.get(
  '/dashboard/analytics',
  authenticate,
  asyncHandler(analyticsDashboardController.getAnalytics),
);

router.get(
  '/dashboard/executive',
  authenticate,
  asyncHandler(analyticsDashboardController.getExecutiveSummary),
);

router.get(
  '/dashboard/queues',
  authenticate,
  asyncHandler(analyticsDashboardController.getExecutiveQueues),
);

export default router;
