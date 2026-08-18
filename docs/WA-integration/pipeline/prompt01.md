# Prompt 01 — Foundation & Cross-Cutting Infrastructure

> **Scope:** Everything that ALL other prompts depend on. Build this first. Nothing else works without it.
> **Depends on:** Nothing (first prompt)
> **Outputs:** 8 files + 15 Mongoose models + Zod schemas

---

## YOUR TASK

Implement the complete cross-cutting infrastructure layer for the OpenWA WhatsApp CRM integration. This includes the typed environment config, the HTTP client for OpenWA, error handling, retry logic, idempotency, audit logging, all Mongoose models, all Zod validators, and the base React hooks.

---

## CONTEXT

- **OpenWA Base URL:** `https://whatsapp.mmpharma.dev/api`
- **Auth:** Every request needs `X-API-Key` header
- **Tech:** Next.js 14 + MongoDB/Mongoose + Zod + TanStack Query
- **Rules:** API key NEVER touches frontend. All OpenWA calls are server-side.

---

## FILES TO CREATE

### 1. Environment Config
**File:** `src/lib/whatsapp/env.ts`

Create a typed environment object. Read from `process.env`. Throw at startup if required vars are missing.

```typescript
import { z } from 'zod';

const envSchema = z.object({
  OPENWA_BASE_URL: z.string().url().default('https://whatsapp.mmpharma.dev/api'),
  OPENWA_API_KEY: z.string().min(1),
  OPENWA_ADMIN_KEY: z.string().min(1).optional(),
  WEBHOOK_SIGNING_SECRET: z.string().min(1).optional(),
  REDIS_URL: z.string().url().optional(),
  MONGODB_URI: z.string().min(1),
  NEXTAUTH_SECRET: z.string().min(1),
  CLOUDINARY_CLOUD_NAME: z.string().optional(),
  CLOUDINARY_API_KEY: z.string().optional(),
  CLOUDINARY_API_SECRET: z.string().optional(),
});

export const env = envSchema.parse(process.env);
```

### 2. OpenWA HTTP Client
**File:** `src/lib/services/openwa.client.ts`

Implement the `OpenWAClient` class:
- Uses `fetch` (native, NOT axios)
- Adds `X-API-Key` header to every request
- JSON body serialization
- Response parsing
- Error throwing on non-2xx

```typescript
class OpenWAClient {
  constructor(private apiKey: string = env.OPENWA_API_KEY) {}

  private async request<T>(method: string, endpoint: string, body?: unknown): Promise<T> {
    const url = `${env.OPENWA_BASE_URL}${endpoint}`;
    const res = await fetch(url, {
      method,
      headers: {
        'Content-Type': 'application/json',
        'X-API-Key': this.apiKey,
      },
      body: body ? JSON.stringify(body) : undefined,
    });
    if (!res.ok) {
      const text = await res.text().catch(() => 'Unknown error');
      throw new OpenWAError(res.status, text);
    }
    return res.status === 204 ? (undefined as T) : res.json();
  }

  get<T>(endpoint: string) { return this.request<T>('GET', endpoint); }
  post<T>(endpoint: string, body?: unknown) { return this.request<T>('POST', endpoint, body); }
  put<T>(endpoint: string, body?: unknown) { return this.request<T>('PUT', endpoint, body); }
  delete<T>(endpoint: string) { return this.request<T>('DELETE', endpoint); }
}

export const openwa = new OpenWAClient();
```

### 3. Error Model
**File:** `src/lib/whatsapp/error.ts`

```typescript
export class OpenWAError extends Error {
  constructor(
    public readonly status: number,
    message: string,
    public readonly retryable: boolean = [429, 500, 502, 503, 504].includes(status)
  ) {
    super(message);
    this.name = 'OpenWAError';
  }
}

export function mapOpenWAError(status: number, message: string): OpenWAError {
  const retryable = [429, 500, 502, 503, 504].includes(status);
  return new OpenWAError(status, message, retryable);
}
```

### 4. Retry Helper
**File:** `src/lib/whatsapp/retry.ts`

```typescript
export async function retryWithBackoff<T>(
  fn: () => Promise<T>,
  options: { maxRetries?: number; baseMs?: number; jitter?: boolean } = {}
): Promise<T> {
  const { maxRetries = 5, baseMs = 1000, jitter = true } = options;
  let lastError: Error | undefined;

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await fn();
    } catch (err) {
      lastError = err instanceof Error ? err : new Error(String(err));
      if (err instanceof OpenWAError && !err.retryable) throw err;
      if (attempt >= maxRetries) break;

      const delay = baseMs * Math.pow(2, attempt) * (jitter ? 0.5 + Math.random() : 1);
      await new Promise((r) => setTimeout(r, delay));
    }
  }
  throw lastError!;
}
```

### 5. Idempotency Helper
**File:** `src/lib/whatsapp/idempotency.ts`

```typescript
// For webhook deduplication
// Uses MongoDB unique index on (messageId, eventType)
export async function isDuplicateEvent(messageId: string, eventType: string): Promise<boolean> {
  const { default: WhatsAppMessage } = await import('@/models/WhatsAppMessage');
  const existing = await WhatsAppMessage.findOne({ openwaMessageId: messageId, eventType });
  return !!existing;
}
```

### 6. Audit Logging
**File:** `src/lib/whatsapp/audit.ts`

Every action that hits OpenWA must be logged to the `audit_logs` collection with:
- `actor` (user ID)
- `action` (e.g., `message.sent`, `session.started`)
- `status` (`success` | `error`)
- `request` (body sent)
- `response` (body received)
- `latencyMs` (request duration)

### 7. Mongoose Models
**Files:** `src/models/*.ts` — Create ALL of the following:

Create each model with proper TypeScript interfaces, Mongoose schemas, indexes, and validations:

| Model | Key Fields | Indexes |
|-------|-----------|---------|
| `AgentWhatsAppSession` | agentId, openwaSessionId, name, phoneNumber, pushName, status, qrCode | agentId (unique), openwaSessionId (unique) |
| `WhatsAppMessage` | sessionId, chatId, fromMe, body, type, mediaUrl, mediaMime, quotedMessageId, timestamp, direction, status | (sessionId, chatId, timestamp desc) compound |
| `WhatsAppConversation` | sessionId, chatId, contactName, contactPhone, lastMessage, unreadCount, labels | (sessionId, chatId) unique |
| `WhatsAppTemplate` | openwaId, sessionId, name, body, header, footer, varsSchema | (sessionId, name) |
| `WhatsAppWebhook` | openwaId, sessionId, url, events, secret(encrypted), filters, status | sessionId |
| `WhatsAppContact` | openwaId, sessionId, phone, pushName, profilePicUrl, isBlocked, isBusiness | (sessionId, phone) |
| `WhatsAppGroup` | openwaId, sessionId, name, subject, description, participants | sessionId |
| `WhatsAppLabel` | openwaId, name, colorHex, sessionId | sessionId |
| `WhatsAppChannel` | openwaId, sessionId, name, handle, subscriberCount | sessionId |
| `WhatsAppStatus` | openwaId, sessionId, contactId, type, contentUrl, timestamp | sessionId |
| `WhatsAppProduct` | openwaId, sessionId, name, description, price, currency, imageUrl | sessionId |
| `WhatsAppBroadcast` | sessionId, batchId, totalMessages, sent, failed, status | batchId (unique) |
| `WhatsAppInstalledPlugin` | openwaId, name, version, status, scope, config | name |
| `WhatsAppApiKey` | openwaId, name, role, allowedSessions, expiresAt | name |
| `WhatsAppDeliveryFailure` | webhookId, sessionId, request, response, failCount | (webhookId, createdAt) |
| `ContactNote` | clientId, note, createdBy | (clientId, createdAt desc) |
| `Product` | name, description, price, currency, category, brand, isActive, variationGroups | category |
| `Client` | (extend existing) Add ownerId, createdBy, purchases[] with items | ownerId |

For each model:
- Define the TypeScript interface extending mongoose.Document
- Define the Mongoose Schema with proper types, defaults, and validators
- Export the model as `export default mongoose.model<Interface>('Name', schema)`
- Register in `src/models/index.ts`

### 8. Zod Validators
**Files:** `src/lib/validators/*.ts`

Create Zod schemas for EVERY endpoint. Each schema must have:
- Input validation (body/query params)
- Type inference (`export type CreateSessionInput = z.infer<typeof createSessionSchema>`)

Create these validator files:
- `session.ts` — createSession, updateSession, sessionQuery
- `message.ts` — sendText, sendTemplate, sendMedia, sendBulk, reply, forward, react, deleteMessage
- `contact.ts` — contactQuery, blockContact
- `group.ts` — createGroup, updateGroup, participantAction
- `template.ts` — createTemplate, updateTemplate
- `webhook.ts` — createWebhook, updateWebhook, webhookFilters
- `campaign.ts` — createCampaign, campaignQuery
- `label.ts` — labelAction
- `channel.ts` — channelSubscribe
- `status.ts` — sendStatus

### 9. Base React Hooks
**Files:** `src/hooks/*.ts`

| Hook | Purpose |
|------|---------|
| `useOpenWA<T>` | Wrapper around TanStack useQuery with loading/error/data |
| `useAgentSession` | Session state with route-aware polling (SEE BELOW) |
| `useWhatsAppEligibility` | Lightweight check for non-WhatsApp pages |

**`useAgentSession.ts` — CRITICAL:**

This hook uses `usePathname` from Next.js to determine polling behavior:

```typescript
const POLLING_PREFIXES = ['/whatsapp/signin', '/whatsapp/templates', '/whatsapp/chat', '/whatsapp/history'];
const CHECK_ONCE_PREFIXES = ['/whatsapp/clients', '/whatsapp/businesses', '/whatsapp/conversations'];
```

- **Polling pages** (signin, templates, chat): Poll every 3s during startup, 30s when connected
- **Check-once pages** (clients, businesses, conversations): Single fetch on mount, no polling
- **Idle pages** (everything else): Zero API calls

Return type:
```typescript
interface SessionState {
  id: string | null;
  openwaSessionId: string | null;
  name: string;
  status: 'stopped' | 'starting' | 'connected' | 'disconnected' | 'error' | null;
  phoneNumber: string | null;
  qrCode: string | null;
  loading: boolean;
  error: string | null;
  hasSession: boolean; // true if openwaSessionId is set
}
```

**`useWhatsAppEligibility.ts`:**
- Single `GET /api/whatsapp/session` on mount
- No polling, no intervals
- Returns `{ canSend, isLoading, phoneNumber, sessionId, error }`

### 10. Config File
**File:** `src/config/openwa.ts`

```typescript
export const openwaConfig = {
  baseUrl: process.env.OPENWA_BASE_URL || 'https://whatsapp.mmpharma.dev/api',
  apiKey: process.env.OPENWA_API_KEY || '',
  webhookSecret: process.env.OPENWA_WEBHOOK_SECRET || '',
  webhookUrl: process.env.OPENWA_WEBHOOK_URL || '',
  defaultDelayMs: 2000,
  maxRetries: 3,
};
```

---

## VERIFICATION

Run these checks before proceeding to Prompt 02:

1. `npx tsc --noEmit` passes with zero errors
2. `vitest run src/lib/whatsapp` passes (test the retry logic, error mapping, env parsing)
3. `OpenWAClient` has `.get()`, `.post()`, `.put()`, `.delete()` methods
4. All 18 Mongoose models are exported from `src/models/index.ts`
5. All Zod schemas have corresponding TypeScript inferred types
6. `env.ts` throws a clear error if `OPENWA_API_KEY` or `MONGODB_URI` is missing
7. `useAgentSession` has POLLING_PREFIXES and CHECK_ONCE_PREFIXES defined

---

## STOP CONDITION

Do NOT proceed to the next prompt until ALL verification checks pass. Every subsequent prompt depends on the files created here.
