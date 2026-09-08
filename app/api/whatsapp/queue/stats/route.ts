import { NextRequest } from 'next/server';
import { requireAuth } from '@/lib/utils/roleGuard';
import { successResponse, errorResponse } from '@/lib/utils/apiResponse';
import { QueueService } from '@/lib/services/queue.service';

export async function GET(_req: NextRequest) {
  const { error, user } = await requireAuth();
  if (error) return error;

  try {
    const queueStats = await QueueService.getQueueStats(user.id, user.role);
    const historyStats = await QueueService.getHistoryStats(user.id, user.role);

    return successResponse({
      sessions: queueStats,
      totals: historyStats
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Stats fetch failed';
    return errorResponse('STATS_FETCH_FAILED', message, 500);
  }
}
