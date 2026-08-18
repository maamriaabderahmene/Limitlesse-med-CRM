import { NextRequest } from 'next/server';
import { requireAuth } from '@/lib/utils/roleGuard';
import { successResponse, errorResponse } from '@/lib/utils/apiResponse';
import { AgentSessionService } from '@/lib/services/agent.session.service';
import { ContactService } from '@/lib/services/openwa.contacts';

export async function GET(req: NextRequest) {
  const { error, user } = await requireAuth();
  if (error) return error;

  try {
    const phone = req.nextUrl.searchParams.get('phone');
    if (!phone) {
      return errorResponse('VALIDATION_ERROR', 'phone parameter is required', 400);
    }

    const session = await AgentSessionService.getLiveStatus(user!.id);
    if (!session || session.status !== 'connected') {
      return successResponse({ registered: false, checked: false, reason: 'no_session' });
    }

    const result = await ContactService.checkWhatsApp(session.openwaSessionId, phone);
    return successResponse(result);
  } catch {
    return errorResponse('INTERNAL', 'Failed to check WhatsApp status', 500);
  }
}
