import { NextRequest } from 'next/server';
import { requireAuth } from '@/lib/utils/roleGuard';
import { successResponse, errorResponse } from '@/lib/utils/apiResponse';
import { AgentSessionService } from '@/lib/services/agent.session.service';
import { handleBulkCampaign } from '@/lib/workflows/bulk-campaign';
import { createAuditLog } from '@/lib/audit';
import { AuditAction, TargetType } from '@/types';

interface CampaignRecipient {
  phone: string;
  vars?: Record<string, string>;
}

export async function POST(req: NextRequest) {
  const { error, user } = await requireAuth();
  if (error) return error;

  try {
    const body = await req.json();
    const { recipients, templateName } = body as {
      recipients?: CampaignRecipient[];
      templateName?: string;
    };

    if (!Array.isArray(recipients) || recipients.length === 0) {
      return errorResponse('VALIDATION_ERROR', 'recipients array is required', 400);
    }
    if (!templateName) {
      return errorResponse('VALIDATION_ERROR', 'templateName is required', 400);
    }

    const session = await AgentSessionService.getLiveStatus(user!.id);
    if (!session || session.status !== 'connected') {
      return errorResponse('NO_SESSION', 'No active WhatsApp session', 400);
    }

    const result = await handleBulkCampaign(
      session.openwaSessionId,
      recipients.map((r) => ({ phone: r.phone, vars: r.vars ?? {} })),
      templateName
    );

    await createAuditLog({
      actorId: user!.id,
      action: AuditAction.WHATSAPP_MESSAGE_SEND,
      targetType: TargetType.WHATSAPP_MESSAGE,
      targetId: (result as { batchId?: string }).batchId || 'unknown',
      payload: { type: 'campaign-launch', templateName, recipientCount: recipients.length },
    });

    return successResponse(result);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Campaign launch failed';
    return errorResponse('INTERNAL', message, 500);
  }
}
