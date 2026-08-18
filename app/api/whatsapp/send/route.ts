import { NextRequest } from 'next/server';
import { z } from 'zod';
import { requireAuth } from '@/lib/utils/roleGuard';
import { successResponse, errorResponse } from '@/lib/utils/apiResponse';
import connectDB from '@/lib/db';
import WhatsAppMessage from '@/models/WhatsAppMessage';
import WhatsAppConversation from '@/models/WhatsAppConversation';
import AgentWhatsAppSession from '@/models/AgentWhatsAppSession';
import { AgentSessionService } from '@/lib/services/agent.session.service';
import { MessageService, TextOptions, MediaOptions } from '@/lib/services/openwa.messages';
import { normalizePhone } from '@/lib/whatsapp/message-utils';
import { WhatsAppMessageStatus, AuditAction, TargetType } from '@/types';
import { createAuditLog } from '@/lib/audit';

const sendTextBody = z.object({
  type: z.literal('text'),
  to: z.string().min(1),
  text: z.string().min(1).max(65536),
  quotedMessageId: z.string().optional(),
  linkPreview: z.boolean().optional(),
  mentions: z.array(z.string()).optional(),
});

const sendTemplateBody = z.object({
  type: z.literal('template'),
  to: z.string().min(1),
  templateName: z.string().min(1),
  vars: z.record(z.string()).optional(),
});

const sendImageBody = z.object({
  type: z.literal('image'),
  to: z.string().min(1),
  mediaUrl: z.string().min(1),
  caption: z.string().max(1024).optional(),
  sendAsSticker: z.boolean().optional(),
  sendAsDocument: z.boolean().optional(),
  mimeType: z.string().optional(),
  width: z.number().optional(),
  height: z.number().optional(),
  quotedMessageId: z.string().optional(),
  mentions: z.array(z.string()).optional(),
  parsePreview: z.boolean().optional(),
});

const sendVideoBody = z.object({
  type: z.literal('video'),
  to: z.string().min(1),
  mediaUrl: z.string().min(1),
  caption: z.string().max(1024).optional(),
  quotedMessageId: z.string().optional(),
  mentions: z.array(z.string()).optional(),
  parsePreview: z.boolean().optional(),
});

const sendAudioBody = z.object({
  type: z.literal('audio'),
  to: z.string().min(1),
  mediaUrl: z.string().min(1),
  ptt: z.boolean().optional(),
});

const sendDocumentBody = z.object({
  type: z.literal('document'),
  to: z.string().min(1),
  mediaUrl: z.string().min(1),
  filename: z.string().min(1),
  caption: z.string().max(1024).optional(),
  mimeType: z.string().optional(),
  quotedMessageId: z.string().optional(),
});

const sendLocationBody = z.object({
  type: z.literal('location'),
  to: z.string().min(1),
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
  address: z.string().optional(),
});

const sendContactBody = z.object({
  type: z.literal('contact'),
  to: z.string().min(1),
  contactId: z.string().min(1),
});

const sendStickerBody = z.object({
  type: z.literal('sticker'),
  to: z.string().min(1),
  mediaUrl: z.string().min(1),
});

const sendReplyBody = z.object({
  type: z.literal('reply'),
  to: z.string().min(1),
  messageId: z.string().min(1),
  text: z.string().min(1).max(65536),
});

const sendForwardBody = z.object({
  type: z.literal('forward'),
  to: z.string().min(1),
  from: z.string().optional(),
  messageId: z.string().min(1),
});

const sendReactBody = z.object({
  type: z.literal('react'),
  chatId: z.string().min(1),
  messageId: z.string().min(1),
  emoji: z.string().min(1).max(10),
});

const sendDeleteBody = z.object({
  type: z.literal('delete'),
  chatId: z.string().min(1),
  messageId: z.string().min(1),
  everyone: z.boolean().optional(),
});

const sendProductBody = z.object({
  type: z.literal('product'),
  to: z.string().min(1),
  productId: z.string().min(1),
  catalogId: z.string().optional(),
});

const sendCatalogBody = z.object({
  type: z.literal('catalog'),
  to: z.string().min(1),
  catalogId: z.string().optional(),
  productSections: z.array(z.object({
    title: z.string(),
    productIds: z.array(z.string()),
  })).optional(),
});

const sendSchema = z.discriminatedUnion('type', [
  sendTextBody,
  sendTemplateBody,
  sendImageBody,
  sendVideoBody,
  sendAudioBody,
  sendDocumentBody,
  sendLocationBody,
  sendContactBody,
  sendStickerBody,
  sendReplyBody,
  sendForwardBody,
  sendReactBody,
  sendDeleteBody,
  sendProductBody,
  sendCatalogBody,
]);

async function persistOutboundMessage(params: {
  dbSessionId: string;
  chatId: string;
  messageType: string;
  body: string;
  mediaUrl?: string;
  mediaMime?: string;
  fileName?: string;
  quotedMessageId?: string;
  openwaMessageId?: string;
}) {
  const { dbSessionId, chatId, messageType, body, mediaUrl, mediaMime, fileName, quotedMessageId, openwaMessageId } = params;

  const conversation = await WhatsAppConversation.findOneAndUpdate(
    { sessionId: dbSessionId, chatId },
    {
      $set: {
        lastMessage: { text: body, timestamp: new Date(), fromMe: true },
        lastActivityAt: new Date(),
        status: 'active',
      },
      $setOnInsert: { name: chatId.split('@')[0] || chatId },
    },
    { upsert: true, new: true }
  );

  await WhatsAppMessage.create({
    conversationId: conversation._id,
    sessionId: dbSessionId,
    chatId,
    fromMe: true,
    body,
    messageType: messageType as 'text' | 'image' | 'video' | 'document' | 'audio' | 'sticker' | 'location',
    mediaUrl: mediaUrl || null,
    mediaMimeType: mediaMime || null,
    fileName: fileName || null,
    quotedMessageId: quotedMessageId || null,
    status: 'sent',
    openwaMessageId: openwaMessageId || null,
    timestamp: new Date(),
  });

  return conversation;
}

export async function POST(req: NextRequest) {
  const { error, user } = await requireAuth();
  if (error) return error;

  try {
    const body = await req.json();
    const parsed = sendSchema.safeParse(body);
    if (!parsed.success) {
      return errorResponse('VALIDATION_ERROR', 'Invalid request body', 400);
    }

    const input = parsed.data;
    const session = await AgentSessionService.getLiveStatus(user!.id);
    if (!session || session.status !== 'connected') {
      return errorResponse('NO_SESSION', 'No active WhatsApp session. Please connect first.', 400);
    }

    const owns = await AgentSessionService.validateOwnership(user!.id, session.openwaSessionId);
    if (!owns) {
      return errorResponse('FORBIDDEN', 'Session ownership mismatch', 403);
    }

    await connectDB();
    const dbSession = await AgentWhatsAppSession.findOne({ agentId: user!.id }).lean();

    // Normalize phone number to JID format
    const targetTo = 'to' in input && input.to ? normalizePhone(input.to) : '';
    const targetChatId = 'chatId' in input && input.chatId ? normalizePhone(input.chatId) : '';

    let result: Record<string, unknown> = {};
    let messageType = '';
    let messageBody = '';
    let mediaUrl: string | undefined;
    let mediaMime: string | undefined;
    let fileName: string | undefined;
    let quotedMessageId: string | undefined;
    let recipientPhone = '';
    let recipientId = 'unknown';

    switch (input.type) {
      case 'text': {
        const opts: TextOptions = {
          quotedMessageId: input.quotedMessageId,
          linkPreview: input.linkPreview,
          mentions: input.mentions,
        };
        result = (await MessageService.sendText(session.openwaSessionId, targetTo, input.text, opts)) as Record<string, unknown>;
        messageType = 'text';
        messageBody = input.text;
        recipientPhone = targetTo;
        recipientId = targetTo;
        break;
      }
      case 'template': {
        result = (await MessageService.sendTemplate(session.openwaSessionId, targetTo, input.templateName, input.vars || {})) as Record<string, unknown>;
        messageType = 'text';
        messageBody = `Template: ${input.templateName}`;
        recipientPhone = targetTo;
        recipientId = targetTo;
        break;
      }
      case 'image': {
        const opts: MediaOptions = {
          quotedMessageId: input.quotedMessageId,
          mentions: input.mentions,
          sendAsSticker: input.sendAsSticker,
          sendAsDocument: input.sendAsDocument,
          mimeType: input.mimeType,
          width: input.width,
          height: input.height,
          parsePreview: input.parsePreview,
        };
        result = (await MessageService.sendImage(session.openwaSessionId, targetTo, input.mediaUrl, input.caption, opts)) as Record<string, unknown>;
        messageType = 'image';
        messageBody = input.caption || 'Image';
        mediaUrl = input.mediaUrl;
        mediaMime = input.mimeType;
        recipientPhone = targetTo;
        recipientId = targetTo;
        break;
      }
      case 'video': {
        const opts: MediaOptions = {
          quotedMessageId: input.quotedMessageId,
          mentions: input.mentions,
          parsePreview: input.parsePreview,
        };
        result = (await MessageService.sendVideo(session.openwaSessionId, targetTo, input.mediaUrl, input.caption, opts)) as Record<string, unknown>;
        messageType = 'video';
        messageBody = input.caption || 'Video';
        mediaUrl = input.mediaUrl;
        recipientPhone = targetTo;
        recipientId = targetTo;
        break;
      }
      case 'audio': {
        result = (await MessageService.sendAudio(session.openwaSessionId, targetTo, input.mediaUrl, input.ptt ?? true)) as Record<string, unknown>;
        messageType = 'audio';
        messageBody = 'Audio';
        mediaUrl = input.mediaUrl;
        recipientPhone = targetTo;
        recipientId = targetTo;
        break;
      }
      case 'document': {
        const opts: MediaOptions = {
          mimeType: input.mimeType,
          quotedMessageId: input.quotedMessageId,
        };
        result = (await MessageService.sendDocument(session.openwaSessionId, targetTo, input.mediaUrl, input.filename, input.caption, opts)) as Record<string, unknown>;
        messageType = 'document';
        messageBody = input.caption || input.filename;
        mediaUrl = input.mediaUrl;
        fileName = input.filename;
        recipientPhone = targetTo;
        recipientId = targetTo;
        break;
      }
      case 'location': {
        result = (await MessageService.sendLocation(session.openwaSessionId, targetTo, input.lat, input.lng, input.address)) as Record<string, unknown>;
        messageType = 'location';
        messageBody = input.address || `Location: ${input.lat},${input.lng}`;
        recipientPhone = targetTo;
        recipientId = targetTo;
        break;
      }
      case 'contact': {
        result = (await MessageService.sendContact(session.openwaSessionId, targetTo, input.contactId)) as Record<string, unknown>;
        messageType = 'contact';
        messageBody = `Contact: ${input.contactId}`;
        recipientPhone = targetTo;
        recipientId = targetTo;
        break;
      }
      case 'sticker': {
        result = (await MessageService.sendSticker(session.openwaSessionId, targetTo, input.mediaUrl)) as Record<string, unknown>;
        messageType = 'sticker';
        messageBody = 'Sticker';
        mediaUrl = input.mediaUrl;
        recipientPhone = targetTo;
        recipientId = targetTo;
        break;
      }
      case 'reply': {
        quotedMessageId = input.messageId;
        result = (await MessageService.reply(session.openwaSessionId, targetTo, input.messageId, input.text)) as Record<string, unknown>;
        messageType = 'text';
        messageBody = input.text;
        recipientPhone = targetTo;
        recipientId = targetTo;
        break;
      }
      case 'forward': {
        result = (await MessageService.forward(session.openwaSessionId, targetTo, targetTo, input.messageId)) as Record<string, unknown>;
        messageType = 'text';
        messageBody = 'Forwarded';
        recipientPhone = targetTo;
        recipientId = targetTo;
        break;
      }
      case 'react': {
        result = (await MessageService.react(session.openwaSessionId, targetChatId, input.messageId, input.emoji)) as Record<string, unknown>;
        messageType = 'text';
        messageBody = `Reacted with ${input.emoji}`;
        recipientPhone = targetChatId;
        recipientId = targetChatId;
        break;
      }
      case 'delete': {
        result = (await MessageService.deleteMessage(session.openwaSessionId, targetChatId, input.messageId, input.everyone ?? false)) as Record<string, unknown>;
        messageType = 'text';
        messageBody = 'Message deleted';
        recipientPhone = targetChatId;
        recipientId = targetChatId;
        break;
      }
      case 'product': {
        result = (await MessageService.sendProduct(session.openwaSessionId, targetTo, input.productId, input.catalogId)) as Record<string, unknown>;
        messageType = 'text';
        messageBody = `Product: ${input.productId}`;
        recipientPhone = targetTo;
        recipientId = targetTo;
        break;
      }
      case 'catalog': {
        result = (await MessageService.sendCatalog(session.openwaSessionId, targetTo, input.catalogId, input.productSections)) as Record<string, unknown>;
        messageType = 'text';
        messageBody = input.catalogId ? `Catalog: ${input.catalogId}` : 'Catalog';
        recipientPhone = targetTo;
        recipientId = targetTo;
        break;
      }
    }

    const resolvedId = (result?.messageId || result?.id) as string | undefined;

    if (dbSession && recipientPhone) {
      await persistOutboundMessage({
        dbSessionId: dbSession._id.toString(),
        chatId: normalizePhone(recipientPhone),
        messageType,
        body: messageBody,
        mediaUrl,
        mediaMime,
        fileName,
        quotedMessageId,
        openwaMessageId: resolvedId || undefined,
      });
    }

    await AgentSessionService.logMessage({
      agentId: user!.id,
      sessionId: session.openwaSessionId,
      recipientType: 'client',
      recipientId,
      recipientPhone,
      templateName: input.type === 'template' ? input.templateName : null,
      templateId: null,
      messageBody: messageBody,
      status: WhatsAppMessageStatus.SENT,
      ...(resolvedId ? { openwaMessageId: resolvedId } : {}),
    });

    await createAuditLog({
      actorId: user!.id,
      action: AuditAction.WHATSAPP_MESSAGE_SEND,
      targetType: TargetType.WHATSAPP_MESSAGE,
      targetId: resolvedId || 'unknown',
      payload: { type: input.type, to: recipientPhone },
    });

    return successResponse({ success: true, messageId: resolvedId });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Send failed';
    console.error('[whatsapp/send] Error:', err);
    const openwaStatus = (err as { status?: number })?.status;
    const detail = openwaStatus ? `OpenWA responded with HTTP ${openwaStatus}: ${message}` : message;
    return errorResponse(openwaStatus ? 'WHATSAPP_SEND_FAILED' : 'INTERNAL', detail, 502);
  }
}
