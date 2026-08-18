import { NextRequest } from 'next/server';
import { z } from 'zod';
import { requireAuth } from '@/lib/utils/roleGuard';
import { successResponse, errorResponse } from '@/lib/utils/apiResponse';
import { AgentSessionService } from '@/lib/services/agent.session.service';
import { openwa } from '@/lib/whatsapp/client';
import { normalizePhone, resolveOpenwaMessageId } from '@/lib/whatsapp/message-utils';
import { WhatsAppMessageStatus, AuditAction, TargetType } from '@/types';
import { createAuditLog } from '@/lib/audit';

const replySchema = z.object({
  chatId: z.string().min(1),
  quotedMessageId: z.string().min(1),
  text: z.string().min(1).max(65536),
  fromMe: z.boolean().optional(),
  participant: z.string().optional(),
});

export async function POST(req: NextRequest) {
  const { error, user } = await requireAuth();
  if (error) return error;

  try {
    const body = await req.json();
    const parsed = replySchema.safeParse(body);
    if (!parsed.success) {
      return errorResponse('VALIDATION_ERROR', 'Invalid request body', 400);
    }

    const { chatId, quotedMessageId, text, fromMe, participant } = parsed.data;

    const session = await AgentSessionService.getLiveStatus(user!.id);
    if (!session || session.status !== 'connected') {
      return errorResponse('NO_SESSION', 'No active WhatsApp session', 400);
    }

    const owns = await AgentSessionService.validateOwnership(user!.id, session.openwaSessionId);
    if (!owns) {
      return errorResponse('FORBIDDEN', 'Session ownership mismatch', 403);
    }

    const normalizedChatId = normalizePhone(chatId);
    // Resolve the quoted message ID - the frontend sends Mongo _id but Baileys needs openwaMessageId
    const resolvedQuotedId = await resolveOpenwaMessageId(quotedMessageId);
    let result: unknown;
    let usedFallback = false;

    try {
      // Try native OpenWA reply (requires the quoted message to be in Baileys store)
      const payload: Record<string, unknown> = {
        chatId: normalizedChatId,
        quotedMessageId: resolvedQuotedId,
        text,
      };
      if (typeof fromMe === 'boolean') payload.fromMe = fromMe;
      if (typeof participant === 'string' && participant) payload.participant = participant;

      result = await openwa.replyMessage(session.openwaSessionId, payload);
    } catch (replyErr) {
      // Baileys often can't find the quoted message in its store (especially
      // for history-fetched or older messages). Fall back to sending a plain
      // text message — the reply context is lost but the message still sends.
      console.warn('[Reply] Native reply failed, falling back to sendText:', replyErr instanceof Error ? replyErr.message : replyErr);

      try {
        result = await openwa.sendText(session.openwaSessionId, {
          chatId: normalizedChatId,
          text,
        });
        usedFallback = true;
      } catch (fallbackErr) {
        const msg = fallbackErr instanceof Error ? fallbackErr.message : 'Failed to send reply';
        return errorResponse('REPLY_FAILED', msg, 500);
      }
    }

    const resolvedId = ((result as Record<string, unknown>)?.messageId || (result as Record<string, unknown>)?.id) as string | undefined;

    await AgentSessionService.logMessage({
      sessionId: session.openwaSessionId,
      agentId: user!.id,
      recipientType: 'client',
      recipientId: chatId,
      recipientPhone: chatId,
      templateName: null,
      templateId: null,
      messageBody: text,
      status: WhatsAppMessageStatus.SENT,
      ...(resolvedId ? { openwaMessageId: resolvedId } : {}),
    });

    await createAuditLog({
      actorId: user!.id,
      action: AuditAction.WHATSAPP_MESSAGE_SEND,
      targetType: TargetType.WHATSAPP_MESSAGE,
      targetId: resolvedId || 'unknown',
      payload: { chatId, messageType: usedFallback ? 'reply-fallback' : 'reply', quotedMessageId },
    });

    return successResponse({ success: true, messageId: resolvedId, fallback: usedFallback });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to reply';
    return errorResponse('INTERNAL', message, 500);
  }
}
