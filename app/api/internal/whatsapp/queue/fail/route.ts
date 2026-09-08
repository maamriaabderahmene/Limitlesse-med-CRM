import { NextRequest } from 'next/server';
import { z } from 'zod';
import { requireEngineAuth } from '@/lib/utils/engine-auth';
import { successResponse, errorResponse } from '@/lib/utils/apiResponse';
import { QueueService } from '@/lib/services/queue.service';

const failSchema = z.object({
  queueId: z.string().min(1),
  whatsappSessionId: z.string().min(1),
  engineId: z.string().min(1),
  error: z.string(),
});

export async function POST(req: NextRequest) {
  const { error, valid } = await requireEngineAuth(req);
  if (error || !valid) return error || errorResponse('UNAUTHORIZED', 'Unauthorized', 401);

  try {
    const body = await req.json();
    const parsed = failSchema.safeParse(body);
    if (!parsed.success) {
      return errorResponse('VALIDATION_ERROR', 'Invalid request body', 400);
    }

    const { queueId, whatsappSessionId, engineId, error: errorMessage } = parsed.data;
    const result = await QueueService.failMessage(queueId, whatsappSessionId, engineId, errorMessage);
    return successResponse(result);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Fail request failed';
    return errorResponse('FAIL_MARK_FAILED', message, 500);
  }
}
