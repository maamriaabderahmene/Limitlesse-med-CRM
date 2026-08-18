import { NextRequest } from 'next/server';
import { z } from 'zod';
import { requireAuth } from '@/lib/utils/roleGuard';
import { successResponse, errorResponse } from '@/lib/utils/apiResponse';
import { AgentSessionService } from '@/lib/services/agent.session.service';
import { openwa } from '@/lib/whatsapp/client';
import { normalizePhone, resolveOpenwaMessageId } from '@/lib/whatsapp/message-utils';
import { AuditAction, TargetType } from '@/types';
import { createAuditLog } from '@/lib/audit';

const deleteMessageSchema = z.object({
  chatId: z.string().min(1),
  messageId: z.string().min(1),
  forEveryone: z.boolean().optional(),
  fromMe: z.boolean().optional(),
  participant: z.string().optional(),
});

export async function POST(req: NextRequest) {
  const { error, user } = await requireAuth();
  if (error) return error;

  try {
    const body = await req.json();
    const parsed = deleteMessageSchema.safeParse(body);
    if (!parsed.success) {
      return errorResponse('VALIDATION_ERROR', 'Invalid request body', 400);
    }

    const { chatId, messageId, forEveryone, fromMe, participant } = parsed.data;

    const session = await AgentSessionService.getLiveStatus(user!.id);
    if (!session || session.status !== 'connected') {
      return errorResponse('NO_SESSION', 'No active WhatsApp session. Please connect first.', 400);
    }

    const owns = await AgentSessionService.validateOwnership(user!.id, session.openwaSessionId);
    if (!owns) {
      return errorResponse('FORBIDDEN', 'Session ownership mismatch', 403);
    }

    const resolvedMessageId = await resolveOpenwaMessageId(messageId, session.openwaSessionId);
    const payload: Record<string, unknown> = {
      chatId: normalizePhone(chatId),
      messageId: resolvedMessageId,
      forEveryone: forEveryone ?? false,
    };
    if (typeof fromMe === 'boolean') payload.fromMe = fromMe;
    if (typeof participant === 'string' && participant) payload.participant = participant;

    await openwa.deleteMessage(session.openwaSessionId, payload);

    await createAuditLog({
      actorId: user!.id,
      action: AuditAction.WHATSAPP_MESSAGE_SEND,
      targetType: TargetType.WHATSAPP_MESSAGE,
      targetId: resolvedMessageId,
      payload: { chatId, messageType: 'delete', forEveryone },
    });

    return successResponse({ success: true });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to delete message';
    return errorResponse('INTERNAL', message, 500);
  }
}
