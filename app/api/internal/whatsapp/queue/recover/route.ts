import { NextRequest } from 'next/server';
import { z } from 'zod';
import { requireEngineAuth } from '@/lib/utils/engine-auth';
import { successResponse, errorResponse } from '@/lib/utils/apiResponse';
import { QueueService } from '@/lib/services/queue.service';

const recoverSchema = z.object({
  engineId: z.string().min(1),
});

export async function POST(req: NextRequest) {
  const { error, valid } = await requireEngineAuth(req);
  if (error || !valid) return error || errorResponse('UNAUTHORIZED', 'Unauthorized', 401);

  try {
    const body = await req.json();
    const parsed = recoverSchema.safeParse(body);
    if (!parsed.success) {
      return errorResponse('VALIDATION_ERROR', 'Invalid request body', 400);
    }

    const { engineId } = parsed.data;
    const count = await QueueService.recoverStaleMessages(engineId);
    return successResponse({ recovered: count });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Recover failed';
    return errorResponse('RECOVER_FAILED', message, 500);
  }
}
