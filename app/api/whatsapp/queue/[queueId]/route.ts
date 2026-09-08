import { NextRequest } from 'next/server';
import { requireAuth } from '@/lib/utils/roleGuard';
import { successResponse, errorResponse } from '@/lib/utils/apiResponse';
import { QueueService } from '@/lib/services/queue.service';

export async function DELETE(req: NextRequest, { params }: { params: { queueId: string } }) {
  const { error, user } = await requireAuth();
  if (error) return error;

  try {
    await QueueService.cancelMessage(params.queueId, user.id, user.role);
    return successResponse({ success: true });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Cancel failed';
    return errorResponse('CANCEL_FAILED', message, 500);
  }
}
