import { NextRequest } from 'next/server';
import { requireAuth } from '@/lib/utils/roleGuard';
import { successResponse, errorResponse } from '@/lib/utils/apiResponse';
import { openwa } from '@/lib/whatsapp/client';
import { AgentSessionService } from '@/lib/services/agent.session.service';

export async function GET(_req: NextRequest, { params }: { params: { chatId: string } }) {
  const { error, user } = await requireAuth();
  if (error) return error;

  try {
    const session = await AgentSessionService.getLiveStatus(user!.id);
    if (!session) return errorResponse('NO_SESSION', 'No WhatsApp session found', 400);

    const labels = await openwa.getChatLabels(session.openwaSessionId, params.chatId);
    return successResponse(labels);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to load chat labels';
    return errorResponse('INTERNAL', message, 500);
  }
}

export async function POST(req: NextRequest, { params }: { params: { chatId: string } }) {
  const { error, user } = await requireAuth();
  if (error) return error;

  try {
    const body = await req.json();
    const session = await AgentSessionService.getLiveStatus(user!.id);
    if (!session) return errorResponse('NO_SESSION', 'No WhatsApp session found', 400);

    const result = await openwa.addLabelToChat(session.openwaSessionId, params.chatId, body);
    return successResponse(result, undefined, 201);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to add label';
    return errorResponse('INTERNAL', message, 500);
  }
}

export async function DELETE(_req: NextRequest, { params }: { params: { chatId: string } }) {
  const { error, user } = await requireAuth();
  if (error) return error;

  try {
    const { searchParams } = new URL(_req.url || 'http://localhost');
    const labelId = searchParams.get('labelId');
    if (!labelId) return errorResponse('VALIDATION_ERROR', 'labelId query param is required', 400);

    const session = await AgentSessionService.getLiveStatus(user!.id);
    if (!session) return errorResponse('NO_SESSION', 'No WhatsApp session found', 400);

    const result = await openwa.removeLabelFromChat(session.openwaSessionId, params.chatId, labelId);
    return successResponse(result);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to remove label';
    return errorResponse('INTERNAL', message, 500);
  }
}
