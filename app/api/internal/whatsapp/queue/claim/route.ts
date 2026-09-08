import { NextRequest } from 'next/server';
import { z } from 'zod';
import { requireEngineAuth } from '@/lib/utils/engine-auth';
import { successResponse, errorResponse } from '@/lib/utils/apiResponse';
import { QueueService } from '@/lib/services/queue.service';

const claimSchema = z.object({
  whatsappSessionId: z.string().min(1),
  engineId: z.string().min(1),
});

export async function POST(req: NextRequest) {
  const { error, valid } = await requireEngineAuth(req);
  if (error || !valid) return error || errorResponse('UNAUTHORIZED', 'Unauthorized', 401);

  try {
    const body = await req.json();
    const parsed = claimSchema.safeParse(body);
    if (!parsed.success) {
      return errorResponse('VALIDATION_ERROR', 'Invalid request body', 400);
    }

    const { whatsappSessionId, engineId } = parsed.data;
    const claimed = await QueueService.claimMessage(whatsappSessionId, engineId);
    return successResponse(claimed); // Returns null if nothing to claim
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Claim failed';
    return errorResponse('CLAIM_FAILED', message, 500);
  }
}
