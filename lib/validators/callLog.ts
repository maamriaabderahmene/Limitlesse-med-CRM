import { z } from 'zod';
import { NoResponseReason, BusinessExistence, ActivityMatch } from '@/types';

export const callLogSchema = z.object({
  businessId: z.string(),
  outcome: z.object({
    didRespond: z.boolean(),
    noResponseReason: z.nativeEnum(NoResponseReason).nullable().optional(),
    otherReasonNote: z.string().nullable().optional(),
    businessExistence: z.nativeEnum(BusinessExistence).nullable().optional(),
    wrongNote: z.string().nullable().optional(),
    activityMatch: z.nativeEnum(ActivityMatch).nullable().optional(),
    interest: z.string().nullable().optional(),
    leadScore: z.number().int().min(1).max(10).nullable().optional(),
    note: z.string().max(2000).nullable().optional(),
  }).superRefine((data, ctx) => {
    if (!data.didRespond) {
      if (!data.noResponseReason) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'No-response reason is required', path: ['noResponseReason'] });
      }
      if (data.noResponseReason === NoResponseReason.OTHER && (!data.otherReasonNote || data.otherReasonNote.length < 10)) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'Other reason note must be at least 10 characters', path: ['otherReasonNote'] });
      }
    }

    if (data.didRespond) {
      if (!data.businessExistence) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'Business existence is required when contact responds', path: ['businessExistence'] });
      }
      if ((data.businessExistence === BusinessExistence.WRONG_NUMBER || data.businessExistence === BusinessExistence.WRONG_BUSINESS) &&
          (!data.wrongNote || data.wrongNote.length < 10)) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'Wrong note must be at least 10 characters', path: ['wrongNote'] });
      }
      if (data.businessExistence === BusinessExistence.EXISTS) {
        if (!data.activityMatch) {
          ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'Activity match is required', path: ['activityMatch'] });
        }
        if (data.activityMatch === ActivityMatch.SAME_ACTIVITY && !data.interest) {
          ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'Interest level is required when activity matches', path: ['interest'] });
        }
        if (data.leadScore == null) {
          ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'Lead score is required (1-10)', path: ['leadScore'] });
        }
      }
    }
  }),
});
