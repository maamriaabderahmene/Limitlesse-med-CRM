import { NextRequest } from 'next/server';
import { z } from 'zod';
import { requireAuth } from '@/lib/utils/roleGuard';
import { successResponse, errorResponse } from '@/lib/utils/apiResponse';
import { AgentSessionService } from '@/lib/services/agent.session.service';
import { openwa } from '@/lib/whatsapp/client';
import { normalizePhone, resolveOpenwaMessageId } from '@/lib/whatsapp/message-utils';
import { WhatsAppMessageStatus, AuditAction, TargetType } from '@/types';
import { createAuditLog } from '@/lib/audit';
import connectDB from '@/lib/db';
import WhatsAppMessage from '@/models/WhatsAppMessage';
import WhatsAppConversation from '@/models/WhatsAppConversation';
import AgentWhatsAppSession from '@/models/AgentWhatsAppSession';

const sendTextSchema = z.object({
  chatId: z.string().min(1),
  text: z.string().min(1).max(65536),
  quotedMessageId: z.string().optional(),
});

export async function POST(req: NextRequest) {
  const { error, user } = await requireAuth();
  if (error) return error;

  try {
    const body = await req.json();
    const parsed = sendTextSchema.safeParse(body);
    if (!parsed.success) {
      return errorResponse('VALIDATION_ERROR', 'Invalid request body', 400);
    }

    const { chatId, text, quotedMessageId } = parsed.data;

    const session = await AgentSessionService.getLiveStatus(user!.id);
    if (!session || session.status !== 'connected') {
      return errorResponse('NO_SESSION', 'No active WhatsApp session', 400);
    }

    const owns = await AgentSessionService.validateOwnership(user!.id, session.openwaSessionId);
    if (!owns) {
      return errorResponse('FORBIDDEN', 'Session ownership mismatch', 403);
    }

    const payload: Record<string, unknown> = {
      chatId: normalizePhone(chatId),
      text,
    };
    if (quotedMessageId) {
      payload.quotedMessageId = await resolveOpenwaMessageId(quotedMessageId);
    }

    const result = await openwa.sendText(session.openwaSessionId, payload);
    const resolvedId = (result?.messageId || result?.id) as string | undefined;

    await connectDB();
    const dbSession = await AgentWhatsAppSession.findOne({ agentId: user!.id }).lean();

    if (dbSession) {
      const conversation = await WhatsAppConversation.findOneAndUpdate(
        { sessionId: dbSession._id, chatId },
        {
          $set: {
            lastMessage: { text, timestamp: new Date(), fromMe: true },
            lastActivityAt: new Date(),
            status: 'active',
          },
          $setOnInsert: { name: chatId.split('@')[0] || chatId },
        },
        { upsert: true, new: true }
      );

      await WhatsAppMessage.create({
        conversationId: conversation._id,
        sessionId: dbSession._id,
        chatId,
        fromMe: true,
        body: text,
        messageType: 'text',
        status: 'sent',
        openwaMessageId: resolvedId || null,
        timestamp: new Date(),
      });
    }

    await AgentSessionService.logMessage({
      agentId: user!.id,
      sessionId: session.openwaSessionId,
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
      payload: { chatId, messageType: 'text' },
    });

    return successResponse({ success: true, messageId: resolvedId });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to send text message';
    return errorResponse('INTERNAL', message, 500);
  }
}
