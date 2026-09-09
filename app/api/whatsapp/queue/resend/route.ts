import { NextRequest } from 'next/server';
import { z } from 'zod';
import { requireAuth } from '@/lib/utils/roleGuard';
import { successResponse, errorResponse } from '@/lib/utils/apiResponse';
import { QueueService } from '@/lib/services/queue.service';

const resendSingleSchema = z.object({
  historyId: z.string().min(1),
});

const resendBulkSchema = z.object({
  historyIds: z.array(z.string().min(1)).min(1).max(100),
});

export async function POST(req: NextRequest) {
  const { error, user } = await requireAuth();
  if (error) return error;

  try {
    const body = await req.json();

    // Check if this is a bulk resend or single resend
    if (body.historyIds && Array.isArray(body.historyIds)) {
      // Bulk resend
      const parsed = resendBulkSchema.safeParse(body);
      if (!parsed.success) {
        return errorResponse('VALIDATION_ERROR', 'Invalid request body — historyIds must be an array of strings', 400);
      }

      const result = await QueueService.bulkRequeueFromHistory(
        parsed.data.historyIds,
        user.id,
        user.role
      );

      return successResponse({
        requeuedCount: result.requeuedCount,
        errors: result.errors,
      });
    } else {
      // Single resend
      const parsed = resendSingleSchema.safeParse(body);
      if (!parsed.success) {
        return errorResponse('VALIDATION_ERROR', 'Invalid request body — historyId is required', 400);
      }

      const result = await QueueService.requeueFromHistory(
        parsed.data.historyId,
        user.id,
        user.role
      );

      if (!result.success) {
        return errorResponse('RESEND_FAILED', result.error || 'Failed to re-queue message', 400);
      }

      return successResponse({
        queueId: result.queueId,
        scheduledAt: result.scheduledAt,
      });
    }
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Resend failed';
    return errorResponse('RESEND_FAILED', message, 500);
  }
}
