import { NextRequest } from 'next/server';
import { requireAuth } from '@/lib/utils/roleGuard';
import { successResponse, errorResponse } from '@/lib/utils/apiResponse';
import { openwa } from '@/lib/whatsapp/client';
import { AgentSessionService } from '@/lib/services/agent.session.service';

export async function GET(_req: NextRequest, { params }: { params: { id: string } }) {
  const { error, user } = await requireAuth();
  if (error) return error;

  try {
    const session = await AgentSessionService.getLiveStatus(user!.id);
    if (!session) return errorResponse('NO_SESSION', 'No WhatsApp session found', 400);

    const template = await openwa.getTemplate(session.openwaSessionId, params.id);
    return successResponse(template);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to load template';
    return errorResponse('INTERNAL', message, 500);
  }
}

export async function PUT(req: NextRequest, { params }: { params: { id: string } }) {
  const { error, user } = await requireAuth();
  if (error) return error;

  try {
    const body = await req.json();
    const session = await AgentSessionService.getLiveStatus(user!.id);
    if (!session) return errorResponse('NO_SESSION', 'No WhatsApp session found', 400);

    const template = await openwa.updateTemplate(session.openwaSessionId, params.id, {
      name: body.name,
      body: body.body,
      header: body.header,
      footer: body.footer,
    });
    return successResponse(template);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to update template';
    return errorResponse('INTERNAL', message, 500);
  }
}

export async function DELETE(_req: NextRequest, { params }: { params: { id: string } }) {
  const { error, user } = await requireAuth();
  if (error) return error;

  try {
    const session = await AgentSessionService.getLiveStatus(user!.id);
    if (!session) return errorResponse('NO_SESSION', 'No WhatsApp session found', 400);

    await openwa.deleteTemplate(session.openwaSessionId, params.id);
    return successResponse({ message: 'Template deleted' });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to delete template';
    return errorResponse('INTERNAL', message, 500);
  }
}
