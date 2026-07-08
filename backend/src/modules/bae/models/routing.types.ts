import type { CtaType, DestinationStatus, DestinationType, RiskLevel } from './enums';

export type RoutingStatus = 'ASSIGNED' | 'NEEDS_REVIEW' | 'UNASSIGNED';

export type DestinationDto = {
  id: string;
  destinationType: DestinationType;
  destinationName: string;
  destinationUrl: string;
  destinationStatus: DestinationStatus;
  associatedServiceLine: string | null;
  seoCluster: string | null;
  campaignId: string | null;
  createdAt: string;
  updatedAt: string;
};

export type RoutingCtaRowDto = {
  id: string;
  topicId: string;
  contentTitle: string;
  ctaText: string;
  ctaType: CtaType;
  destinationName: string;
  destinationType: DestinationType;
  destinationUrl: string;
  funnelStage: string;
  trackingCode: string;
  riskLevel: RiskLevel;
  routingStatus: RoutingStatus;
  approvalStatus: string;
  ctaId: string | null;
  destinationId: string | null;
};

export type AssignRoutingResultDto = {
  contentAssetId: string;
  ctaId: string;
  destinationId: string;
  ctaText: string;
  destinationUrl: string;
  trackingCode: string | null;
  warnings: string[];
};

export type VerifyUrlResultDto = {
  status: 'live' | 'broken';
};
