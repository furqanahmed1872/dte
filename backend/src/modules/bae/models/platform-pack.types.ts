import type { AnalyticsStatus, PlatformName, PublishStatus, ScheduleStatus } from './enums';

export type PlatformPackRowDto = {
  id: string;
  contentId: string;
  contentTitle: string;
  platform: PlatformName;
  platformCopy: string | null;
  scheduleStatus: ScheduleStatus;
  publishStatus: PublishStatus;
  analyticsStatus: AnalyticsStatus | string;
  scheduledAt: string | null;
  publishedAt: string | null;
  platformUrl: string | null;
  papIngestId: string | null;
  ctaText: string | null;
  destinationName: string | null;
  destinationUrl: string | null;
  trackingCode: string | null;
  needsReview: boolean;
  campaignName: string | null;
};

export type CalendarEventDto = {
  id: string;
  platformPackId: string;
  title: string;
  platform: PlatformName;
  campaignName: string | null;
  scheduledAt: string;
  publishStatus: PublishStatus;
  scheduleStatus: ScheduleStatus;
  papIngestId: string | null;
};

export type SendToPapResultDto = {
  platformPackId: string;
  papIngestId: string;
  ingestStatus: string;
  publishStatus: PublishStatus;
};
