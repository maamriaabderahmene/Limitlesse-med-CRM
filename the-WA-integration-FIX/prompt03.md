# prompt03 — Webhook Receiver: Next.js API Route

## Goal
Create (or fix) the Next.js App Router API route that receives all OpenWA webhook events and distributes them to the correct handlers. This is the **central nervous system** for all real-time WhatsApp data in the CRM.

## File to create / fix
`src/app/api/webhook/openwa/route.ts`

## What this route must do

1. Accept `POST` from OpenWA
2. (Optional but recommended) Verify HMAC signature if `OPENWA_WEBHOOK_SECRET` is set
3. Parse the event type from `body.event`
4. Route to the correct handler for each event
5. Persist/update data in MongoDB as needed
6. Return `200` immediately (do not return 4xx unless signature is invalid — OpenWA will retry on non-2xx)

## Implementation

```typescript
// src/app/api/webhook/openwa/route.ts
import { NextRequest, NextResponse } from 'next/server';
import crypto from 'crypto';
import { connectDB } from '@/lib/mongodb';          // adjust to your DB connection helper
import { WhatsAppMessage } from '@/models/WhatsAppMessage'; // your Mongoose model
import { WhatsAppChat } from '@/models/WhatsAppChat';       // your Mongoose model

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
        'location' | 'contact' | 'call' | 'revoked' | 'masked' | 'unknown';
  timestamp: number;           // Unix epoch SECONDS — not milliseconds, not ISO
  fromMe: boolean;
  isGroup: boolean;
  hasMedia: boolean;
  contact?: { name?: string; pushName?: string };
  media?: {
    mimetype: string;
    filename?: string | null;
    data?: string | null;      // base64 — present only when includeMedia was requested
    omitted?: boolean;
    sizeBytes?: number;
  };
  quotedMessage?: { id: string; body: string | null };
  mentionedIds?: string[];
  senderPhone?: string;        // present for @lid senders
  author?: string;             // group sender JID
}

// ── HMAC verification ─────────────────────────────────────────────────────────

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

async function handleSessionStatus(
  data: { sessionId: string; status: string },
  _sessionId: string
) {
  // Optionally persist session status changes — useful for showing
  // "WhatsApp disconnected" banners in the UI
  // You can emit to a server-sent event stream or just log it
  console.info('[webhook] session.status', data.sessionId, data.status);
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
      case 'session.status':
      case 'session.authenticated':
      case 'session.disconnected':
        await handleSessionStatus(data as any, sessionId);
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
```

## Mongoose models you need

### WhatsAppMessage model (`src/models/WhatsAppMessage.ts`)

```typescript
import mongoose, { Schema, Document } from 'mongoose';

export interface IWhatsAppMessage extends Document {
  sessionId: string;
  waMessageId: string;          // OpenWA native id (e.g. "true_628...@c.us_3EB0...")
  chatId: string;
  from: string;
  to: string;
  body: string | null;
  type: string;
  direction: 'incoming' | 'outgoing';
  timestamp: Date;              // stored as Date (converted from epoch seconds)
  hasMedia: boolean;
  media: {
    mimetype?: string;
    filename?: string | null;
    data?: string | null;       // base64 inline data (may be null if omitted)
    omitted?: boolean;
    sizeBytes?: number;
  } | null;
  quotedMessage: { id: string; body: string | null } | null;
  contact: { name?: string; pushName?: string } | null;
  isGroup: boolean;
  fromMe: boolean;
  status: 'pending' | 'sent' | 'delivered' | 'read' | 'failed' | 'revoked';
  reactions: Record<string, string>;  // { senderId: emoji }
  createdAt: Date;
}

const WhatsAppMessageSchema = new Schema<IWhatsAppMessage>(
  {
    sessionId: { type: String, required: true, index: true },
    waMessageId: { type: String, required: true },
    chatId: { type: String, required: true, index: true },
    from: { type: String, required: true },
    to: { type: String, required: true },
    body: { type: String, default: null },
    type: { type: String, required: true },
    direction: { type: String, enum: ['incoming', 'outgoing'], required: true },
    timestamp: { type: Date, required: true, index: true },
    hasMedia: { type: Boolean, default: false },
    media: { type: Schema.Types.Mixed, default: null },
    quotedMessage: { type: Schema.Types.Mixed, default: null },
    contact: { type: Schema.Types.Mixed, default: null },
    isGroup: { type: Boolean, default: false },
    fromMe: { type: Boolean, default: false },
    status: {
      type: String,
      enum: ['pending', 'sent', 'delivered', 'read', 'failed', 'revoked'],
      default: 'pending',
    },
    reactions: { type: Schema.Types.Mixed, default: {} },
  },
  { timestamps: true }
);

// Compound unique index — prevents duplicate inserts on retry
WhatsAppMessageSchema.index({ waMessageId: 1, sessionId: 1 }, { unique: true });
// For efficient chat history queries sorted by time
WhatsAppMessageSchema.index({ chatId: 1, sessionId: 1, timestamp: 1 });

export const WhatsAppMessage =
  mongoose.models.WhatsAppMessage ||
  mongoose.model<IWhatsAppMessage>('WhatsAppMessage', WhatsAppMessageSchema);
```

### WhatsAppChat model (`src/models/WhatsAppChat.ts`)

```typescript
import mongoose, { Schema, Document } from 'mongoose';

export interface IWhatsAppChat extends Document {
  sessionId: string;
  chatId: string;
  name: string;
  isGroup: boolean;
  unreadCount: number;
  lastMessageBody: string | null;
  lastMessageTimestamp: Date | null;
  lastMessageType: string | null;
  createdAt: Date;
  updatedAt: Date;
}

const WhatsAppChatSchema = new Schema<IWhatsAppChat>(
  {
    sessionId: { type: String, required: true, index: true },
    chatId: { type: String, required: true },
    name: { type: String, default: '' },
    isGroup: { type: Boolean, default: false },
    unreadCount: { type: Number, default: 0 },
    lastMessageBody: { type: String, default: null },
    lastMessageTimestamp: { type: Date, default: null, index: true },
    lastMessageType: { type: String, default: null },
  },
  { timestamps: true }
);

WhatsAppChatSchema.index({ chatId: 1, sessionId: 1 }, { unique: true });

export const WhatsAppChat =
  mongoose.models.WhatsAppChat ||
  mongoose.model<IWhatsAppChat>('WhatsAppChat', WhatsAppChatSchema);
```

## Testing the webhook

After deploying:

```bash
# Send a test event from OpenWA
curl -X POST \
  "https://whatsapp.mmpharma.dev/api/sessions/${SESSION_ID}/webhooks/${WEBHOOK_ID}/test" \
  -H "X-API-Key: owa_k1_YOUR_KEY"

# Should see in Vercel logs:
# [webhook] test sessionId=...
# [webhook] Unhandled event: test   (test event is not one of the handled cases — that's fine)
```

## Checklist
- [ ] Route file created at `src/app/api/webhook/openwa/route.ts`
- [ ] Mongoose models created with correct indexes
- [ ] `message.received` upserts correctly (idempotent on `waMessageId + sessionId`)
- [ ] `message.reaction` updates the `reactions` map on the message
- [ ] `message.revoked` sets type to `revoked` and clears body
- [ ] `message.ack` updates the `status` field
- [ ] All handlers return 200 even on error (so OpenWA doesn't retry endlessly)
- [ ] Webhook test passes