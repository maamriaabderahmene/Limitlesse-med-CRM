# OpenWA Integration Plan — BizTrack CRM

## Overview

OpenWA is a self-hosted WhatsApp API gateway that exposes a RESTful HTTP API for interacting with WhatsApp. BizTrack CRM will integrate with OpenWA to send and receive WhatsApp messages, manage contacts, and provide automated communication with clients.

**Base URL:** `https://whatsapp.mmpharma.dev/api`

**Auth:** `X-API-Key` header

---

## Use Cases

### 1. Outbound Messaging (Transactional)

**When:** Triggering automated messages from any CRM entity (lead, client, invoice, survey).

**Endpoints used:**
- `POST /api/sessions/{sessionId}/messages/send-text`
- `POST /api/sessions/{sessionId}/messages/send-template`
- `POST /api/sessions/{sessionId}/messages/send-media` (image/document)

**Flow:**
```
CRM Event → Resolve phone number → Map to chatId → Choose template/text → POST to OpenWA
```

**Examples:**
- Send invoice notification to client
- Send survey link after appointment
- Send appointment reminder
- Send promotional campaign

**Implementation:**
```typescript
// lib/whatsapp/client.ts
export async function sendWhatsAppMessage(
  sessionId: string,
  chatId: string,
  text: string
): Promise<MessageResponseDto> {
  return api.post(`/sessions/${sessionId}/messages/send-text`, { chatId, text });
}
```

### 2. Bulk / Campaign Messaging

**When:** Sending the same message to multiple clients.

**Endpoints used:**
- `POST /api/sessions/{sessionId}/messages/send-bulk`
- `GET /api/sessions/{sessionId}/messages/batch/{batchId}`

**Flow:**
```
Select contacts → Build BulkMessageItemDto[] → POST send-bulk → Poll batch status → Report results
```

**Implementation:**
```typescript
export async function sendBulkMessages(
  sessionId: string,
  messages: BulkMessageItemDto[],
  options?: BulkMessageOptionsDto
): Promise<BulkMessageResponseDto> {
  return api.post(`/sessions/${sessionId}/messages/send-bulk`, { messages, options });
}
```

### 3. Inbound Message Handling (Webhooks)

**When:** Receiving incoming messages from clients.

**Endpoints used:**
- `POST /api/sessions/{sessionId}/webhooks`
- `PUT /api/sessions/{sessionId}/webhooks/{id}`

**Flow:**
```
Client sends message → OpenWA webhook → BizTrack webhook endpoint → Parse → Log/act
```

**Webhook events to subscribe to:**
- `message.received` — Incoming messages
- `message.ack` — Delivery confirmations
- `message.failed` — Failed sends
- `session.status` — Connection state changes

**Implementation:**
```typescript
// app/api/webhooks/whatsapp/route.ts
export async function POST(request: Request) {
  const signature = request.headers.get('X-Webhook-Signature');
  // Verify HMAC signature
  const body = await request.json();
  // Handle event based on body.event type
}
```

### 4. Contact Management

**When:** Looking up WhatsApp contacts, checking if a number is on WhatsApp.

**Endpoints used:**
- `GET /api/sessions/{sessionId}/contacts`
- `GET /api/sessions/{sessionId}/contacts/check/{number}`
- `GET /api/sessions/{sessionId}/contacts/{contactId}/profile-picture`

**Flow:**
```
Sync CRM contacts → Check numbers on WhatsApp → Store WhatsApp ID → Enable messaging
```

### 5. Session Lifecycle Management

**When:** Managing the WhatsApp connection (QR scan, start/stop, status monitoring).

**Endpoints used:**
- `POST /api/sessions` — Create
- `POST /api/sessions/{id}/start` — Connect
- `GET /api/sessions/{id}/qr` — Get QR
- `POST /api/sessions/{id}/pairing-code` — Pair via phone
- `GET /api/sessions/{id}` — Check status
- `POST /api/sessions/{id}/stop` — Disconnect

**Flow:**
```
Admin creates session → Gets QR code → Scans with WhatsApp → Status becomes "ready" → Ready for messaging
```

### 6. Group Management

**When:** Managing WhatsApp groups from CRM.

**Endpoints used:**
- `POST /api/sessions/{sessionId}/groups` — Create group
- participant add/remove/promote/demote
- `PUT .../subject` — Rename
- `PUT .../description` — Update description

**Use case:** Create support groups per client, manage team communication channels.

### 7. Templates

**When:** Storing reusable message templates with variables.

**Endpoints used:**
- `POST /api/sessions/{sessionId}/templates`
- `GET /api/sessions/{sessionId}/templates`
- `PUT /api/sessions/{sessionId}/templates/{id}`
- `POST /api/sessions/{sessionId}/messages/send-template`

**Flow:**
```
Design template → Store in OpenWA → Send with dynamic variables
```

---

## Architecture

```
┌──────────────┐     ┌──────────────┐     ┌──────────────┐
│   BizTrack   │────▶│  OpenWA API  │────▶│  WhatsApp    │
│   CRM App    │◀────│  Gateway     │◀────│  Cloud/Web   │
└──────────────┘     └──────────────┘     └──────────────┘
       │                    │
       │                    │
       ▼                    ▼
┌──────────────┐     ┌──────────────┐
│  Database    │     │  Webhook     │
│  (Messages,  │     │  Endpoint    │
│   Contacts)  │     │  (BizTrack)  │
└──────────────┘     └──────────────┘
```

---

## Data Model

### `WhatsAppSession`
```prisma
model WhatsAppSession {
  id          String   @id
  name        String   @unique
  status      String   // created | initializing | qr_ready | authenticating | ready | disconnected | failed
  phone       String?
  pushName    String?
  connectedAt DateTime?
  createdAt   DateTime @default(now())
  updatedAt   DateTime @updatedAt
}
```

### `WhatsAppMessage`
```prisma
model WhatsAppMessage {
  id             String   @id
  sessionId      String
  chatId         String
  messageId      String   // OpenWA messageId
  direction      String   // INBOUND | OUTBOUND
  type           String   // text | image | video | audio | document | location
  body           String?
  mediaUrl       String?
  status         String   // pending | sent | delivered | read | failed
  clientId       String?  // FK to CRM client
  createdAt      DateTime @default(now())
}
```

### `WhatsAppWebhook`
```prisma
model WhatsAppWebhook {
  id             String   @id
  sessionId      String
  url            String
  events         String[] // event types
  secret         String?
  active         Boolean  @default(true)
  lastTriggeredAt DateTime?
  createdAt      DateTime @default(now())
}
```

### `WhatsAppTemplate`
```prisma
model WhatsAppTemplate {
  id        String   @id
  sessionId String
  name      String
  body      String   // with {{variable}} placeholders
  header    String?
  footer    String?
  createdAt DateTime @default(now())
  updatedAt DateTime @updatedAt
}
```

---

## Integration Steps (Priority Order)

### Phase 1 — Foundation

- [ ] **Create API client** (`lib/whatsapp/client.ts`):
  - Base Axios/fetch instance with `X-API-Key` header
  - Error handling with retry logic (exponential backoff)
  - TypeScript types for all DTOs

- [ ] **Implement session management UI**:
  - Create/list sessions
  - Display QR code for scanning
  - Show connection status
  - Start/stop/disconnect controls
  - Pairing code alternative

- [ ] **Add Prisma models** for WhatsApp sessions, messages, templates, and webhooks

### Phase 2 — Core Messaging

- [ ] **Send text messages** from client/lead detail pages
  - "Send WhatsApp" action button
  - Message composer modal

- [ ] **Receive webhooks** and store incoming messages
  - Webhook endpoint (`/api/webhooks/whatsapp`)
  - HMAC signature verification
  - Store messages linked to CRM client

- [ ] **Message history view**
  - Display chat history for a client
  - Inbound and outbound messages in chronological order
  - Message status indicators

### Phase 3 — Templates & Campaigns

- [ ] **Template CRUD**:
  - Create/edit/delete templates
  - Variable substitution (`{{name}}`, `{{orderId}}`, etc.)

- [ ] **Send templated messages**:
  - Pick template from dropdown
  - Auto-fill variables from CRM data

- [ ] **Bulk messaging**:
  - Select multiple clients/leads
  - Choose template or custom text
  - Send and track batch progress
  - Report success/failure per recipient

### Phase 4 — Advanced Features

- [ ] **Media messaging**:
  - Send images, documents, audio from CRM file attachments
  - Upload file → get URL → send via OpenWA

- [ ] **Contact sync**:
  - Check all CRM client numbers against WhatsApp
  - Store WhatsApp ID in client profile
  - Display profile picture

- [ ] **Auto-reply / chatbot**:
  - Webhook → trigger automated replies based on keywords
  - Escalate to human agent when needed

- [ ] **Conversation view**:
  - Full WhatsApp-like chat interface in CRM
  - Real-time updates via webhooks
  - Agent assignment per conversation

---

## Error Handling & Retry Logic

```typescript
// lib/whatsapp/retry.ts
const RETRYABLE_STATUSES = [429, 500, 502, 503, 504];

export async function retryWithBackoff<T>(
  fn: () => Promise<T>,
  options: RetryOptions = {}
): Promise<T> {
  const { max = 5, base = 1000, jitter = true } = options;
  // ... exponential backoff with jitter
}
```

### Error Scenarios

| Error | Handling |
|-------|----------|
| `400` — Session not active | Reconnect session or warn user |
| `401` — Invalid API key | Alert admin, disable feature |
| `404` — Session not found | Re-fetch sessions list |
| `429` — Rate limited | Retry with backoff |
| `5xx` — Server error | Retry with backoff, then alert |
| Webhook delivery failure | Log and retry (configurable count) |

---

## Environment Variables

```env
OPENWA_BASE_URL=https://whatsapp.mmpharma.dev/api
OPENWA_API_KEY=owa_k1_...
OPENWA_WEBHOOK_SECRET=your-webhook-secret
OPENWA_DEFAULT_SESSION_ID=sess_...
```

---

## Security Considerations

1. **API Key storage:** Store `OPENWA_API_KEY` in server env vars, never client-side
2. **HMAC Verification:** Always verify `X-Webhook-Signature` on incoming webhooks
3. **IP Whitelisting:** Restrict OpenWA API key to BizTrack server IPs
4. **Rate Limiting:** Respect OpenWA rate limits with backoff/retry
5. **Session scoping:** Use API keys scoped to specific sessions where possible
6. **Audit logging:** Log all outbound messages for compliance

---

## Monitoring

- Track message delivery rates (sent vs failed)
- Monitor session connection status
- Alert on webhook delivery failures
- Track API key usage and expiry dates
- Monitor batch processing completion times
