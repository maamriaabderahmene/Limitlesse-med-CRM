# 07 — Conversations Page: Real-Time Messaging & Preview

## Problem

The conversations page at `/whatsapp/conversations` and `/whatsapp/conversations/[chatId]`:
1. Shows "No Session" even when connected (fixed in 04-hooks-polling-fix)
2. Doesn't show incoming messages without manual refresh
3. Chat list doesn't auto-update
4. Send button might fail due to session bridge issues

## Current Flow

```
Page Load → fetch("/api/whatsapp/session") → get session
         → fetch("/api/whatsapp/chats")     → get chat list
         → fetch("/api/whatsapp/messages")  → get messages (per chat)
         ↓
    Static display — no webhook → no updates
```

## Webhook-Enhanced Flow

```
WhatsApp message arrives
  → OpenWA detects via engine
  → WebhookManager dispatches "message.received"
  → Bull queue (Redis) → HTTP POST to CRM
  → CRM /api/whatsapp/webhooks/inbound
    → Persist to DB
    → Broadcast via SSE (Server-Sent Events)
    ↓
  Conversations page receives SSE event
  → Auto-appends message to chat
  → Updates chat list (last message, unread count)
```

## Step 1: SSE Integration in Conversations Page

Add a hook for SSE:

```typescript
// hooks/useWhatsAppEvents.ts
'use client';

import { useEffect, useRef, useCallback } from 'react';

interface SSEEvent {
  event: string;
  data: unknown;
}

export function useWhatsAppEvents(onEvent: (event: SSEEvent) => void) {
  const eventSourceRef = useRef<EventSource | null>(null);

  useEffect(() => {
    const es = new EventSource('/api/whatsapp/events');
    eventSourceRef.current = es;

    es.addEventListener('message.received', (e) => {
      onEvent({ event: 'message.received', data: JSON.parse(e.data) });
    });
    es.addEventListener('message.sent', (e) => {
      onEvent({ event: 'message.sent', data: JSON.parse(e.data) });
    });
    es.addEventListener('message.ack', (e) => {
      onEvent({ event: 'message.ack', data: JSON.parse(e.data) });
    });

    es.onerror = () => {
      // Reconnect is automatic with EventSource
      console.warn('SSE connection error, will retry...');
    };

    return () => es.close();
  }, [onEvent]);
}
```

## Step 2: SSE API Endpoint

Create `app/api/whatsapp/events/route.ts`:

```typescript
import { NextRequest } from 'next/server';
import { requireAuth } from '@/lib/utils/roleGuard';

const clients = new Set<ReadableStreamDefaultController>();

export async function GET(req: NextRequest) {
  const { error } = await requireAuth();
  if (error) return error;

  const stream = new ReadableStream({
    start(controller) {
      clients.add(controller);
      req.signal.addEventListener('abort', () => clients.delete(controller));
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

export function broadcastWhatsAppEvent(event: string, data: unknown) {
  const message = `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
  for (const c of clients) {
    try { c.enqueue(new TextEncoder().encode(message)); } catch { clients.delete(c); }
  }
}
```

## Step 3: Wire Webhook Handler to SSE

In `app/api/whatsapp/webhooks/inbound/route.ts`:

```typescript
import { broadcastWhatsAppEvent } from '../../events/route';

export async function POST(req: NextRequest) {
  // ... verify signature, persist message ...

  // Broadcast to connected clients
  if (event.event === 'message.received') {
    broadcastWhatsAppEvent('message.received', event.data);
  }

  return Response.json({ received: true });
}
```

## Step 4: Fetch Chats from OpenWA API

The conversations page should fetch live chats from OpenWA, not just DB records:

```typescript
// GET /api/whatsapp/sessions/{sessionId}/chats
// Returns: [{ id, name, isGroup, unreadCount, timestamp, lastMessage }]

async function fetchChats(sessionId: string) {
  const res = await fetch(
    `https://whatsapp.mmpharma.dev/api/sessions/${sessionId}/chats?limit=50`,
    { headers: { 'X-API-Key': process.env.OPENWA_API_KEY! } }
  );
  return res.json(); // bare array of ChatSummary
}
```

## Step 5: Proxy Chats Through CRM

Create `app/api/whatsapp/chats/route.ts`:

```typescript
import { NextRequest } from 'next/server';
import { requireAuth } from '@/lib/utils/roleGuard';
import { successResponse, errorResponse } from '@/lib/utils/apiResponse';
import { AgentSessionService } from '@/lib/services/agent.session.service';
import { openwa } from '@/lib/services/openwa.client';

export async function GET(req: NextRequest) {
  const { error, user } = await requireAuth();
  if (error) return error;

  const session = await AgentSessionService.getLiveStatus(user!.id);
  if (!session || session.status !== 'connected') {
    return errorResponse('NO_SESSION', 'No active session', 400);
  }

  try {
    const chats = await openwa.get(`/sessions/${session.openwaSessionId}/chats`);
    return successResponse(chats);
  } catch (err) {
    return errorResponse('CHATS_FAILED', 'Failed to fetch chats', 500);
  }
}
```

## Step 6: Message Status Sync

When a message is sent via `/api/whatsapp/send`, the OpenWA returns `{ messageId, timestamp }`. The CRM should:

1. Store the message with status `pending`
2. Listen for `message.ack` webhook events
3. Update status: `pending → sent → delivered → read`
4. Push update to conversations page via SSE

Webhook `message.ack` payload:
```json
{
  "event": "message.ack",
  "sessionId": "agent--mrahmdn5",
  "data": {
    "messageId": "true_xxx",
    "status": "server"  // server | device | read
  }
}
```

Map statuses: `server → sent`, `device → delivered`, `read → read`.
