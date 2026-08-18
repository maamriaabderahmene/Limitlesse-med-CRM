import { NextRequest } from 'next/server';
import { requireAuth } from '@/lib/utils/roleGuard';
import { successResponse, errorResponse } from '@/lib/utils/apiResponse';
import connectDB from '@/lib/db';
import WhatsAppMessage from '@/models/WhatsAppMessage';
import WhatsAppConversation from '@/models/WhatsAppConversation';
import AgentWhatsAppSession from '@/models/AgentWhatsAppSession';
import { AgentSessionService } from '@/lib/services/agent.session.service';
import { MessageService } from '@/lib/services/openwa.messages';
import { openwa } from '@/lib/whatsapp/client';
import { normalizeOpenwaMessage } from '@/lib/whatsapp/message-utils';
import { WhatsAppMessageStatus, WhatsAppSessionStatus, AuditAction, TargetType } from '@/types';
import { createAuditLog } from '@/lib/audit';

async function resolveSession(agentId: string, chatId: string) {
  let dbSession = await AgentWhatsAppSession.findOne({ agentId }).lean();
  if (dbSession) return dbSession;
  const conv = await WhatsAppConversation.findOne({ chatId }).lean();
  if (conv) {
    dbSession = await AgentWhatsAppSession.findById(conv.sessionId).lean();
    if (dbSession) return dbSession;
  }
  return (
    (await AgentWhatsAppSession.findOne({ status: WhatsAppSessionStatus.CONNECTED })
      .sort({ lastActiveAt: -1 })
      .lean()) || null
  );
}

export async function GET(req: NextRequest) {
  const { error, user } = await requireAuth();
  if (error) return error;
  try {
    await connectDB();
    const { searchParams } = new URL(req.url);
    const chatId = searchParams.get('chatId');
    const limit = Math.min(parseInt(searchParams.get('limit') || '50'), 100);
    const offset = parseInt(searchParams.get('offset') || '0');
    if (!chatId) return errorResponse('VALIDATION_ERROR', 'chatId is required', 400);
    const dbSession = await resolveSession(user!.id, chatId);
    if (!dbSession) return successResponse([]);

    // Primary source: MongoDB (populated by webhooks)
    const localMessages = await WhatsAppMessage.find({ chatId })
      .sort({ timestamp: -1 })
      .skip(offset)
      .limit(limit)
      .populate('quotedMessageId', 'body messageType mediaUrl')
      .lean();

    // If we have local messages, serve them directly
    if (localMessages.length > 0) {
      const result = localMessages
        .map((m) => {
          const lv = m as Record<string, unknown>;
          return {
            ...lv,
            reaction: (lv.metadata as Record<string, unknown> | undefined)?.reaction ?? null,
          };
        })
        .reverse(); // reverse to get chronological order (oldest first)

      return successResponse(result, {
        total: result.length,
        page: Math.floor(offset / limit) + 1,
        limit,
        totalPages: Math.ceil(result.length / limit),
      });
    }

    // Fallback: try fetching live history from OpenWA and persist it
    let openwaList: Record<string, unknown>[] = [];
    try {
      const session = await AgentSessionService.getLiveStatus(dbSession.agentId.toString());
      if (session) {
        const raw = await openwa.getChatHistory(session.openwaSessionId, chatId, { limit: String(limit), offset: String(offset) });
        openwaList = Array.isArray(raw) ? raw : (raw?.messages || raw?.data || []);
      }
    } catch (e) {
      console.warn('[Messages] live fetch failed for', chatId, ':', e instanceof Error ? e.message : e);
    }

    // Normalize and persist fetched messages for future queries
    const normalized: Record<string, unknown>[] = [];
    const seen = new Set<string>();

    for (const msg of openwaList) {
      const n = normalizeOpenwaMessage(msg as Record<string, unknown>, chatId);
      if (!n) continue;
      const oid = n.openwaMessageId as string;
      if (seen.has(oid)) continue;
      seen.add(oid);
      normalized.push(n);

      // Persist to MongoDB for future requests
      try {
        const existing = await WhatsAppMessage.findOne({ openwaMessageId: oid }).lean();
        if (!existing) {
          await WhatsAppMessage.create({
            sessionId: dbSession._id,
            chatId,
            fromMe: n.fromMe,
            body: n.body || '',
            messageType: n.messageType || 'text',
            mediaUrl: n.mediaUrl || null,
            mediaCaption: n.mediaCaption || null,
            mediaMimeType: n.mediaMimeType || null,
            fileName: n.fileName || null,
            status: n.status || 'delivered',
            openwaMessageId: oid,
            timestamp: n.timestamp,
          });
        }
      } catch (persistErr) {
        // Skip duplicate key errors
        if (persistErr instanceof Error && (persistErr as { code?: number }).code !== 11000) {
          console.warn('[Messages] persist error:', persistErr);
        }
      }
    }

    // Sort by timestamp ascending for the client
    normalized.sort((a, b) => {
      const ta = a.timestamp ? new Date(a.timestamp as string | number).getTime() : 0;
      const tb = b.timestamp ? new Date(b.timestamp as string | number).getTime() : 0;
      return ta - tb;
    });

    return successResponse(normalized, {
      total: normalized.length,
      page: Math.floor(offset / limit) + 1,
      limit,
      totalPages: Math.ceil(normalized.length / limit),
    });
  } catch (err) {
    return errorResponse('INTERNAL', err instanceof Error ? err.message : 'Failed to load messages', 500);
  }
}

export async function POST(req: NextRequest) {
  const { error, user } = await requireAuth();
  if (error) return error;
  try {
    const body = await req.json();
    const { chatId, text, messageType, mediaUrl, caption, fileName, mimetype } = body;
    const msgType = messageType || 'text';
    if (!chatId) return errorResponse('VALIDATION_ERROR', 'chatId is required', 400);
    if (msgType === 'text' && !text) return errorResponse('VALIDATION_ERROR', 'text is required for text messages', 400);
    const session = await AgentSessionService.getLiveStatus(user!.id);
    if (!session || session.status !== 'connected') return errorResponse('NO_SESSION', 'No active WhatsApp session', 400);
    const owns = await AgentSessionService.validateOwnership(user!.id, session.openwaSessionId);
    if (!owns) return errorResponse('FORBIDDEN', 'Session ownership mismatch', 403);
    let result: unknown = {};
    const mediaOpts = mimetype ? { mimeType: mimetype } : undefined;
    switch (msgType) {
      case 'image': result = await MessageService.sendImage(session.openwaSessionId, chatId, mediaUrl, caption, mediaOpts); break;
      case 'video': result = await MessageService.sendVideo(session.openwaSessionId, chatId, mediaUrl, caption, mediaOpts); break;
      case 'document': result = await MessageService.sendDocument(session.openwaSessionId, chatId, mediaUrl, fileName || 'document', caption, mediaOpts); break;
      case 'audio': result = await MessageService.sendAudio(session.openwaSessionId, chatId, mediaUrl, false, mediaOpts); break;
      default: result = await MessageService.sendText(session.openwaSessionId, chatId, text);
    }
    const dbSession = await AgentWhatsAppSession.findOne({ agentId: user!.id }).lean();
    let conversationId: string | null = null;
    const resultObj = result && typeof result === 'object' ? result as Record<string, unknown> : null;
    if (dbSession) {
      const conversation = await WhatsAppConversation.findOneAndUpdate(
        { sessionId: dbSession._id, chatId },
        { $set: { lastMessage: { text: text || caption || '', timestamp: new Date(), fromMe: true }, lastActivityAt: new Date(), status: 'active' }, $setOnInsert: { name: chatId.split('@')[0] || chatId } },
        { upsert: true, new: true }
      );
      conversationId = conversation._id.toString();
      const openwaMessageId = resultObj ? String(resultObj.messageId || resultObj.id || '') : null;
      await WhatsAppMessage.create({ conversationId: conversation._id, sessionId: dbSession._id, chatId, fromMe: true, body: text || caption || '', messageType: msgType, mediaUrl: mediaUrl || null, mediaCaption: caption || null, fileName: fileName || null, status: 'sent', openwaMessageId, timestamp: new Date() });
      await AgentSessionService.logMessage({ agentId: user!.id, sessionId: session.openwaSessionId, recipientType: 'client', recipientId: conversationId, recipientPhone: chatId, templateName: null, templateId: null, messageBody: text, status: WhatsAppMessageStatus.SENT, openwaMessageId: openwaMessageId || undefined });
      await createAuditLog({ actorId: user!.id, action: AuditAction.WHATSAPP_MESSAGE_SEND, targetType: TargetType.WHATSAPP_MESSAGE, targetId: openwaMessageId || 'unknown', payload: { chatId, messageType: msgType } });
    }
    const retMsgId = resultObj ? String(resultObj.messageId || '') : undefined;
    return successResponse({ success: true, messageId: retMsgId, conversationId });
  } catch (err) {
    return errorResponse('INTERNAL', err instanceof Error ? err.message : 'Send failed', 500);
  }
}
