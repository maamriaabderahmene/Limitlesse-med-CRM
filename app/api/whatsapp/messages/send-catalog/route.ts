import { NextRequest } from 'next/server';
import { z } from 'zod';
import { requireAuth } from '@/lib/utils/roleGuard';
import { successResponse, errorResponse } from '@/lib/utils/apiResponse';
import { AgentSessionService } from '@/lib/services/agent.session.service';
import { openwa } from '@/lib/whatsapp/client';
import { WhatsAppMessageStatus, AuditAction, TargetType } from '@/types';
import { createAuditLog } from '@/lib/audit';

const sendCatalogSchema = z.object({
  chatId: z.string().min(1),
  catalogId: z.string().optional(),
  productSections: z.array(z.object({
    title: z.string(),
    productIds: z.array(z.string()),
  })).optional(),
});

function normalize(chatId: string): string {
  const clean = chatId.replace(/\s/g, '');
  if (clean.includes('@')) return clean;
  const digits = clean.replace(/\D/g, '');
  return digits ? `${digits}@c.us` : clean;
}

export async function POST(req: NextRequest) {
  const { error, user } = await requireAuth();
  if (error) return error;

  try {
    const body = await req.json();
    const parsed = sendCatalogSchema.safeParse(body);
    if (!parsed.success) {
      return errorResponse('VALIDATION_ERROR', 'Invalid request body', 400);
    }

    const { chatId, catalogId, productSections } = parsed.data;

    const session = await AgentSessionService.getLiveStatus(user!.id);
    if (!session || session.status !== 'connected') {
      return errorResponse('NO_SESSION', 'No active WhatsApp session', 400);
    }

    const owns = await AgentSessionService.validateOwnership(user!.id, session.openwaSessionId);
    if (!owns) {
      return errorResponse('FORBIDDEN', 'Session ownership mismatch', 403);
    }

    const payload: Record<string, unknown> = {
      chatId: normalize(chatId),
    };
    if (catalogId) payload.catalogId = catalogId;
    if (productSections) payload.productSections = productSections;

    const result = await openwa.sendCatalog(session.openwaSessionId, payload);
    const resolvedId = (result?.messageId || result?.id) as string | undefined;

    await AgentSessionService.logMessage({
      agentId: user!.id,
      sessionId: session.openwaSessionId,
      recipientType: 'client',
      recipientId: chatId,
      recipientPhone: chatId,
      templateName: null,
      templateId: null,
      messageBody: catalogId ? `Catalog: ${catalogId}` : 'Catalog',
      status: WhatsAppMessageStatus.SENT,
      ...(resolvedId ? { openwaMessageId: resolvedId } : {}),
    });

    await createAuditLog({
      actorId: user!.id,
      action: AuditAction.WHATSAPP_MESSAGE_SEND,
      targetType: TargetType.WHATSAPP_MESSAGE,
      targetId: resolvedId || 'unknown',
      payload: { chatId, messageType: 'catalog', catalogId },
    });

    return successResponse({ success: true, messageId: resolvedId });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to send catalog';
    return errorResponse('INTERNAL', message, 500);
  }
}
