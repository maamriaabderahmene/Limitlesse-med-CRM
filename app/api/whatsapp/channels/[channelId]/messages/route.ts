import { NextRequest } from 'next/server';
import { requireAuth } from '@/lib/utils/roleGuard';
import { successResponse, errorResponse } from '@/lib/utils/apiResponse';
import { openwa } from '@/lib/whatsapp/client';
import { AgentSessionService } from '@/lib/services/agent.session.service';

export async function GET(req: NextRequest, { params }: { params: { channelId: string } }) {
  const { error, user } = await requireAuth();
  if (error) return error;

  try {
    const session = await AgentSessionService.getLiveStatus(user!.id);
    if (!session) return errorResponse('NO_SESSION', 'No WhatsApp session found', 400);

    const queryParams: Record<string, string> = {};
    const page = req.nextUrl.searchParams.get('page');
    const limit = req.nextUrl.searchParams.get('limit');
    if (page) queryParams.page = page;
    if (limit) queryParams.limit = limit;

    const messages = await openwa.getChannelMessages(session.openwaSessionId, params.channelId, queryParams);
    return successResponse(messages);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to load channel messages';
    return errorResponse('INTERNAL', message, 500);
  }
}
