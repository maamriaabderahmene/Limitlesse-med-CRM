import { NextRequest } from 'next/server';
import { requireAuth } from '@/lib/utils/roleGuard';
import { successResponse, errorResponse } from '@/lib/utils/apiResponse';
import { AgentSessionService } from '@/lib/services/agent.session.service';
import { openwa } from '@/lib/services/openwa.client';

export async function GET(req: NextRequest) {
  const { error, user } = await requireAuth();
  if (error) return error;

  const session = await AgentSessionService.getLiveStatus(user!.id);
  if (!session || session.status !== 'connected') {
    return errorResponse('NO_SESSION', 'No active session', 400);
  }

  try {
    const limit = Math.min(parseInt(req.nextUrl.searchParams.get('limit') || '50'), 100);
    const offset = parseInt(req.nextUrl.searchParams.get('offset') || '0');
    const chats = await openwa.get(`/sessions/${session.openwaSessionId}/chats?limit=${limit}&offset=${offset}`);
    return successResponse(chats);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to fetch chats';
    return errorResponse('CHATS_FAILED', message, 500);
  }
}
