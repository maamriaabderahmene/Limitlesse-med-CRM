import { NextRequest } from 'next/server';
import { z } from 'zod';
import { requireAuth } from '@/lib/utils/roleGuard';
import { successResponse, errorResponse } from '@/lib/utils/apiResponse';
import { AgentSessionService } from '@/lib/services/agent.session.service';
import { openwa } from '@/lib/whatsapp/client';
import { normalizePhone, resolveOpenwaMessageId } from '@/lib/whatsapp/message-utils';
import connectDB from '@/lib/db';
import WhatsAppMessage from '@/models/WhatsAppMessage';
import { WhatsAppMessageStatus, AuditAction, TargetType } from '@/types';
import { createAuditLog } from '@/lib/audit';

const forwardSchema = z.object({
  fromChatId: z.string().min(1),
  toChatId: z.string().min(1),
  messageId: z.string().min(1),
  fromMe: z.boolean().optional(),
  participant: z.string().optional(),
  messageType: z.string().optional(),
  body: z.string().optional(),
  mediaUrl: z.string().optional(),
  mediaCaption: z.string().optional(),
  fileName: z.string().optional(),
});

export async function POST(req: NextRequest) {
  const { error, user } = await requireAuth();
  if (error) return error;

  try {
    const body = await req.json();
    const parsed = forwardSchema.safeParse(body);
    if (!parsed.success) {
      return errorResponse('VALIDATION_ERROR', 'Invalid request body', 400);
    }

    const {
      fromChatId, toChatId, messageId, fromMe, participant,
      messageType, mediaUrl, mediaCaption, fileName,
    } = parsed.data;

    const session = await AgentSessionService.getLiveStatus(user!.id);
    if (!session || session.status !== 'connected') {
      return errorResponse('NO_SESSION', 'No active WhatsApp session', 400);
    }

    const owns = await AgentSessionService.validateOwnership(user!.id, session.openwaSessionId);
    if (!owns) {
      return errorResponse('FORBIDDEN', 'Session ownership mismatch', 403);
    }

    const normalizedTo = normalizePhone(toChatId);
    const normalizedFrom = normalizePhone(fromChatId);

    // Resolve the message ID - frontend sends Mongo _id but Baileys needs openwaMessageId
    const resolvedMessageId = await resolveOpenwaMessageId(messageId);

    // Look up message content from DB for fallback re-send
    await connectDB();
    const dbMsg = await WhatsAppMessage.findOne({
      $or: [{ openwaMessageId: resolvedMessageId }, { _id: messageId.match(/^[0-9a-fA-F]{24}$/) ? messageId : undefined }].filter(Boolean)
    }).lean() as Record<string, unknown> | null;

    // Use DB content or request body for fallback
    const fwdBody = (body as string) || (dbMsg?.body as string) || '';
    const fwdMediaUrl = mediaUrl || (dbMsg?.mediaUrl as string) || '';
    const fwdMediaCaption = mediaCaption || (dbMsg?.mediaCaption as string) || '';
    const fwdFileName = fileName || (dbMsg?.fileName as string) || '';
    const fwdMessageType = (messageType || (dbMsg?.messageType as string) || 'text').toLowerCase();

    let result: unknown;
    try {
      // Try native OpenWA forward first
      result = await openwa.forwardMessage(session.openwaSessionId, {
        fromChatId: normalizedFrom,
        toChatId: normalizedTo,
        messageId: resolvedMessageId,
        ...(typeof fromMe === 'boolean' ? { fromMe } : {}),
        ...(typeof participant === 'string' && participant ? { participant } : {}),
      });
    } catch (fwdErr) {
      // Baileys often can't find the original message in its store (especially
      // for history-fetched messages). Fall back to re-sending the content
      // to the destination chat — same visible result for the recipient.
      try {
        if (fwdMessageType === 'image' && fwdMediaUrl) {
          result = await openwa.sendImage(session.openwaSessionId, {
            chatId: normalizedTo,
            url: fwdMediaUrl,
            ...(fwdMediaCaption || fwdBody ? { caption: fwdMediaCaption || fwdBody } : {}),
          });
        } else if (fwdMessageType === 'video' && fwdMediaUrl) {
          result = await openwa.sendVideo(session.openwaSessionId, {
            chatId: normalizedTo,
            url: fwdMediaUrl,
            ...(fwdMediaCaption || fwdBody ? { caption: fwdMediaCaption || fwdBody } : {}),
          });
        } else if (fwdMessageType === 'audio' && fwdMediaUrl) {
          result = await openwa.sendAudio(session.openwaSessionId, {
            chatId: normalizedTo,
            url: fwdMediaUrl,
            ptt: false,
          });
        } else if (fwdMessageType === 'document' && fwdMediaUrl) {
          result = await openwa.sendDocument(session.openwaSessionId, {
            chatId: normalizedTo,
            url: fwdMediaUrl,
            filename: fwdFileName || 'document',
            ...(fwdMediaCaption || fwdBody ? { caption: fwdMediaCaption || fwdBody } : {}),
          });
        } else if (fwdBody) {
          result = await openwa.sendText(session.openwaSessionId, {
            chatId: normalizedTo,
            text: fwdBody,
          });
        } else {
          const fwdMsg = fwdErr instanceof Error ? fwdErr.message : 'Failed to forward message';
          return errorResponse('FORWARD_FAILED', fwdMsg, 500);
        }
      } catch (fallbackErr) {
        const msg = fallbackErr instanceof Error ? fallbackErr.message : 'Failed to forward message';
        return errorResponse('FORWARD_FAILED', msg, 500);
      }
    }

    const resolvedId = ((result as Record<string, unknown>)?.messageId || (result as Record<string, unknown>)?.id) as string | undefined;

    await AgentSessionService.logMessage({
      agentId: user!.id,
      sessionId: session.openwaSessionId,
      recipientType: 'client',
      recipientId: toChatId,
      recipientPhone: toChatId,
      templateName: null,
      templateId: null,
      messageBody: `Forwarded from ${fromChatId}`,
      status: WhatsAppMessageStatus.SENT,
      ...(resolvedId ? { openwaMessageId: resolvedId } : {}),
    });

    await createAuditLog({
      actorId: user!.id,
      action: AuditAction.WHATSAPP_MESSAGE_SEND,
      targetType: TargetType.WHATSAPP_MESSAGE,
      targetId: resolvedId || 'unknown',
      payload: { fromChatId, toChatId, messageType: 'forward' },
    });

    return successResponse({ success: true, messageId: resolvedId });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to forward message';
    return errorResponse('INTERNAL', message, 500);
  }
}
