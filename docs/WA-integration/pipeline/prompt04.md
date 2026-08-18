# Prompt 04 — Messages Bulk, History & Webhooks (15 Endpoints)

> **Scope:** Bulk send with BullMQ, batch tracking, message history, reactions, and webhook CRUD on OpenWA
> **Depends on:** Prompt 03 (Messages Core)
> **Outputs:** 15 API routes + BullMQ queue + webhook service layer

---

## YOUR TASK

Implement bulk messaging, message history fetching, reactions, and webhook configuration on the OpenWA side. Every endpoint must produce: DB model method, service class method, API route handler.

---

## ENDPOINT CHECKLIST

| # | Method | Path | DB | API | UI | UseCase |
|---|--------|------|----|-----|----|---------|
| 27 | POST | `/api/sessions/:sessionId/messages/send-product` | ☐ | ☐ | ☐ | ☐ |
| 28 | POST | `/api/sessions/:sessionId/messages/send-catalog` | ☐ | ☐ | ☐ | ☐ |
| 32 | GET | `/api/sessions/:sessionId/messages/:chatId/history` | ☐ | ☐ | ☐ | ☐ |
| 33 | GET | `/api/sessions/:sessionId/messages/:chatId/:msgId/reactions` | ☐ | ☐ | ☐ | ☐ |
| 35 | POST | `/api/sessions/:sessionId/messages/send-bulk` | ☐ | ☐ | ☐ | ☐ |
| 36 | GET | `/api/sessions/:sessionId/messages/batch/:batchId` | ☐ | ☐ | ☐ | ☐ |
| 37 | POST | `/api/sessions/:sessionId/messages/batch/:batchId/cancel` | ☐ | ☐ | ☐ | ☐ |
| 39 | POST | `/api/sessions/:sessionId/webhooks` | ☐ | ☐ | ☐ | ☐ |
| 40 | GET | `/api/sessions/:sessionId/webhooks` | ☐ | ☐ | ☐ | ☐ |
| 41 | GET | `/api/sessions/:sessionId/webhooks/:id` | ☐ | ☐ | ☐ | ☐ |
| 42 | PUT | `/api/sessions/:sessionId/webhooks/:id` | ☐ | ☐ | ☐ | ☐ |
| 43 | DELETE | `/api/sessions/:sessionId/webhooks/:id` | ☐ | ☐ | ☐ | ☐ |
| 44 | POST | `/api/sessions/:sessionId/webhooks/:id/test` | ☐ | ☐ | ☐ | ☐ |
| 45 | GET | `/api/webhooks/delivery-failures` | ☐ | ☐ | ☐ | ☐ |
| 46 | GET | `/api/webhooks` | ☐ | ☐ | ☐ | ☐ |

---

## CRM USE CASE

Marketing blasts to 1,000 verified patients; auto-throttle at 2s per message; cancel mid-flight; audit trail visible in Campaigns tab.

---

## IMPLEMENTATION DETAILS

### 1. Bulk Send Queue

**File:** `src/lib/queues/bulkSend.queue.ts`

Use BullMQ with Redis:

```typescript
import { Queue, Worker } from 'bullmq';

export const bulkSendQueue = new Queue('bulk-whatsapp-messages', {
  connection: { url: env.REDIS_URL },
});

// Worker that processes each individual message
const bulkSendWorker = new Worker('bulk-whatsapp-messages', async (job) => {
  const { sessionId, to, message, delayMs } = job.data;
  
  // Apply rate limiting delay
  await new Promise(r => setTimeout(r, delayMs));
  
  try {
    const result = await MessagesService.sendText(sessionId, to, message);
    // Update broadcast progress
    await WhatsAppBroadcast.findOneAndUpdate(
      { batchId: job.data.batchId },
      { $inc: { sent: 1 } }
    );
    return { success: true, messageId: result.id };
  } catch (err) {
    await WhatsAppBroadcast.findOneAndUpdate(
      { batchId: job.data.batchId },
      { $inc: { failed: 1 } }
    );
    return { success: false, error: err.message };
  }
}, {
  connection: { url: env.REDIS_URL },
  concurrency: 1, // Process one at a time for rate limiting
});
```

### 2. Bulk Send API

**File:** `src/app/api/whatsapp/send-bulk/route.ts`

```typescript
// POST /api/whatsapp/send-bulk
// Body: {
//   to: string[], // phone numbers
//   message: string,
//   type: 'text' | 'image' | 'template',
//   mediaUrl?: string,
//   templateName?: string,
//   vars?: Record<string, string>,
//   delayMs?: number, // default 2000ms
//   preview?: boolean, // dry-run mode
// }

export async function POST(req: Request) {
  const user = await getAuthUser(req);
  const session = await AgentWhatsAppSession.findOne({ agentId: user.id });
  if (!session) return errorResponse('No WhatsApp session', 400);
  
  const body = await req.json();
  const { to, message, type, mediaUrl, templateName, vars, delayMs = 2000, preview = false } = body;
  
  if (preview) {
    return successResponse({
      preview: to.slice(0, 3).map(n => ({ number: n, preview: interpolateTemplate(message, vars) })),
      total: to.length,
      estimatedDuration: `${Math.ceil((to.length * delayMs) / 1000)} seconds`,
    });
  }
  
  // Generate batch ID
  const batchId = crypto.randomUUID();
  
  // Create broadcast record
  await WhatsAppBroadcast.create({
    batchId,
    sessionId: session.openwaSessionId,
    agentId: user.id,
    totalMessages: to.length,
    sent: 0,
    failed: 0,
    status: 'queued',
  });
  
  // Queue each message
  for (const phone of to) {
    await bulkSendQueue.add(`bulk-${batchId}`, {
      batchId,
      sessionId: session.openwaSessionId,
      to: phone,
      message,
      type,
      mediaUrl,
      templateName,
      vars,
      delayMs,
    }, {
      attempts: 3,
      backoff: { type: 'exponential', delay: 5000 },
    });
  }
  
  await WhatsAppBroadcast.findOneAndUpdate({ batchId }, { status: 'running' });
  
  return successResponse({ batchId, total: to.length, status: 'running' });
}
```

### 3. Batch Status API

**File:** `src/app/api/whatsapp/batch/[batchId]/route.ts` and `[batchId]/cancel/route.ts`

```typescript
// GET /api/whatsapp/batch/:batchId
// Returns current progress from WhatsAppBroadcast collection

// POST /api/whatsapp/batch/:batchId/cancel
// Marks batch as 'cancelled', stops queue processing
```

### 4. Message History API

**File:** `src/app/api/whatsapp/messages/[chatId]/route.ts`

```typescript
// GET /api/whatsapp/messages/:chatId?limit=50&offset=0
// Returns messages from MongoDB (NOT from OpenWA)
// This is the FAST path — always serve from local cache

export async function GET(req: Request, { params }: { params: { chatId: string } }) {
  const { searchParams } = new URL(req.url);
  const limit = parseInt(searchParams.get('limit') || '50');
  const offset = parseInt(searchParams.get('offset') || '0');
  
  const user = await getAuthUser(req);
  const session = await AgentWhatsAppSession.findOne({ agentId: user.id });
  
  const messages = await WhatsAppMessage
    .find({ sessionId: session.openwaSessionId, chatId: params.chatId })
    .sort({ timestamp: -1 })
    .skip(offset)
    .limit(limit)
    .lean();
  
  const total = await WhatsAppMessage.countDocuments({
    sessionId: session.openwaSessionId,
    chatId: params.chatId,
  });
  
  return successResponse(messages, { total, limit, offset });
}
```

### 5. Reactions API

**File:** `src/app/api/whatsapp/messages/[chatId]/[msgId]/reactions/route.ts`

```typescript
// GET /api/whatsapp/messages/:chatId/:msgId/reactions
// Returns reactions from OpenWA for a specific message
```

### 6. Webhook CRUD Service

**File:** `src/lib/services/openwa.webhooks.ts`

```typescript
export const WebhooksService = {
  async create(sessionId: string, config: WebhookConfig) {
    return openwa.post(`/sessions/${sessionId}/webhooks`, config);
  },
  async list(sessionId: string) {
    return openwa.get(`/sessions/${sessionId}/webhooks`);
  },
  async get(sessionId: string, webhookId: string) {
    return openwa.get(`/sessions/${sessionId}/webhooks/${webhookId}`);
  },
  async update(sessionId: string, webhookId: string, config: Partial<WebhookConfig>) {
    return openwa.put(`/sessions/${sessionId}/webhooks/${webhookId}`, config);
  },
  async delete(sessionId: string, webhookId: string) {
    return openwa.delete(`/sessions/${sessionId}/webhooks/${webhookId}`);
  },
  async test(sessionId: string, webhookId: string) {
    return openwa.post(`/sessions/${sessionId}/webhooks/${webhookId}/test`);
  },
  async getDeliveryFailures() {
    return openwa.get('/api/webhooks/delivery-failures');
  },
  async listGlobal() {
    return openwa.get('/api/webhooks');
  },
};

interface WebhookConfig {
  url: string;
  events: string[];
  secret?: string;
  retries?: number;
  customHeaders?: Record<string, string>;
  allowedIps?: string[];
}
```

### 7. Webhook Persistence

Every webhook registered with OpenWA must be saved locally:

```typescript
// On create/update
await WhatsAppWebhook.create({
  openwaId: result.id,
  sessionId,
  url: config.url,
  events: config.events,
  secret: config.secret, // DO NOT ENCRYPT YET — store raw
  filters: config.filters || {},
  status: 'active',
});
```

---

## VERIFICATION

1. Bulk send queues messages with correct delay
2. Batch progress is trackable via `GET /api/whatsapp/batch/:batchId`
3. Cancel stops further processing
4. Message history serves from MongoDB (sub-100ms)
5. Webhook CRUD mirrors to both OpenWA and local DB
6. Delivery failures are queryable
7. All audit events are logged
8. `npx tsc --noEmit` passes

---

## STOP CONDITION

All 15 endpoint checkboxes ✅. Bulk send of 5 test messages completes with correct audit trail. Webhook CRUD (create, read, update, delete, test) works end-to-end.
