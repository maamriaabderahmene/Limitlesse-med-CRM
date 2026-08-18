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
    if (!body.text) return errorResponse('VALIDATION_ERROR', 'text is required', 400);

    const session = await AgentSessionService.getLiveStatus(user!.id);
    if (!session) return errorResponse('NO_SESSION', 'No WhatsApp session found', 400);

    const payload: Record<string, unknown> = { text: body.text };
    if (body.backgroundColor) payload.backgroundColor = body.backgroundColor;
    if (body.font != null) payload.font = body.font;

    const result = await openwa.sendTextStatus(session.openwaSessionId, payload);
    return successResponse(result, undefined, 201);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to send text status';
    return errorResponse('INTERNAL', message, 500);
  }
}
