import { NextRequest } from 'next/server';
import { requireAuth } from '@/lib/utils/roleGuard';
import { successResponse, errorResponse } from '@/lib/utils/apiResponse';
import connectDB from '@/lib/db';
import WhatsAppSession from '@/models/WhatsAppSession';
import { openwa } from '@/lib/whatsapp/client';
import { createAuditLog } from '@/lib/audit';
import { AuditAction, TargetType } from '@/types';

export async function GET(req: NextRequest, { params }: { params: { id: string } }) {
  const { error } = await requireAuth();
  if (error) return error;

  try {
    const session = await openwa.getSession(params.id);
    return successResponse(session);
  } catch (err) {
    return errorResponse('INTERNAL', err instanceof Error ? err.message : 'Failed to get session', 500);
  }
}

export async function DELETE(req: NextRequest, { params }: { params: { id: string } }) {
  const { error, user } = await requireAuth();
  if (error) return error;

  try {
    await openwa.deleteSession(params.id);

    await connectDB();
    await WhatsAppSession.deleteOne({ openwaId: params.id });

    await createAuditLog({
      actorId: user!.id,
      action: AuditAction.WHATSAPP_SESSION_DELETE,
      targetType: TargetType.WHATSAPP_SESSION,
      targetId: params.id,
      payload: {},
    });

    return successResponse({ message: 'Session deleted' });
  } catch (err) {
    return errorResponse('INTERNAL', err instanceof Error ? err.message : 'Failed to delete session', 500);
  }
}
