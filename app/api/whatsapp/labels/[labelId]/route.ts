import { NextRequest } from 'next/server';
import { requireAuth } from '@/lib/utils/roleGuard';
import { successResponse, errorResponse } from '@/lib/utils/apiResponse';
import { openwa } from '@/lib/whatsapp/client';
import { AgentSessionService } from '@/lib/services/agent.session.service';

export async function GET(_req: NextRequest, { params }: { params: { labelId: string } }) {
  const { error, user } = await requireAuth();
  if (error) return error;

  try {
    const session = await AgentSessionService.getLiveStatus(user!.id);
    if (!session) return errorResponse('NO_SESSION', 'No WhatsApp session found', 400);

    const label = await openwa.getLabel(session.openwaSessionId, params.labelId);
    return successResponse(label);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to load label';
    return errorResponse('INTERNAL', message, 500);
  }
}
