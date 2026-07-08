import { z } from 'zod';

const approvalActionValues = [
  'approve',
  'revision',
  'hold',
  'reject',
  'escalate',
  'release',
  'acknowledge_voice',
] as const;

export const approvalActionSchema = z
  .object({
    action: z.enum(approvalActionValues),
    revisionNote: z.string().max(2000).optional(),
    rejectReason: z
      .enum([
        'UNSUPPORTED_CLAIM',
        'BRAND_TONE',
        'CONFIDENTIALITY_RISK',
        'CTA_NOT_APPROVED',
        'OUT_OF_SCOPE',
        'OTHER',
      ])
      .optional(),
    rejectDetail: z.string().max(2000).optional(),
  })
  .superRefine((data, ctx) => {
    if (data.action === 'revision' && !data.revisionNote?.trim()) {
      ctx.addIssue({
        code: 'custom',
        message: 'Revision note is required',
        path: ['revisionNote'],
      });
    }
    if (data.action === 'reject' && !data.rejectReason) {
      ctx.addIssue({
        code: 'custom',
        message: 'Reject reason is required',
        path: ['rejectReason'],
      });
    }
  });

export type ApprovalActionInput = z.infer<typeof approvalActionSchema>;
