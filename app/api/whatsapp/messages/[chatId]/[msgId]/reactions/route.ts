import { NextRequest } from 'next/server';
import { requireAuth } from '@/lib/utils/roleGuard';
import { successResponse, errorResponse } from '@/lib/utils/apiResponse';
import { AgentSessionService } from '@/lib/services/agent.session.service';
import { openwa } from '@/lib/whatsapp/client';

export async function GET(req: NextRequest, { params }: { params: Promise<{ chatId: string; msgId: string }> }) {
  const { error, user } = await requireAuth();
  if (error) return error;

  try {
    const { chatId, msgId } = await params;

    const session = await AgentSessionService.getLiveStatus(user!.id);
    if (!session || session.status !== 'connected') {
      return errorResponse('NO_SESSION', 'No active WhatsApp session', 400);
    }

    const owns = await AgentSessionService.validateOwnership(user!.id, session.openwaSessionId);
    if (!owns) {
      return errorResponse('FORBIDDEN', 'Session ownership mismatch', 403);
    }

    const result = await openwa.getMessageReactions(
      session.openwaSessionId,
      decodeURIComponent(chatId),
      msgId
    );

    return successResponse(result);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to fetch reactions';
    return errorResponse('INTERNAL', message, 500);
  }
}
