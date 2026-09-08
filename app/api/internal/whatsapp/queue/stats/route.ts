import { NextRequest } from 'next/server';
import { requireEngineAuth } from '@/lib/utils/engine-auth';
import { successResponse, errorResponse } from '@/lib/utils/apiResponse';
import { QueueService } from '@/lib/services/queue.service';

export async function GET(req: NextRequest) {
  const { error, valid } = await requireEngineAuth(req);
  if (error || !valid) return error || errorResponse('UNAUTHORIZED', 'Unauthorized', 401);

  try {
    const stats = await QueueService.getQueueStats();
    return successResponse(stats);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Stats fetch failed';
    return errorResponse('STATS_FETCH_FAILED', message, 500);
  }
}
