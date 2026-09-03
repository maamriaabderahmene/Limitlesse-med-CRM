import { NextRequest, NextResponse } from 'next/server';
import connectDB from '@/lib/db';
import WhatsAppConversation from '@/models/WhatsAppConversation';
import WhatsAppMessage from '@/models/WhatsAppMessage';
import WhatsAppWebhook from '@/models/WhatsAppWebhook';
import WhatsAppContact from '@/models/WhatsAppContact';
import WhatsAppGroup from '@/models/WhatsAppGroup';
import AgentWhatsAppSession from '@/models/AgentWhatsAppSession';
import { requireAuth } from '@/lib/utils/roleGuard';
import { errorResponse, paginatedResponse } from '@/lib/utils/apiResponse';
import { broadcastEvent } from '@/lib/whatsapp/sse';
import { getWebhookSignature, verifyWebhookSignature } from '@/lib/whatsapp/webhooks';
import { claimWebhookEvent } from '@/lib/whatsapp/idempotency';
import { routeInboundMessage, autoReconnectSession } from '@/lib/workflows';
import { normalizePhoneNumber } from '@/lib/utils/phone';
import { auditAction } from '@/lib/whatsapp/audit';

type WebhookPayload = Record<string, unknown>;

type MessageStatus = 'pending' | 'sent' | 'delivered' | 'read' | 'failed';

/**
 * Which prior statuses a target status is allowed to advance FROM. Mirrors
 * OpenWA's own forward-only ack model: delivery state only moves forward, so a
 * late/out-of-order ack (e.g. a `delivered` arriving after `read`) can never
 * downgrade a message. The conditional UPDATE is atomic and idempotent on retry.
 */
const STATUS_ADVANCE_FROM: Record<MessageStatus, MessageStatus[]> = {
  sent: ['pending'],
  delivered: ['pending', 'sent'],
  read: ['pending', 'sent', 'delivered'],
  failed: ['pending', 'sent'],
  pending: [],
};

/**
 * Advance a stored message's delivery status forward-only. Never mutates
 * `eventType` — that field records the message's ORIGINAL event and must stay
 * stable (overwriting it used to make dedup drop subsequent acks).
 */
async function advanceMessageStatus(
  openwaMessageId: string,
  status: MessageStatus,
  extraSet?: Record<string, unknown>
): Promise<void> {
  if (!openwaMessageId) return;
  const allowedFrom = STATUS_ADVANCE_FROM[status];
  const filter: Record<string, unknown> = { openwaMessageId };
  if (allowedFrom && allowedFrom.length > 0) {
    filter.status = { $in: allowedFrom };
  }
  await WhatsAppMessage.updateOne(filter, { $set: { status, ...(extraSet || {}) } });
}

async function upsertConversation(
  sessionId: string,
  chatId: string,
  name: string,
  pushName: string | null,
  messageText: string,
  messageTimestamp: Date,
  fromMe: boolean
) {
  const session = await AgentWhatsAppSession.findById(sessionId);
  if (!session) return null;

  const conversation = await WhatsAppConversation.findOneAndUpdate(
    { sessionId: session._id, chatId },
    {
      $set: {
        name,
        pushName,
        lastMessage: { text: messageText, timestamp: messageTimestamp, fromMe },
        lastActivityAt: messageTimestamp,
        status: 'active',
      },
      $inc: fromMe ? { unreadCount: 0 } : { unreadCount: 1 },
    },
    { upsert: true, new: true }
  );

  return conversation;
}

async function handleMessage(payload: WebhookPayload, eventType: string) {
  const event = (payload.data as WebhookPayload | undefined) || payload;
  const sessionId = (event.sessionId as string | undefined) || (payload.sessionId as string | undefined);
  if (!sessionId) return;

  const chatId = (event.chatId as string | undefined) || (event.from as string | undefined) || (event.to as string | undefined) || '';
  const fromMe = (event.fromMe as boolean | undefined) ?? (event.direction as string | undefined) === 'outgoing';
  const text = (event.body as string | undefined) || (event.text as string | undefined) || (event.caption as string | undefined) || '';
  const ts = (event.timestamp as number | undefined);
  const timestamp = ts ? new Date(ts > 1e10 ? ts : ts * 1000) : new Date();
  const messageType = (event.type as string | undefined) || 'text';
  const openwaMessageId = (event.messageId as string | undefined) || (event.id as string | undefined) || '';
  // OpenWA nests sender identity under `contact` (MessageContact). Read nested
  // fields first, then fall back to any legacy top-level fields.
  const contact = (event.contact && typeof event.contact === 'object') ? (event.contact as Record<string, unknown>) : null;
  const pushName =
    (contact?.pushName as string | null | undefined) ??
    (event.pushName as string | null | undefined) ??
    null;
  const name =
    (contact?.name as string | undefined) ||
    (contact?.pushName as string | undefined) ||
    (event.name as string | undefined) ||
    (event.notifyName as string | undefined) ||
    chatId.split('@')[0] ||
    '';

  // For group messages, participant is the actual sender within the group
  const participant = (event.participant as string | undefined) || (event.author as string | undefined) || null;
  const sender = participant || (event.from as string | undefined) || chatId;
  const actualChatId = fromMe ? ((event.to as string | undefined) || chatId) : (participant || sender);

  const dbSession = await AgentWhatsAppSession.findOne({ openwaSessionId: sessionId }).lean();
  if (!dbSession) return;
  const dbSessionId = dbSession._id.toString();

  // Idempotency: skip if message already stored
  const existingMessage = openwaMessageId ? await WhatsAppMessage.findOne({ openwaMessageId }).lean() : null;
  if (existingMessage) return;

  const conversation = await upsertConversation(
    dbSessionId,
    actualChatId,
    name,
    pushName,
    text,
    timestamp,
    fromMe
  );
  if (!conversation) return;

  const mediaObj = (event.media && typeof event.media === 'object') ? event.media as Record<string, unknown> : null;
  const mediaUrl = (mediaObj && typeof mediaObj.data === 'string' && (mediaObj.data as string).startsWith('http')) ? (mediaObj.data as string)
    : (mediaObj?.url as string | undefined) || (event.mediaUrl as string | undefined) || (event.url as string | undefined) || null;
  const mediaMimeType = (mediaObj?.mimetype as string | undefined) || (event.mimetype as string | undefined) || null;
  const mediaCaption = (event.caption as string | undefined) || null;
  const fileName = (mediaObj?.filename as string | undefined) || (event.filename as string | undefined) || null;
  // OpenWA sends the quoted reference nested as `quotedMessage.id`.
  const quotedMsg = (event.quotedMessage && typeof event.quotedMessage === 'object') ? (event.quotedMessage as Record<string, unknown>) : null;
  const quotedMessageIdStr =
    (quotedMsg?.id as string | undefined) ||
    (event.quotedMessageId as string | undefined) ||
    null;

  let quotedObjectId = null;
  if (quotedMessageIdStr) {
    const quoted = await WhatsAppMessage.findOne({ openwaMessageId: quotedMessageIdStr }).lean();
    if (quoted) quotedObjectId = quoted._id;
  }

  const status = fromMe ? 'sent' : 'delivered';

  // Persist ALL messages (both inbound and outbound) to MongoDB
  // This is the single source of truth for chat history
  try {
    await WhatsAppMessage.create({
      conversationId: conversation._id,
      sessionId: dbSessionId,
      chatId: actualChatId,
      fromMe,
      body: text,
      messageType,
      mediaUrl,
      mediaCaption,
      mediaMimeType,
      fileName,
      quotedMessageId: quotedObjectId,
      status,
      openwaMessageId,
      eventType,
      timestamp,
    });
  } catch (err) {
    if (err instanceof Error && (err as { code?: number }).code === 11000) return;
    throw err;
  }

  let phone: string | null = null;
  try {
    phone = normalizePhoneNumber(actualChatId);
  } catch {
    phone = null;
  }

  broadcastEvent('message', {
    sessionId: dbSessionId,
    chatId: actualChatId,
    phone,
    fromMe,
    text,
    messageType,
    timestamp,
    openwaMessageId,
    name,
  });

  if (!fromMe) {
    void routeInboundMessage(sessionId, actualChatId, text).catch((rErr) =>
      console.warn('[webhook] inbound routing failed:', rErr)
    );
  }
}

async function handleMessageAck(payload: WebhookPayload) {
  const event = (payload.data as WebhookPayload | undefined) || payload;
  const openwaMessageId = (event.messageId as string | undefined) || (event.id as string | undefined) || '';
  // OpenWA sends a neutral `status` ('sent'|'delivered'|'read'|'failed') plus a
  // legacy numeric `ack`. Prefer `status`; fall back to `ack`.
  const raw = (event.status as string | undefined) ?? (event.ack as string | number | undefined) ?? 'delivered';

  const statusMap: Record<string, MessageStatus> = {
    '1': 'sent',
    '2': 'delivered',
    '3': 'read',
    '4': 'read',
    sent: 'sent',
    delivered: 'delivered',
    read: 'read',
    failed: 'failed',
    played: 'read',
  };

  const status = statusMap[String(raw)] || 'delivered';

  await advanceMessageStatus(openwaMessageId, status);

  broadcastEvent('message.ack', { openwaMessageId, status });
}

async function handleReaction(payload: WebhookPayload) {
  const event = (payload.data as WebhookPayload | undefined) || payload;
  const openwaMessageId = (event.messageId as string | undefined) || (event.id as string | undefined) || '';
  const reaction = (event.reaction as string | undefined) || (event.emoji as string | undefined) || '';

  if (openwaMessageId) {
    await WhatsAppMessage.updateOne(
      { openwaMessageId },
      { $set: { 'metadata.reaction': reaction } }
    );
    broadcastEvent('message.reaction', { openwaMessageId, reaction });
  }
}

async function handleSessionStatus(payload: WebhookPayload) {
  const event = (payload.data as WebhookPayload | undefined) || payload;
  const sessionId = (event.sessionId as string | undefined) || (payload.sessionId as string | undefined);
  const status = (event.status as string | undefined) || '';
  if (!sessionId || !status) return;

  const statusMap: Record<string, string> = {
    ready: 'connected',
    connected: 'connected',
    disconnected: 'disconnected',
    failed: 'error',
    qr_ready: 'starting',
    starting: 'starting',
    stopped: 'stopped',
  };

  const mappedStatus = statusMap[status] || status;
  await AgentWhatsAppSession.updateOne(
    { openwaSessionId: sessionId },
    { $set: { status: mappedStatus, lastActiveAt: new Date() } }
  );

  broadcastEvent('session.status', { sessionId, status: mappedStatus });

  // Use Case 12: auto-reconnect on disconnect (calls OpenWA asynchronously).
  if (mappedStatus === 'disconnected' || status === 'session.disconnected') {
    void autoReconnectSession(sessionId).catch((rErr) =>
      console.warn('[webhook] auto-reconnect failed:', rErr)
    );
  }
}

async function handleMessageFailed(payload: WebhookPayload) {
  const event = (payload.data as WebhookPayload | undefined) || payload;
  const openwaMessageId = (event.messageId as string | undefined) || (event.id as string | undefined) || '';
  const errorText = (event.error as string | undefined) || (event.message as string | undefined) || 'Unknown error';

  if (openwaMessageId) {
    await advanceMessageStatus(openwaMessageId, 'failed', { 'metadata.error': errorText });
    broadcastEvent('message.failed', { openwaMessageId, error: errorText });
  }
}

async function handleMessageRevoked(payload: WebhookPayload) {
  const event = (payload.data as WebhookPayload | undefined) || payload;
  // On some engines the revoke notification carries its own id; `revokedId`
  // points at the ORIGINAL message that was deleted.
  const openwaMessageId =
    (event.revokedId as string | undefined) ||
    (event.messageId as string | undefined) ||
    (event.id as string | undefined) ||
    '';

  if (openwaMessageId) {
    await WhatsAppMessage.updateOne(
      { openwaMessageId },
      { $set: { status: 'revoked', body: '🚫 This message was deleted' } }
    );
    broadcastEvent('message.revoked', { openwaMessageId });
  }
}

async function handleMessageEdited(payload: WebhookPayload) {
  const event = (payload.data as WebhookPayload | undefined) || payload;
  const openwaMessageId = (event.messageId as string | undefined) || (event.id as string | undefined) || '';
  const newBody =
    (event.body as string | undefined) ??
    (event.text as string | undefined) ??
    (event.newBody as string | undefined) ??
    '';

  if (openwaMessageId) {
    await WhatsAppMessage.updateOne(
      { openwaMessageId },
      { $set: { body: newBody, 'metadata.edited': true } }
    );
    broadcastEvent('message.edited', { openwaMessageId, body: newBody });
  }
}

async function handleMessageUpdated(payload: WebhookPayload) {
  const event = (payload.data as WebhookPayload | undefined) || payload;
  const openwaMessageId = (event.messageId as string | undefined) || (event.id as string | undefined) || '';
  const raw = (event.status as string | undefined) ?? (event.ack as string | number | undefined) ?? 'delivered';

  const statusMap: Record<string, MessageStatus> = {
    '1': 'sent',
    '2': 'delivered',
    '3': 'read',
    '4': 'read',
    sent: 'sent',
    delivered: 'delivered',
    read: 'read',
    failed: 'failed',
  };
  const status = statusMap[String(raw)] || 'delivered';

  if (openwaMessageId) {
    await advanceMessageStatus(openwaMessageId, status);
    broadcastEvent('message.updated', { openwaMessageId, status });
  }
}

async function handleContactUpdate(payload: WebhookPayload) {
  const event = (payload.data as WebhookPayload | undefined) || payload;
  const phone = (event.phone as string | undefined) || (event.contactId as string | undefined) || (event.id as string | undefined);
  const name = (event.name as string | undefined) || (event.pushName as string | undefined) || (event.notifyName as string | undefined) || null;
  if (!phone) return;

  try {
    const normalized = normalizePhoneNumber(phone);
    await WhatsAppContact.updateOne(
      { phone: normalized },
      { $set: name ? { pushName: name } : {} }
    );
  } catch {
    /* ignore malformed contact ids */
  }
  broadcastEvent('contact.update', { phone, name });
}

async function handleGroupEvent(payload: WebhookPayload, eventType: string) {
  const event = (payload.data as WebhookPayload | undefined) || payload;
  const groupId = (event.groupId as string | undefined) || (event.id as string | undefined) || '';
  const subject = (event.subject as string | undefined) || (event.name as string | undefined) || '';

  if (groupId) {
    try {
      await WhatsAppGroup.updateOne(
        { openwaId: groupId },
        { $set: { subject, name: subject || undefined } },
        { upsert: false }
      );
    } catch {
      /* ignore */
    }
  }
  broadcastEvent(eventType, { groupId, subject });
}

const eventHandlers: Record<string, (payload: WebhookPayload, eventType: string) => Promise<void>> = {
  'message': handleMessage,
  'message.received': handleMessage,
  'message.sent': handleMessage,
  'message.updated': handleMessageUpdated,
  'message.edited': handleMessageEdited,
  'message.ack': handleMessageAck,
  'message.reaction': handleReaction,
  'message.failed': handleMessageFailed,
  'message.revoked': handleMessageRevoked,
  'session.status': handleSessionStatus,
  'session.connected': handleSessionStatus,
  'session.disconnected': handleSessionStatus,
  'session.authenticated': handleSessionStatus,
  'session.qr': async () => {},
  'session.qr_generated': async () => {},
  'contact.update': handleContactUpdate,
  'group.join': handleGroupEvent,
  'group.leave': handleGroupEvent,
  'group.update': handleGroupEvent,
  'presence.update': async (payload) => {
    const event = (payload.data as WebhookPayload | undefined) || payload;
    const chatId = (event.chatId as string | undefined) || (event.from as string | undefined) || '';
    const state = (event.state as string | undefined) || '';
    if (chatId && state) {
      broadcastEvent('typing', { chatId, state, isTyping: state === 'composing' });
    }
  },
  'presence': async (payload) => {
    const event = (payload.data as WebhookPayload | undefined) || payload;
    const chatId = (event.chatId as string | undefined) || (event.from as string | undefined) || '';
    const state = (event.state as string | undefined) || '';
    if (chatId && state) {
      broadcastEvent('typing', { chatId, state, isTyping: state === 'composing' });
    }
  },
};

export async function POST(req: NextRequest) {
  const startTime = Date.now();
  const rawBody = await req.text();

  const signature = getWebhookSignature(req.headers);
  if (!verifyWebhookSignature(rawBody, signature)) {
    void auditAction({
      actor: 'openwa-webhook',
      action: 'WEBHOOK_VERIFY_FAILED',
      status: 'error',
      request: { signature },
    }).catch(() => {});
    return NextResponse.json({ error: 'Invalid signature' }, { status: 401 });
  }

  try {
    await connectDB();

    let payload: WebhookPayload;
    try {
      payload = JSON.parse(rawBody) as WebhookPayload;
    } catch {
      return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 });
    }

    const eventType =
      (req.headers.get('x-openwa-event') || undefined) ||
      (payload.event as string | undefined) ||
      (payload.type as string | undefined) ||
      (payload.eventType as string | undefined) ||
      '';
    const data = (payload.data as WebhookPayload | undefined) || payload;
    const messageId =
      (data.messageId as string | undefined) ||
      (data.id as string | undefined) ||
      (payload.messageId as string | undefined) ||
      null;

    // Idempotency: dedup on OpenWA's per-occurrence idempotency key (stable across
    // retries of the SAME event, distinct across genuinely different occurrences
    // such as a message's delivered ack vs. its later read ack). Prefer the
    // authoritative header, then the mirrored body field, then a best-effort
    // fallback for non-OpenWA/manual callers. This atomic claim replaces the old
    // messageId+eventType guard that silently dropped later acks.
    const idempotencyKey =
      req.headers.get('x-openwa-idempotency-key') ||
      (payload.idempotencyKey as string | undefined) ||
      (req.headers.get('x-openwa-delivery-id') || (payload.deliveryId as string | undefined)) ||
      (messageId ? `${messageId}:${eventType}` : '');

    if (idempotencyKey) {
      const isNew = await claimWebhookEvent(idempotencyKey, {
        event: eventType,
        deliveryId: req.headers.get('x-openwa-delivery-id') || (payload.deliveryId as string | undefined) || undefined,
        sessionId: (payload.sessionId as string | undefined) || undefined,
      });
      if (!isNew) {
        return NextResponse.json({ received: true, duplicate: true });
      }
    }

    let handled = false;
    const sortedEntries = Object.entries(eventHandlers).sort((a, b) => b[0].length - a[0].length);
    for (const [key, handler] of sortedEntries) {
      if (eventType === key || eventType.startsWith(key + '.')) {
        await handler(payload, eventType);
        handled = true;
        break;
      }
    }

    const dataPayload = payload.data as WebhookPayload | undefined;
    if (!handled && dataPayload) {
      const dataType = (dataPayload.type as string | undefined) || '';
      const hasAck = dataPayload.ack !== undefined;
      const hasReaction = dataPayload.reaction !== undefined;

      if (dataType === 'message' && !hasAck) {
        await handleMessage(payload, eventType);
      } else if (hasAck) {
        await handleMessageAck(payload);
      } else if (hasReaction) {
        await handleReaction(payload);
      } else {
        broadcastEvent(eventType, { raw: dataPayload });
      }
    } else if (!handled) {
      broadcastEvent(eventType, { raw: payload });
    }

    const durationMs = Date.now() - startTime;
    return NextResponse.json({ received: true, processed: true, durationMs });
  } catch (err) {
    console.error('[Webhook] Error:', err);
    return NextResponse.json({ error: 'Internal error' }, { status: 500 });
  }
}

export async function GET(req: NextRequest) {
  const { error } = await requireAuth();
  if (error) return error;

  try {
    await connectDB();
    const page = Math.max(1, Number(req.nextUrl.searchParams.get('page')) || 1);
    const limit = Math.min(100, Math.max(1, Number(req.nextUrl.searchParams.get('limit')) || 20));
    const skip = (page - 1) * limit;
    const sessionId = req.nextUrl.searchParams.get('sessionId');

    const filter: Record<string, unknown> = {};
    if (sessionId) filter.sessionId = sessionId;

    const [webhooks, total] = await Promise.all([
      WhatsAppWebhook.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).populate('sessionId', 'name phoneNumber status').lean(),
      WhatsAppWebhook.countDocuments(filter),
    ]);

    return paginatedResponse(webhooks, total, page, limit);
  } catch {
    return errorResponse('INTERNAL', 'Failed to list webhooks', 500);
  }
}
