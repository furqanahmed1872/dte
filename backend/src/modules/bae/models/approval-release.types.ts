export type ApprovalReleasePublishResultDto = {
  contentAssetId: string;
  platformPackId: string;
  papIngestId: string;
  platformPostUrl: string;
  publishStatus: string;
  topicStatus: string | null;
};

export type ApprovalReleaseScheduleIntentDto = {
  contentAssetId: string;
  platformPackId: string;
  platformName: string;
  contentTitle: string;
};
