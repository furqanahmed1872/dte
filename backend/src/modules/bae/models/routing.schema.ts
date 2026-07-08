import { z } from 'zod';
import { CtaType, DestinationStatus, DestinationType } from './enums';

const destinationTypeValues = Object.values(DestinationType) as [string, ...string[]];
const destinationStatusValues = Object.values(DestinationStatus) as [string, ...string[]];
const ctaTypeValues = Object.values(CtaType) as [string, ...string[]];

export const createDestinationSchema = z.object({
  destinationType: z.enum(destinationTypeValues),
  destinationName: z.string().min(1).max(500),
  destinationUrl: z.string().url().max(2000),
  destinationStatus: z.enum(destinationStatusValues).default(DestinationStatus.ACTIVE),
  associatedServiceLine: z.string().max(200).optional(),
  seoCluster: z.string().max(200).optional(),
  campaignId: z.string().uuid().optional(),
});

export const updateDestinationSchema = createDestinationSchema.partial();

export const retireDestinationSchema = z.object({
  force: z.boolean().optional(),
});

export const assignRoutingSchema = z.object({
  destinationId: z.string().uuid(),
  ctaText: z.string().min(1).max(500),
  ctaType: z.enum(ctaTypeValues),
});

export const verifyUrlSchema = z.object({
  url: z.string().url().max(2000),
});

export const listDestinationsQuerySchema = z.object({
  status: z.enum(destinationStatusValues).optional(),
});

export type CreateDestinationInput = z.infer<typeof createDestinationSchema>;
export type UpdateDestinationInput = z.infer<typeof updateDestinationSchema>;
export type AssignRoutingInput = z.infer<typeof assignRoutingSchema>;
