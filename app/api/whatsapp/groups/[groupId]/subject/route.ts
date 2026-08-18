import { NextRequest } from 'next/server';
import connectDB from '@/lib/db';
import WhatsAppGroup from '@/models/WhatsAppGroup';
import AgentWhatsAppSession from '@/models/AgentWhatsAppSession';
import { requireAuth } from '@/lib/utils/roleGuard';
import { successResponse, errorResponse } from '@/lib/utils/apiResponse';
import { openwa } from '@/lib/whatsapp/client';

export async function PUT(req: NextRequest, { params }: { params: { groupId: string } }) {
  const { error, user } = await requireAuth();
  if (error) return error;

  try {
    await connectDB();
    const { groupId } = params;
    const body = await req.json().catch(() => ({}));
    const { subject } = body;

    if (!subject) {
      return errorResponse('VALIDATION_ERROR', 'subject is required', 400);
    }

    const localGroup = await WhatsAppGroup.findById(groupId).lean();
    if (!localGroup) return errorResponse('NOT_FOUND', 'Group not found', 404);

    const agentSession = await AgentWhatsAppSession.findOne({ agentId: user!.id }).lean();
    if (!agentSession || agentSession.status !== 'connected') {
      return errorResponse('NO_SESSION', 'WhatsApp session not connected', 400);
    }

    const result = await openwa.changeGroupSubject(agentSession.openwaSessionId, localGroup.openwaId, { subject });

    await WhatsAppGroup.findByIdAndUpdate(groupId, { $set: { subject, name: subject } });

    return successResponse(result);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to change subject';
    return errorResponse('INTERNAL', message, 500);
  }
}
