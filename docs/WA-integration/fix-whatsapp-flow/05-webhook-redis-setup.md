# 05 — Webhook + Redis: Real-Time Message Sync

## Problem

When a message arrives on WhatsApp, the OpenWA instance fires a webhook to the CRM. If:
1. Redis is not configured → webhook queue (Bull) falls back to in-memory → lost on restart
2. The webhook URL is wrong → CRM never receives inbound messages
3. No webhook registered → no real-time sync at all

Without webhooks, the conversations page is stale until manual refresh.

## Webhook Architecture

```
WhatsApp ──► OpenWA Engine ──► SessionService.onMessage()
                                    │
                                    ▼
                              WebhookManager.dispatch("message.received")
                                    │
                          ┌─────────▼─────────┐
                          │   Bull Queue       │
                          │   (Redis-backed)   │
                          └─────────┬─────────┘
                                    │
                          ┌─────────▼─────────┐
                          │   Worker delivers  │
                          │   POST to CRM URL  │
                          └─────────┬─────────┘
                                    │
                          ┌─────────▼─────────┐
                          │  CRM Inbound       │
                          │  /api/whatsapp/    │
                          │  webhooks/inbound  │
                          └───────────────────┘
```

## Step 1: Register a Webhook on OpenWA

```bash
# From the VPS or any machine with the API key
curl -X POST https://whatsapp.mmpharma.dev/api/sessions/agent--mrahmdn5/webhooks \
  -H "X-API-Key: $CRM_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "url": "https://mmparapharma-erp.vercel.app/api/whatsapp/webhooks/inbound",
    "events": [
      "message.received",
      "message.sent",
      "message.ack",
      "session.status",
      "session.qr"
    ],
    "secret": "'$(openssl rand -hex 32)'",
    "headers": {
      "X-CRM-Secret": "'$(openssl rand -hex 16)'"
    },
    "retryCount": 3
  }'
```

Save the returned `secret` and `headers` — you'll need them to verify signatures.

## Step 2: Verify the Webhook on OpenWA

```bash
# List registered webhooks
curl -H "X-API-Key: $CRM_API_KEY" \
  https://whatsapp.mmpharma.dev/api/sessions/agent--mrahmdn5/webhooks

# Test delivery
curl -X POST -H "X-API-Key: $CRM_API_KEY" \
  https://whatsapp.mmpharma.dev/api/sessions/agent--mrahmdn5/webhooks/<webhook-id>/test
```

## Step 3: CRM Inbound Webhook Handler

The CRM already has `app/api/whatsapp/webhooks/inbound/route.ts`. Verify it:

```typescript
// Key things to check in the inbound handler:
// 1. Signature verification with OpenWA webhook secret
// 2. Persist message to DB (WhatsAppMessageLog or Message collection)
// 3. Emit to connected clients (SSE or WebSocket)
// 4. Return 200 quickly (OpenWA expects fast ACK)
```

### Signature Verification

```typescript
import crypto from 'crypto';

function verifyWebhookSignature(
  payload: string,
  signature: string,
  secret: string
): boolean {
  const expected = 'sha256=' + crypto
    .createHmac('sha256', secret)
    .update(payload)
    .digest('hex');
  return crypto.timingSafeEqual(
    Buffer.from(signature),
    Buffer.from(expected)
  );
}
```

The inbound handler should:
```typescript
export async function POST(req: NextRequest) {
  const payload = await req.text();  // raw body for signature check
  const signature = req.headers.get('x-openwa-signature');
  
  // Verify
  if (!verifyWebhookSignature(payload, signature, webhookSecret)) {
    return new Response('Invalid signature', { status: 401 });
  }
  
  const event = JSON.parse(payload);
  
  // Persist message
  if (event.event === 'message.received') {
    await persistInboundMessage(event.data);
  }
  
  // Return 200 immediately (don't block OpenWA)
  return Response.json({ received: true });
}
```

## Step 4: Configure Redis on OpenWA VPS

If your OpenWA instance doesn't have Redis, add it to `docker-compose.yml`:

```yaml
redis:
  image: redis:7-alpine
  restart: unless-stopped
  command: redis-server --appendonly yes
  volumes:
    - ./redis:/data
```

And set env vars:
```bash
REDIS_ENABLED=true
REDIS_HOST=redis
REDIS_PORT=6379
```

Without Redis, Bull queues default to in-memory — webhook retries and delayed sends are lost on container restart.

## Step 5: Real-Time UI Updates

For live conversation updates without polling, add SSE (Server-Sent Events):

### Option A: SSE Endpoint

Create `app/api/whatsapp/events/route.ts`:

```typescript
import { NextRequest } from 'next/server';
import { requireAuth } from '@/lib/utils/roleGuard';

// In-memory event emitter (in production, use Redis pub/sub)
const clients = new Map<string, ReadableStreamDefaultController>();

export async function GET(req: NextRequest) {
  const { error } = await requireAuth();
  if (error) return error;

  const stream = new ReadableStream({
    start(controller) {
      const id = crypto.randomUUID();
      clients.set(id, controller);
      
      req.signal.addEventListener('abort', () => {
        clients.delete(id);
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

// Call this from the webhook handler
export function broadcast(event: string, data: unknown) {
  const message = `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
  for (const controller of clients.values()) {
    controller.enqueue(new TextEncoder().encode(message));
  }
}
```

### Option B: Polling (Simpler)

The conversations page already fetches messages periodically. Increase the interval:

```typescript
// In conversations/[chatId]/page.tsx
const POLL_INTERVAL = 5000; // 5 seconds instead of 30
```

## Step 6: Verify Webhook Delivery

```bash
# Check OpenWA logs for webhook dispatch
docker compose logs openwa | grep webhook

# Check CRM logs for inbound reception
# Vercel: look at function logs in Vercel dashboard
```
