import { NextRequest } from 'next/server';
import { requireAuth } from '@/lib/utils/roleGuard';
import { successResponse, errorResponse } from '@/lib/utils/apiResponse';
import { openwa } from '@/lib/whatsapp/client';
import { AgentSessionService } from '@/lib/services/agent.session.service';

export async function POST(req: NextRequest) {
  const { error, user } = await requireAuth();
  if (error) return error;

  try {
    const body = await req.json();
    if (!body.url) return errorResponse('VALIDATION_ERROR', 'url is required', 400);

    const session = await AgentSessionService.getLiveStatus(user!.id);
    if (!session) return errorResponse('NO_SESSION', 'No WhatsApp session found', 400);

    const result = await openwa.sendImageStatus(session.openwaSessionId, {
      url: body.url,
      caption: body.caption,
    });
    return successResponse(result, undefined, 201);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to send image status';
    return errorResponse('INTERNAL', message, 500);
  }
}
