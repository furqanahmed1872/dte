import { z } from 'zod';

/** Calendly often sends `null` for omitted optional string fields, not `undefined`. */
const calendlyString = z.string().nullish();

const calendlyQuestionAnswerSchema = z.object({
  question: z.string(),
  answer: z.string(),
  position: z.number().nullish(),
});

/**
 * Calendly attaches additional attendees as a `event_guests` array (it does NOT
 * fire a separate invitee.created webhook per guest). Email is kept as a lenient
 * string so a malformed guest never rejects the whole webhook.
 */
const calendlyGuestSchema = z
  .object({
    email: calendlyString,
    name: calendlyString,
  })
  .passthrough();

const calendlyScheduledEventSchema = z.object({
  uri: calendlyString,
  name: calendlyString,
  start_time: calendlyString,
  end_time: calendlyString,
  status: calendlyString,
  event_guests: z.array(calendlyGuestSchema).nullish(),
  location: z
    .object({
      type: calendlyString,
      join_url: calendlyString,
      location: calendlyString,
      status: calendlyString,
    })
    .passthrough()
    .nullish(),
}).passthrough();

const calendlyTrackingSchema = z.object({
  utm_source: calendlyString,
  utm_campaign: calendlyString,
  utm_medium: calendlyString,
  utm_content: calendlyString,
  utm_term: calendlyString,
  salesforce_uuid: calendlyString,
});

const calendlyInviteePayloadSchema = z.object({
  uri: z.string().min(1),
  email: z.string().email(),
  name: z.string().min(1),
  status: calendlyString,
  timezone: calendlyString,
  cancel_url: calendlyString,
  reschedule_url: calendlyString,
  rescheduled: z.boolean().nullish(),
  event: calendlyString,
  scheduled_event: calendlyScheduledEventSchema.nullish(),
  questions_and_answers: z.array(calendlyQuestionAnswerSchema).nullish(),
  tracking: calendlyTrackingSchema.nullish(),
}).passthrough();

export const calendlyWebhookSchema = z.object({
  event: z.enum(['invitee.created', 'invitee.canceled']),
  created_at: calendlyString,
  payload: calendlyInviteePayloadSchema,
}).passthrough();

export type CalendlyWebhookPayload = z.infer<typeof calendlyWebhookSchema>;
export type CalendlyInviteePayload = z.infer<typeof calendlyInviteePayloadSchema>;
