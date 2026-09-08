import { NextRequest } from 'next/server';
import { z } from 'zod';
import { requireEngineAuth } from '@/lib/utils/engine-auth';
import { successResponse, errorResponse } from '@/lib/utils/apiResponse';
import { QueueService } from '@/lib/services/queue.service';

const sendSchema = z.object({
  queueId: z.string().min(1),
  whatsappSessionId: z.string().min(1),
  engineId: z.string().min(1),
});

export async function POST(req: NextRequest) {
  const { error, valid } = await requireEngineAuth(req);
  if (error || !valid) return error || errorResponse('UNAUTHORIZED', 'Unauthorized', 401);

  try {
    const body = await req.json();
    const parsed = sendSchema.safeParse(body);
    if (!parsed.success) {
      return errorResponse('VALIDATION_ERROR', 'Invalid request body', 400);
    }

    const { queueId, whatsappSessionId, engineId } = parsed.data;
    const result = await QueueService.sendMessage(queueId, whatsappSessionId, engineId);
    return successResponse(result);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Send failed';
    return errorResponse('SEND_FAILED', message, 500);
  }
}
