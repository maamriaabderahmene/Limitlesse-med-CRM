# Prompt 13 — Webhook Inbound Handler & Real-Time Sync

> **Scope:** Webhook receiver endpoint, HMAC signature verification, event dispatch, SSE streaming to frontend, phone normalization
> **Depends on:** Prompt 01 (Foundation), Prompt 12 (Inbound Routing use case)
> **Outputs:** 1 webhook route + SSE helper + event dispatcher + phone normalizer

---

## YOUR TASK

Implement the single most critical endpoint: the webhook receiver that processes ALL inbound events from OpenWA. This endpoint must be secure, fast, and idempotent. Additionally, implement Server-Sent Events (SSE) for real-time frontend updates.

---

## 1. WEBHOOK RECEIVER ENDPOINT

### File: `src/app/api/webhooks/openwa/route.ts`

This is the ONLY endpoint that OpenWA calls. It receives ALL webhook events.

```typescript
import { NextResponse } from 'next/server';
import crypto from 'crypto';

// Events that OpenWA sends:
// - session.status (STARTING, QR_READY, CONNECTED, DISCONNECTED, ERROR)
// - message.received (new inbound message)
// - message.sent (outbound message delivered)
// - message.updated (message status change: sent -> delivered -> read)
// - message.reaction (reaction added/removed)
// - contact.update (contact info changed)
// - group.join / group.leave / group.update
// - presence.update (typing, online, offline)

// IMPORTANT: Must respond within 5 seconds
// Do NOT call OpenWA APIs from this handler

export async function POST(req: Request) {
  const startTime = Date.now();
  
  try {
    // 1. Verify signature
    const signature = req.headers.get('x-openwa-signature');
    const body = await req.text();
    
    if (!verifySignature(body, signature)) {
      return NextResponse.json({ error: 'Invalid signature' }, { status: 401 });
    }
    
    // 2. Parse payload
    const payload = JSON.parse(body);
    const { eventType, sessionId, messageId, timestamp, data } = payload;
    
    // 3. Deduplicate (idempotency)
    const isDuplicate = await isDuplicateEvent(messageId, eventType);
    if (isDuplicate) {
      return NextResponse.json({ received: true, duplicate: true });
    }
    
    // 4. Store raw webhook for replay/debugging
    await storeRawWebhook(payload);
    
    // 5. Dispatch to handler (async, non-blocking)
    // Use setImmediate or queue to avoid blocking response
    dispatchWebhookEvent(eventType, sessionId, messageId, data).catch(err => {
      console.error('[Webhook] Handler error:', err);
    });
    
    // 6. Respond immediately (within 5s requirement)
    const duration = Date.now() - startTime;
    return NextResponse.json({ received: true, processed: false, durationMs: duration });
    
  } catch (err) {
    console.error('[Webhook] Fatal error:', err);
    // Always return 200 to prevent OpenWA retries for fatal errors
    return NextResponse.json({ received: true, error: 'handler_error' });
  }
}

// GET for webhook verification (if OpenWA supports it)
export async function GET() {
  return NextResponse.json({ ok: true, service: 'mmpharma-webhook' });
}
```

### Signature Verification

```typescript
// src/lib/whatsapp/webhook.ts

const WEBHOOK_SECRET = process.env.WEBHOOK_SIGNING_SECRET || '';

export function verifySignature(body: string, signature: string | null): boolean {
  if (!signature || !WEBHOOK_SECRET) return true; // Skip if not configured
  
  const expected = crypto
    .createHmac('sha256', WEBHOOK_SECRET)
    .update(body)
    .digest('hex');
  
  return crypto.timingSafeEqual(
    Buffer.from(signature),
    Buffer.from(expected)
  );
}
```

### Idempotency Check

```typescript
// Already implemented in Prompt 01, ensure this works:
export async function isDuplicateEvent(messageId: string, eventType: string): Promise<boolean> {
  const result = await WhatsAppMessage.findOne({ openwaMessageId: messageId, eventType });
  return !!result;
}
```

### Event Dispatcher

```typescript
// src/lib/whatsapp/dispatch.ts

export async function dispatchWebhookEvent(
  eventType: string,
  sessionId: string,
  messageId: string,
  data: any
) {
  switch (eventType) {
    case 'session.status':
      await handleSessionStatus(sessionId, data);
      break;
    case 'message.received':
      await handleMessageReceived(sessionId, messageId, data);
      break;
    case 'message.sent':
      await handleMessageSent(sessionId, messageId, data);
      break;
    case 'message.updated':
      await handleMessageUpdated(sessionId, messageId, data);
      break;
    case 'message.reaction':
      await handleMessageReaction(sessionId, messageId, data);
      break;
    case 'contact.update':
      await handleContactUpdate(sessionId, data);
      break;
    case 'group.join':
    case 'group.leave':
    case 'group.update':
      await handleGroupEvent(sessionId, eventType, data);
      break;
    case 'presence.update':
      await handlePresenceUpdate(sessionId, data);
      break;
    default:
      console.log(`[Webhook] Unhandled event type: ${eventType}`);
  }
}
```

### Session Status Handler

```typescript
async function handleSessionStatus(sessionId: string, data: any) {
  const { status, phone, pushName, qrCode } = data;
  
  // Update local session record
  await AgentWhatsAppSession.findOneAndUpdate(
    { openwaSessionId: sessionId },
    {
      status,
      phone,
      pushName,
      qrCode: status === 'STARTING' || status === 'QR_READY' ? qrCode : undefined,
      ...(status === 'READY' ? { connectedAt: new Date() } : {}),
      ...(status === 'DISCONNECTED' || status === 'ERROR' ? { lastError: data.error } : {}),
    }
  );
  
  // Broadcast to frontend
  await broadcastToChannel(`session:${sessionId}`, {
    type: 'session.status',
    status,
    phone,
    qrCode,
  });
  
  // Auto-reconnect on disconnect (Use Case 12)
  if (status === 'DISCONNECTED') {
    await handleSessionDisconnected(sessionId);
  }
}
```

### Message Received Handler

```typescript
async function handleMessageReceived(sessionId: string, messageId: string, data: any) {
  // Normalize phone number
  const from = normalizePhoneNumber(data.from);
  
  // Persist message
  const message = await WhatsAppMessage.create({
    openwaMessageId: messageId,
    sessionId,
    chatId: from,
    fromMe: false,
    body: data.body,
    type: data.type || 'text',
    mediaUrl: data.mediaUrl,
    mediaMime: data.mediaMime,
    quotedMessageId: data.quotedMessageId,
    timestamp: new Date(data.timestamp),
    direction: 'inbound',
    status: 'received',
  });
  
  // Update conversation
  await WhatsAppConversation.findOneAndUpdate(
    { sessionId, chatId: from },
    {
      lastMessage: data.body,
      lastMessageAt: new Date(),
      $inc: { unreadCount: 1 },
    },
    { upsert: true }
  );
  
  // Route to agent (Use Case 15)
  const client = await Client.findOne({ phone: from });
  const channel = client ? `agent:${client.ownerId}` : 'agent:unassigned';
  
  // Broadcast to frontend
  await broadcastToChannel(channel, {
    type: 'message.received',
    message: {
      id: message._id,
      chatId: from,
      body: data.body,
      timestamp: data.timestamp,
      type: data.type,
    },
  });
}
```

### Phone Normalization

CRITICAL: This must handle ALL WhatsApp ID formats.

```typescript
// src/lib/utils/phone.ts

/**
 * Normalize WhatsApp phone identifiers.
 * 
 * Input formats:
 * - 213XXXXXXXX@c.us        (consumer account)
 * - 213XXXXXXXX@lid         (business account)
 * - 213XXXXXXXX@s.whatsapp.net
 * - 213XXXXXXXX             (bare number)
 * - +213XXXXXXXX            (with plus)
 * - 0XXXXXXXX               (local format, Algeria)
 * 
 * Output: 213XXXXXXXX (bare international format, no +)
 */
export function normalizePhoneNumber(phone: string): string {
  // 1. Strip any WhatsApp suffix
  let normalized = phone.split('@')[0];
  
  // 2. Strip non-numeric characters
  normalized = normalized.replace(/\D/g, '');
  
  // 3. Handle Algeria local format (0XXXXXXXX -> 213XXXXXXXX)
  if (normalized.startsWith('0') && normalized.length === 10) {
    normalized = '213' + normalized.slice(1);
  }
  
  // 4. Ensure it starts with country code (min 10 digits)
  if (normalized.length < 10) {
    throw new Error(`Invalid phone number: ${phone} (too short after normalization)`);
  }
  
  return normalized;
}

/**
 * Strip non-numeric characters only (for API calls)
 */
export function sanitizePhone(phone: string): string {
  return phone.replace(/\D/g, '');
}
```

---

## 2. SERVER-SENT EVENTS (SSE)

### File: `src/app/api/whatsapp/events/route.ts`

```typescript
export async function GET(req: Request) {
  const user = await getAuthUser(req);
  
  const stream = new ReadableStream({
    start(controller) {
      const encoder = new TextEncoder();
      
      // Send initial connection event
      controller.enqueue(encoder.encode('data: {"type":"connected"}\n\n'));
      
      // Subscribe to Redis channel for this agent
      const channel = `agent:${user.id}`;
      const subscriber = redisClient.duplicate();
      
      subscriber.subscribe(channel, (err) => {
        if (err) {
          controller.enqueue(encoder.encode(`data: {"type":"error","message":"${err.message}"}\n\n`));
        }
      });
      
      subscriber.on('message', (chan, message) => {
        const data = `data: ${message}\n\n`;
        controller.enqueue(encoder.encode(data));
      });
      
      // Cleanup on client disconnect
      req.signal.addEventListener('abort', () => {
        subscriber.unsubscribe(channel);
        subscriber.quit();
      });
    },
  });
  
  return new Response(stream, {
    headers: {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache',
      'Connection': 'keep-alive',
    },
  });
}
```

### SSE Helper

```typescript
// src/lib/whatsapp/sse.ts

export async function broadcastToChannel(channel: string, data: unknown) {
  await redisClient.publish(channel, JSON.stringify(data));
}
```

### React Hook for SSE

```typescript
// src/hooks/useWhatsAppEvents.ts

export function useWhatsAppEvents() {
  const [events, setEvents] = useState<WhatsAppEvent[]>([]);
  const [isConnected, setIsConnected] = useState(false);
  
  useEffect(() => {
    const eventSource = new EventSource('/api/whatsapp/events');
    
    eventSource.onopen = () => setIsConnected(true);
    eventSource.onerror = () => setIsConnected(false);
    
    eventSource.onmessage = (event) => {
      const data = JSON.parse(event.data);
      setEvents(prev => [...prev.slice(-100), data]); // Keep last 100
      
      // Handle specific event types
      if (data.type === 'message.received') {
        // Invalidate message queries to trigger re-fetch
        queryClient.invalidateQueries({ queryKey: ['whatsapp-messages'] });
        queryClient.invalidateQueries({ queryKey: ['whatsapp-conversations'] });
      }
      
      if (data.type === 'session.status') {
        queryClient.invalidateQueries({ queryKey: ['whatsapp-session'] });
      }
    };
    
    return () => eventSource.close();
  }, []);
  
  return { events, isConnected };
}
```

---

## 3. WEBHOOK REGISTRATION

When a session starts, the CRM must register its webhook URL with OpenWA:

```typescript
// Called after session start
export async function registerWebhook(sessionId: string) {
  const webhookUrl = `${process.env.NEXTAUTH_URL}/api/webhooks/openwa`;
  
  const webhook = await WebhooksService.create(sessionId, {
    url: webhookUrl,
    events: [
      'session.status',
      'message.received',
      'message.sent',
      'message.updated',
      'message.reaction',
      'contact.update',
      'group.join',
      'group.leave',
      'group.update',
      'presence.update',
    ],
    secret: process.env.WEBHOOK_SIGNING_SECRET,
    retries: 3,
  });
  
  // Save locally
  await WhatsAppWebhook.create({
    openwaId: webhook.id,
    sessionId,
    url: webhookUrl,
    events: webhook.events,
    secret: process.env.WEBHOOK_SIGNING_SECRET,
    status: 'active',
  });
  
  return webhook;
}
```

---

## VERIFICATION

1. `POST /api/webhooks/openwa` responds within 5 seconds
2. Signature verification rejects invalid signatures (401)
3. Duplicate events are silently accepted (200 with duplicate: true)
4. All 10 event types have dedicated handlers
5. `normalizePhoneNumber('213XXXXXXXX@c.us')` returns `'213XXXXXXXX'`
6. `normalizePhoneNumber('213XXXXXXXX@lid')` returns `'213XXXXXXXX'`
7. `normalizePhoneNumber('0XXXXXXXX')` returns `'213XXXXXXXX'` (Algeria)
8. SSE endpoint streams events as `data: {...}\n\n`
9. Frontend receives real-time message updates
10. Session status changes propagate in real-time
11. `npx tsc --noEmit` passes

---

## STOP CONDITION

Webhook receiver handles all event types correctly. Phone normalization works for all formats. SSE streams events to frontend in real-time. Inbound messages appear in chat UI within 1 second.
