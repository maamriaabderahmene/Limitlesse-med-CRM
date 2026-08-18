import { NextRequest } from 'next/server';
import { requireAuth } from '@/lib/utils/roleGuard';
import { successResponse, errorResponse } from '@/lib/utils/apiResponse';
import { openwa } from '@/lib/whatsapp/client';
import { createAuditLog } from '@/lib/audit';
import { AuditAction, TargetType } from '@/types';

export async function POST(req: NextRequest, { params }: { params: { id: string } }) {
  const { error, user } = await requireAuth();
  if (error) return error;

  try {
    const result = await openwa.forceKillSession(params.id);

    await createAuditLog({
      actorId: user!.id,
      action: AuditAction.WHATSAPP_SESSION_STOP,
      targetType: TargetType.WHATSAPP_SESSION,
      targetId: params.id,
      payload: { forceKill: true },
    });

    return successResponse(result);
  } catch (err) {
    return errorResponse('INTERNAL', err instanceof Error ? err.message : 'Failed to force kill session', 500);
  }
}
