import { NextRequest } from 'next/server';
import { requireAuth } from '@/lib/utils/roleGuard';
import { successResponse, errorResponse } from '@/lib/utils/apiResponse';
import { AgentSessionService } from '@/lib/services/agent.session.service';
import { openwa } from '@/lib/whatsapp/client';
import connectDB from '@/lib/db';
import WhatsAppBroadcast from '@/models/WhatsAppBroadcast';
import { bulkSendQueue } from '@/lib/services/bulk-queue';

export async function POST(req: NextRequest, { params }: { params: Promise<{ batchId: string }> }) {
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

    await WhatsAppBroadcast.findOneAndUpdate(
      { batchId },
      { status: 'CANCELLED', finishedAt: new Date() }
    );

    await bulkSendQueue.cancel(batchId);

    const result = await openwa.cancelBatch(session.openwaSessionId, batchId);

    return successResponse({ success: true, ...result });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to cancel batch';
    return errorResponse('INTERNAL', message, 500);
  }
}
