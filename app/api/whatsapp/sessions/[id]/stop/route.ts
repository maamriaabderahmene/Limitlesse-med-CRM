import { NextRequest } from 'next/server';
import { requireAuth } from '@/lib/utils/roleGuard';
import { successResponse, errorResponse } from '@/lib/utils/apiResponse';
import { openwa } from '@/lib/whatsapp/client';
import { createAuditLog } from '@/lib/audit';
import { AuditAction, TargetType } from '@/types';
import connectDB from '@/lib/db';
import AgentWhatsAppSession from '@/models/AgentWhatsAppSession';

export async function POST(req: NextRequest, { params }: { params: { id: string } }) {
  const { error, user } = await requireAuth();
  if (error) return error;

  try {
    const result = await openwa.stopSession(params.id);

    await connectDB();
    await AgentWhatsAppSession.findOneAndUpdate(
      { openwaSessionId: params.id, agentId: user!.id },
      { $set: { status: 'stopped', connectedAt: null } }
    );

    await createAuditLog({
      actorId: user!.id,
      action: AuditAction.WHATSAPP_SESSION_STOP,
      targetType: TargetType.WHATSAPP_SESSION,
      targetId: params.id,
      payload: {},
    });

    return successResponse(result);
  } catch (err) {
    return errorResponse('INTERNAL', err instanceof Error ? err.message : 'Failed to stop session', 500);
  }
}
