import { NextRequest, NextResponse } from 'next/server';
import crypto from 'crypto';
import { connectDB } from '@/lib/db';
import WhatsAppMessage from '@/models/WhatsAppMessage';
import WhatsAppChat from '@/models/WhatsAppChat';

// ── Types ──────────────────────────────────────────────────────────────────────

interface OpenWAWebhookBody {
  event: string;
  timestamp: string;           // ISO-8601 dispatch time
  sessionId: string;
  idempotencyKey: string;
  deliveryId: string;
  data: Record<string, unknown>;
}

interface OpenWAMessage {
  id: string;                  // WhatsApp native id e.g. "true_628123@c.us_3EB0ABCD"
  from: string;                // sender JID
  to: string;                  // recipient JID
  chatId: string;              // chat JID
  body: string | null;
  type: 'text' | 'image' | 'video' | 'audio' | 'voice' | 'document' | 'sticker' |
        'location' | 'contact' | 'call' | 'revoked' | 'masked' | 'unknown' |
        'template' | 'interactive' | 'service' | 'button' | 'product' | 'contact';
  timestamp: number;           // Unix epoch SECONDS — not milliseconds, not ISO
  fromMe: boolean;
  isGroup: boolean;
  hasMedia: boolean;
  media?: {
    url?: string;
    mimetype?: string;
    filename?: string;
    caption?: string;
    data?: string;
  } | null;
  contact?: { name?: string; pushName?: string };
  mentionedIds?: string[];
  author?: string;             // group sender JID
  kind?: string;
  referredContactName?: string;
  quotedMessage?: { id: string; body: string | null };
  caption?: string;
  currency?: { name: string; amount: number };
  // Call fields
  callDuration?: number;
  callType?: 'voice' | 'video';
  // Template fields
  templateName?: string;
  templateNamespace?: string;
  // Interactive fields
  interactive?: { type: 'list' | 'button'; index?: string; buttonId?: string };
  // Status fields
  status?: string;
}

// ── HMAC verification ──────────────────────────────────────────────────────────

function verifySignature(rawBody: Buffer, signatureHeader: string | null, secret: string): boolean {
  if (!signatureHeader) return false;
  const expected = 'sha256=' + crypto
    .createHmac('sha256', secret)
    .update(rawBody)
    .digest('hex');
  try {
    return crypto.timingSafeEqual(Buffer.from(signatureHeader), Buffer.from(expected));
  } catch {
    return false;
  }
}

// ── Event handlers ────────────────────────────────────────────────────────────

async function handleMessageReceived(data: OpenWAMessage, sessionId: string) {
  await connectDB();

  // Upsert the message (idempotent — OpenWA delivers at-least-once)
  await WhatsAppMessage.findOneAndUpdate(
    { waMessageId: data.id, sessionId },
    {
      $setOnInsert: {
        waMessageId: data.id,
        sessionId,
        chatId: data.chatId,
        from: data.from,
        to: data.to,
        body: data.body ?? '',
        type: data.type,
        direction: 'incoming',
        // Convert epoch seconds to JS Date
        timestamp: new Date(data.timestamp * 1000),
        hasMedia: data.hasMedia,
        media: data.media ?? null,
        quotedMessage: data.quotedMessage ?? null,
        contact: data.contact ?? null,
        isGroup: data.isGroup,
        fromMe: data.fromMe,
        status: 'delivered',
        reactions: {},
        createdAt: new Date(),
      },
    },
    { upsert: true, new: true }
  );

  // Update chat summary (last message + unread count)
  await WhatsAppChat.findOneAndUpdate(
    { chatId: data.chatId, sessionId },
    {
      $set: {
        lastMessageBody: data.body ?? `[${data.type}]`,
        lastMessageTimestamp: new Date(data.timestamp * 1000),
        lastMessageType: data.type,
      },
      $inc: { unreadCount: 1 },
      // Create chat entry if it doesn't exist yet
      $setOnInsert: {
        chatId: data.chatId,
        sessionId,
        name: data.contact?.pushName ?? data.contact?.name ?? data.from.replace('@c.us', ''),
        isGroup: data.isGroup,
        createdAt: new Date(),
      },
    },
    { upsert: true }
  );
}

async function handleMessageSent(data: OpenWAMessage, sessionId: string) {
  await connectDB();

  await WhatsAppMessage.findOneAndUpdate(
    { waMessageId: data.id, sessionId },
    {
      $setOnInsert: {
        waMessageId: data.id,
        sessionId,
        chatId: data.chatId,
        from: data.from,
        to: data.to,
        body: data.body ?? '',
        type: data.type,
        direction: 'outgoing',
        timestamp: new Date(data.timestamp * 1000),
        hasMedia: data.hasMedia,
        media: data.media ?? null,
        quotedMessage: data.quotedMessage ?? null,
        isGroup: data.isGroup,
        fromMe: true,
        status: 'sent',
        reactions: {},
        createdAt: new Date(),
      },
    },
    { upsert: true }
  );

  // Update chat summary
  await WhatsAppChat.findOneAndUpdate(
    { chatId: data.chatId, sessionId },
    {
      $set: {
        lastMessageBody: data.body ?? `[${data.type}]`,
        lastMessageTimestamp: new Date(data.timestamp * 1000),
        lastMessageType: data.type,
      },
    }
  );
}

async function handleMessageAck(data: { id: string; messageId: string; status: string; ack: number }, sessionId: string) {
  await connectDB();

  // Update delivery status on the persisted message
  await WhatsAppMessage.findOneAndUpdate(
    { waMessageId: data.messageId, sessionId },
    { $set: { status: data.status } }
  );
}

async function handleMessageRevoked(
  data: { id: string; revokedId?: string; chatId: string; from: string; to: string; type: string; timestamp: number },
  sessionId: string
) {
  await connectDB();

  // Reconcile on revokedId first (original message id), fall back to id
  const targetId = data.revokedId ?? data.id;

  await WhatsAppMessage.findOneAndUpdate(
    { waMessageId: targetId, sessionId },
    { $set: { type: 'revoked', body: null, status: 'revoked' } }
  );
}

async function handleMessageReaction(
  data: { messageId: string; chatId: string; reaction: string; senderId: string; reactions: Record<string, string> },
  sessionId: string
) {
  await connectDB();

  // reactions is a snapshot: { senderId: emoji } — store the whole snapshot
  await WhatsAppMessage.findOneAndUpdate(
    { waMessageId: data.messageId, sessionId },
    { $set: { reactions: data.reactions } }
  );
}

async function handleMessageEdited(
  data: { messageId: string; chatId: string; newBody: string; timestamp: number; from: string; to: string; type: string },
  sessionId: string
) {
  await connectDB();

  await WhatsAppMessage.findOneAndUpdate(
    { waMessageId: data.messageId, sessionId },
    {
      $set: {
        body: data.newBody,
        timestamp: new Date(data.timestamp * 1000),
        status: 'edited',
      },
    }
  );
}

async function handleStatusReceived(data: { key: string; ack: number; status: string; timestamp: number }, sessionId: string) {
  await connectDB();

  // Handle status received (read receipts, delivery acks)
  // data contains: key (message id), ack (status), status (string), timestamp
  await WhatsAppMessage.findOneAndUpdate(
    { waMessageId: data.key, sessionId },
    {
      $set: {
        status: data.ack || data.status,
        timestamp: data.timestamp ? new Date(data.timestamp * 1000) : undefined,
      },
    },
    { upsert: true }
  );
}

async function handleSessionQR(data: { qr: string; expiry?: number }, sessionId: string) {
  await connectDB();

  // Handle QR code generation for new sessions
  console.info('[webhook] session.qr', data.qr, 'expiry', data.expiry);
}

async function handleSessionReconnectLoop(data: { attempts: number; maxAttempts: number; resetAt?: number }, sessionId: string) {
  await connectDB();

  // Handle session reconnection loop
  console.info('[webhook] session.reconnectLoop', data.attempts, '/', data.maxAttempts, 'resetAt', data.resetAt);
}

async function handleSessionRestriction(data: { restrictions: string[]; timestamp: number }, sessionId: string) {
  await connectDB();

  // Handle session restriction changes
  console.info('[webhook] session.restriction', data.restrictions);
}

async function handlePresenceUpdate(data: { participant: string; status: string; timestamp: number }, sessionId: string) {
  await connectDB();

  // Handle presence update (contact online/offline)
  console.info('[webhook] presence.update', data.participant, data.status);
}

async function handleGroupJoin(data: { groupId: string; participant: string; timestamp: number }, sessionId: string) {
  await connectDB();

  // Handle group join event
  console.info('[webhook] group.join', data.groupId, data.participant);
}

async function handleGroupLeave(data: { groupId: string; participant: string; timestamp: number }, sessionId: string) {
  await connectDB();

  // Handle group leave event
  console.info('[webhook] group.leave', data.groupId, data.participant);
}

async function handleGroupUpdate(data: { groupId: string; title?: string; description?: string; timestamp: number }, sessionId: string) {
  await connectDB();

  // Handle group update event
  console.info('[webhook] group.update', data.groupId, data.title, data.description);
}

async function handleGroupJoinRequest(data: { groupId: string; participant: string; requestId: string; timestamp: number }, sessionId: string) {
  await connectDB();

  // Handle group join request event
  console.info('[webhook] group.joinRequest', data.groupId, data.participant, data.requestId);
}

async function handleCallReceived(data: { callId: string; from: string; timestamp: number; callType: 'voice' | 'video' }, sessionId: string) {
  await connectDB();

  // Handle call received event
  console.info('[webhook] call.received', data.callId, data.from, data.callType);
}

async function handleCallAccepted(data: { callId: string; timestamp: number }, sessionId: string) {
  await connectDB();

  // Handle call accepted event
  console.info('[webhook] call.accepted', data.callId);
}

async function handleCallRejected(data: { callId: string; timestamp: number }, sessionId: string) {
  await connectDB();

  // Handle call rejected event
  console.info('[webhook] call.rejected', data.callId);
}

async function handleCallMissed(data: { callId: string; from: string; timestamp: number }, sessionId: string) {
  await connectDB();

  // Handle call missed event
  console.info('[webhook] call.missed', data.callId, data.from);
}

// ── Route handler ─────────────────────────────────────────────────────────────

export async function POST(req: NextRequest) {
  const rawBody = Buffer.from(await req.arrayBuffer());
  const body: OpenWAWebhookBody = JSON.parse(rawBody.toString('utf8'));

  // Signature verification (skip if no secret configured)
  const secret = process.env.OPENWA_WEBHOOK_SECRET;
  if (secret) {
    const sig = req.headers.get('x-openwa-signature');
    if (!verifySignature(rawBody, sig, secret)) {
      console.warn('[webhook] Invalid signature — rejecting');
      return NextResponse.json({ error: 'Invalid signature' }, { status: 401 });
    }
  }

  const { event, sessionId, data } = body;

  console.info(`[webhook] ${event} sessionId=${sessionId}`);

  try {
    switch (event) {
      case 'message.received':
        await handleMessageReceived(data as unknown as OpenWAMessage, sessionId);
        break;
      case 'message.sent':
        await handleMessageSent(data as unknown as OpenWAMessage, sessionId);
        break;
      case 'message.ack':
        await handleMessageAck(data as any, sessionId);
        break;
      case 'message.revoked':
        await handleMessageRevoked(data as any, sessionId);
        break;
      case 'message.reaction':
        await handleMessageReaction(data as any, sessionId);
        break;
      case 'message.edited': {
        const edited = data as unknown as OpenWAMessage;
        await handleMessageEdited(
          {
            messageId: edited.id,
            chatId: edited.chatId,
            newBody: edited.body ?? '',
            timestamp: edited.timestamp,
            from: edited.from,
            to: edited.to,
            type: edited.type,
          },
          sessionId
        );
        break;
      }
      case 'status.received':
        await handleStatusReceived(data as any, sessionId);
        break;
      case 'session.status':
      case 'session.authenticated':
      case 'session.disconnected':
        await handleSessionStatus(data as any, sessionId);
        break;
      case 'session.qr':
        await handleSessionQR(data as any, sessionId);
        break;
      case 'session.reconnect_loop':
        await handleSessionReconnectLoop(data as any, sessionId);
        break;
      case 'session.restriction':
        await handleSessionRestriction(data as any, sessionId);
        break;
      case 'presence.update':
        await handlePresenceUpdate(data as any, sessionId);
        break;
      case 'group.join':
        await handleGroupJoin(data as any, sessionId);
        break;
      case 'group.leave':
        await handleGroupLeave(data as any, sessionId);
        break;
      case 'group.update':
        await handleGroupUpdate(data as any, sessionId);
        break;
      case 'group.join_request':
        await handleGroupJoinRequest(data as any, sessionId);
        break;
      case 'call.received':
        await handleCallReceived(data as any, sessionId);
        break;
      case 'call.accepted':
        await handleCallAccepted(data as any, sessionId);
        break;
      case 'call.rejected':
        await handleCallRejected(data as any, sessionId);
        break;
      case 'call.missed':
        await handleCallMissed(data as any, sessionId);
        break;
      case 'message.failed':
        await handleMessageAck({ ...(data as any), status: 'failed', ack: -1 }, sessionId);
        break;
      default:
        console.info(`[webhook] Unhandled event: ${event}`);
    }
  } catch (err) {
    // Log but return 200 — do NOT return 5xx or OpenWA will retry forever
    console.error('[webhook] Handler error:', err);
  }

  // Always return 200 so OpenWA doesn't retry
  return NextResponse.json({ received: true });
}

// ── Helper: session status handler ────────────────────────────────────────────

async function handleSessionStatus(
  data: { sessionId: string; status: string },
  _sessionId: string
) {
  // Optionally persist session status changes — useful for showing
  // "WhatsApp disconnected" banners in the UI
  // You can emit to a server-sent event stream or just log it
  console.info('[webhook] session.status', data.sessionId, data.status);
}