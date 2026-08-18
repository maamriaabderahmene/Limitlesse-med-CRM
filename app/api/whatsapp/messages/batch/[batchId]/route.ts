import { NextRequest } from 'next/server';
import { requireAuth } from '@/lib/utils/roleGuard';
import { successResponse, errorResponse } from '@/lib/utils/apiResponse';
import { AgentSessionService } from '@/lib/services/agent.session.service';
import { openwa } from '@/lib/whatsapp/client';
import connectDB from '@/lib/db';
import WhatsAppBroadcast from '@/models/WhatsAppBroadcast';
import { bulkSendQueue } from '@/lib/services/bulk-queue';

export async function GET(req: NextRequest, { params }: { params: Promise<{ batchId: string }> }) {
  const { error, user } = await requireAuth();
  if (error) return error;

  try {
    await connectDB();
    const { batchId } = await params;

    const session = await AgentSessionService.getLiveStatus(user!.id);
    if (!session || session.status !== 'connected') {
      return errorResponse('NO_SESSION', 'No active WhatsApp session', 400);
    }

    const owns = await AgentSessionService.validateOwnership(user!.id, session.openwaSessionId);
    if (!owns) {
      return errorResponse('FORBIDDEN', 'Session ownership mismatch', 403);
    }

    const local = await WhatsAppBroadcast.findOne({ batchId }).lean();
    if (local) {
      const queueStatus = bulkSendQueue.getBatchStatus(batchId);
      return successResponse({
        batchId: local.batchId,
        status: local.status,
        total: local.totalMessages,
        sent: local.sent,
        failed: local.failed,
        options: local.options,
        startedAt: local.startedAt,
        finishedAt: local.finishedAt,
        queue: queueStatus,
      });
    }

    const result = await openwa.getBatchStatus(session.openwaSessionId, batchId);
    return successResponse(result);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to fetch batch status';
    return errorResponse('INTERNAL', message, 500);
  }
}
