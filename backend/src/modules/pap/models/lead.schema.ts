import { z } from 'zod';

export const createLeadSchema = z.object({
  fullName: z.string().trim().min(1, 'Full name is required'),
  email: z
    .string()
    .trim()
    .min(1, 'Email is required')
    .email('Enter a valid email address')
    .transform((value) => value.toLowerCase()),
  phone: z.string().trim().min(1, 'Phone number is required'),
  companyName: z.string().trim().min(1, 'Company name is required').optional(),
  serviceInterest: z.string().trim().min(1, 'Service interest is required').optional(),
  message: z.string().trim().min(1, 'Message is required').optional(),
  source: z.string().trim().min(1, 'Lead source is required'),
  emailConsent: z.boolean().default(false),
  smsConsent: z.boolean().default(false),
});

export type CreateLeadInput = z.infer<typeof createLeadSchema>;
