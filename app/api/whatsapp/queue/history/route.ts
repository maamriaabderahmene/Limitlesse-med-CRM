import { NextRequest } from 'next/server';
import { requireAuth } from '@/lib/utils/roleGuard';
import { errorResponse, paginatedResponse } from '@/lib/utils/apiResponse';
import { QueueService } from '@/lib/services/queue.service';

export async function GET(req: NextRequest) {
  const { error, user } = await requireAuth();
  if (error) return error;

  try {
    const { searchParams } = new URL(req.url);
    const params = {
      whatsappSessionId: searchParams.get('whatsappSessionId') || undefined,
      status: searchParams.get('status') || undefined,
      contactType: searchParams.get('contactType') || undefined,
      campaignId: searchParams.get('campaignId') || undefined,
      search: searchParams.get('search') || undefined,
      startDate: searchParams.get('startDate') || undefined,
      endDate: searchParams.get('endDate') || undefined,
      page: searchParams.get('page') ? parseInt(searchParams.get('page')!, 10) : undefined,
      limit: searchParams.get('limit') ? parseInt(searchParams.get('limit')!, 10) : undefined,
    };

    const { data, total, page, limit } = await QueueService.getHistory({
      userId: user.id,
      userRole: user.role,
      ...params,
    });

    return paginatedResponse(data, total, page, limit);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Fetch failed';
    return errorResponse('HISTORY_FETCH_FAILED', message, 500);
  }
}
