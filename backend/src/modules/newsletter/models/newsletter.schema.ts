import { z } from 'zod';

export const subscribeNewsletterSchema = z.object({
  email: z
    .string()
    .trim()
    .min(1, 'Email is required')
    .email('Enter a valid email address')
    .transform((value) => value.toLowerCase()),
});

export type SubscribeNewsletterInput = z.infer<typeof subscribeNewsletterSchema>;

export type NewsletterSubscriptionEntity = {
  id: string;
  email: string;
  createdAt: Date;
  updatedAt: Date;
};

export type NewsletterSubscriptionResponse = {
  id: string;
  email: string;
  createdAt: string;
  updatedAt: string;
};
