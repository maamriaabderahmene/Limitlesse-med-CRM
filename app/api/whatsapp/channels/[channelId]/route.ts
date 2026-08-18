import { NextRequest } from 'next/server';
import { requireAuth } from '@/lib/utils/roleGuard';
import { successResponse, errorResponse } from '@/lib/utils/apiResponse';
import { openwa } from '@/lib/whatsapp/client';
import { AgentSessionService } from '@/lib/services/agent.session.service';

export async function GET(_req: NextRequest, { params }: { params: { channelId: string } }) {
  const { error, user } = await requireAuth();
  if (error) return error;

  try {
    const session = await AgentSessionService.getLiveStatus(user!.id);
    if (!session) return errorResponse('NO_SESSION', 'No WhatsApp session found', 400);

    const channel = await openwa.getChannel(session.openwaSessionId, params.channelId);
    return successResponse(channel);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to load channel';
    return errorResponse('INTERNAL', message, 500);
  }
}

export async function DELETE(_req: NextRequest, { params }: { params: { channelId: string } }) {
  const { error, user } = await requireAuth();
  if (error) return error;

  try {
    const session = await AgentSessionService.getLiveStatus(user!.id);
    if (!session) return errorResponse('NO_SESSION', 'No WhatsApp session found', 400);

    const result = await openwa.unsubscribeChannel(session.openwaSessionId, params.channelId);
    return successResponse(result);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to unsubscribe from channel';
    return errorResponse('INTERNAL', message, 500);
  }
}
