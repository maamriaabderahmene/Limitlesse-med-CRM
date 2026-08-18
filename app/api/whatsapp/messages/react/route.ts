import { NextRequest } from 'next/server';
import { z } from 'zod';
import { requireAuth } from '@/lib/utils/roleGuard';
import { successResponse, errorResponse } from '@/lib/utils/apiResponse';
import { AgentSessionService } from '@/lib/services/agent.session.service';
import { openwa } from '@/lib/whatsapp/client';
import { normalizePhone, resolveOpenwaMessageId } from '@/lib/whatsapp/message-utils';
import { WhatsAppMessageStatus, AuditAction, TargetType } from '@/types';
import { createAuditLog } from '@/lib/audit';

const reactSchema = z.object({
  chatId: z.string().min(1),
  messageId: z.string().min(1),
  emoji: z.string().min(1).max(10),
  fromMe: z.boolean().optional(),
  participant: z.string().optional(),
});

export async function POST(req: NextRequest) {
  const { error, user } = await requireAuth();
  if (error) return error;

  try {
    const body = await req.json();
    const parsed = reactSchema.safeParse(body);
    if (!parsed.success) {
      return errorResponse('VALIDATION_ERROR', 'Invalid request body', 400);
    }

    const { chatId, messageId, emoji, fromMe, participant } = parsed.data;

    const session = await AgentSessionService.getLiveStatus(user!.id);
    if (!session || session.status !== 'connected') {
      return errorResponse('NO_SESSION', 'No active WhatsApp session. Please connect first.', 400);
    }

    const owns = await AgentSessionService.validateOwnership(user!.id, session.openwaSessionId);
    if (!owns) {
      return errorResponse('FORBIDDEN', 'Session ownership mismatch', 403);
    }

    const resolvedMessageId = await resolveOpenwaMessageId(messageId, session.openwaSessionId);
    const payload: Record<string, unknown> = { chatId: normalizePhone(chatId), messageId: resolvedMessageId, emoji };
    if (typeof fromMe === 'boolean') payload.fromMe = fromMe;
    if (typeof participant === 'string' && participant) payload.participant = participant;
    const result = await openwa.reactToMessage(session.openwaSessionId, payload);
    const resolvedId = (result?.messageId || result?.id) as string | undefined;

    await AgentSessionService.logMessage({
      agentId: user!.id,
      sessionId: session.openwaSessionId,
      recipientType: 'client',
      recipientId: chatId,
      recipientPhone: chatId,
      templateName: null,
      templateId: null,
      messageBody: `Reacted with ${emoji}`,
      status: WhatsAppMessageStatus.SENT,
      ...(resolvedId ? { openwaMessageId: resolvedId } : {}),
    });

    await createAuditLog({
      actorId: user!.id,
      action: AuditAction.WHATSAPP_MESSAGE_SEND,
      targetType: TargetType.WHATSAPP_MESSAGE,
      targetId: resolvedId || messageId,
      payload: { chatId, messageType: 'reaction', emoji },
    });

    return successResponse({ success: true, messageId: resolvedId });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to react';
    return errorResponse('INTERNAL', message, 500);
  }
}
