import { NextRequest } from 'next/server';
import AgentWhatsAppSession from '@/models/AgentWhatsAppSession';
import { requireAuth } from '@/lib/utils/roleGuard';
import { successResponse, errorResponse } from '@/lib/utils/apiResponse';
import { openwa } from '@/lib/whatsapp/client';

export async function GET(req: NextRequest, { params }: { params: { number: string } }) {
  const { error, user } = await requireAuth();
  if (error) return error;

  try {
    const { number } = params;
    if (!number) return errorResponse('VALIDATION_ERROR', 'Number is required', 400);

    const agentSession = await AgentWhatsAppSession.findOne({ agentId: user!.id }).lean();
    if (!agentSession || agentSession.status !== 'connected') {
      return successResponse({ registered: false, checked: false, reason: 'no_session' });
    }

    const cleanNumber = number.replace(/\D/g, '');
    const result = await openwa.checkNumber(agentSession.openwaSessionId, cleanNumber);
    return successResponse(result);
  } catch {
    return errorResponse('INTERNAL', 'Failed to check number', 500);
  }
}
