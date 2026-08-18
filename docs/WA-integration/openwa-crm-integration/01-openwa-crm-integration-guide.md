# OpenWA — CRM Integration Guide

> **Version:** 1.0  
> **OpenWA Host:** `https://whatsapp.mmpharma.dev/`  
> **API Base URL:** `https://whatsapp.mmpharma.dev/api`  
> **Repo:** [github.com/rmyndharis/OpenWA](https://github.com/rmyndharis/OpenWA)  
> **License:** MIT (100% free, open source, self-hosted)

---

## Table of Contents

1. [Architecture Overview](#architecture-overview)
2. [Authentication](#authentication)
3. [Base Configuration](#base-configuration)
4. [Session Lifecycle](#session-lifecycle)
5. [Messaging APIs](#messaging-apis)
6. [Contact Verification](#contact-verification)
7. [Templates](#templates)
8. [Webhooks for Inbound Messages](#webhooks)
9. [Per-Agent Session Model](#per-agent-session-model)
10. [Error Handling](#error-handling)
11. [Security Best Practices](#security-best-practices)

---

## Architecture Overview

```
┌─────────────────────────────────────────────────────────────────────────┐
│                              CRM Frontend                                │
│  ┌──────────────┐ ┌──────────────┐ ┌──────────────┐ ┌──────────────┐   │
│  │  WhatsApp    │ │  Templates   │ │   Clients    │ │  Businesses  │   │
│  │   SignIn     │ │   (Saved)    │ │  (/w WA col) │ │  (/w WA col) │   │
│  └──────┬───────┘ └──────┬───────┘ └──────┬───────┘ └──────┬───────┘   │
│         └─────────────────┴─────────────────┴─────────────────┘          │
│                                    │                                     │
│                           ┌────────┴────────┐                            │
│                           │  Agent Session  │                            │
│                           │   Manager       │                            │
│                           │ (Start/Pause/   │                            │
│                           │    Delete)      │                            │
│                           └────────┬────────┘                            │
└────────────────────────────────────┼────────────────────────────────────┘
                                     │
                    ┌────────────────┼────────────────┐
                    │    OpenWA API  │  (REST + JSON)  │
                    │  ┌─────────────┴─────────────┐  │
                    │  │   https://whatsapp.       │  │
                    │  │      mmpharma.dev/api     │  │
                    │  └───────────────────────────┘  │
                    │         (NestJS + Baileys)       │
                    └─────────────────────────────────┘
```

### Data Flow

| Direction | Flow | Purpose |
|-----------|------|---------|
| Outbound | CRM → OpenWA API | Send messages, manage sessions, check numbers |
| Inbound | OpenWA Webhook → CRM | Receive messages, delivery receipts, presence |
| Verification | CRM → OpenWA → WhatsApp | Check if phone is on WhatsApp |

---

## Authentication

All requests to OpenWA require an `X-API-Key` header.

### Headers

```http
X-API-Key: YOUR_OPENWA_API_KEY
Content-Type: application/json
```

### Getting an API Key

The OpenWA admin creates API keys via the dashboard or API:

```http
POST https://whatsapp.mmpharma.dev/api/auth/api-keys
Content-Type: application/json
X-API-Key: ADMIN_KEY

{
  "name": "CRM Integration Key",
  "role": "admin",
  "allowedIps": ["YOUR_CRM_SERVER_IP"]
}
```

### Validating a Key

```http
POST https://whatsapp.mmpharma.dev/api/auth/validate
Content-Type: application/json

{
  "apiKey": "owa_k1_a1b2c3d4e5f6..."
}
```

Response:
```json
{
  "valid": true,
  "key": {
    "id": "key-uuid",
    "name": "CRM Integration Key",
    "role": "admin",
    "isActive": true
  }
}
```

### Storing the API Key in CRM

Store the OpenWA API key in your CRM environment variables:

```env
# .env
OPENWA_BASE_URL=https://whatsapp.mmpharma.dev/api
OPENWA_API_KEY=owa_k1_your_key_here
```

---

## Base Configuration

### CRM Service Configuration

```typescript
// config/openwa.ts
export const openwaConfig = {
  baseUrl: process.env.OPENWA_BASE_URL || 'https://whatsapp.mmpharma.dev/api',
  apiKey: process.env.OPENWA_API_KEY || '',
  webhookSecret: process.env.OPENWA_WEBHOOK_SECRET || '',
  webhookUrl: process.env.OPENWA_WEBHOOK_URL || 'https://your-crm.com/api/webhooks/whatsapp',
  defaultDelayMs: 2000,        // Delay between bulk messages
  maxRetries: 3,
};
```

### OpenWA API Client

```typescript
// services/openwa.client.ts
import { openwaConfig } from '../config/openwa';

export class OpenWAClient {
  private baseUrl: string;
  private apiKey: string;

  constructor() {
    this.baseUrl = openwaConfig.baseUrl;
    this.apiKey = openwaConfig.apiKey;
  }

  private async request<T>(
    method: string,
    endpoint: string,
    body?: Record<string, unknown>
  ): Promise<T> {
    const url = `${this.baseUrl}${endpoint}`;
    const response = await fetch(url, {
      method,
      headers: {
        'Content-Type': 'application/json',
        'X-API-Key': this.apiKey,
      },
      body: body ? JSON.stringify(body) : undefined,
    });

    if (!response.ok) {
      const error = await response.json();
      throw new Error(`OpenWA Error ${response.status}: ${error.message}`);
    }

    return response.json() as Promise<T>;
  }

  get<T>(endpoint: string) {
    return this.request<T>('GET', endpoint);
  }

  post<T>(endpoint: string, body?: Record<string, unknown>) {
    return this.request<T>('POST', endpoint, body);
  }

  put<T>(endpoint: string, body?: Record<string, unknown>) {
    return this.request<T>('PUT', endpoint, body);
  }

  delete<T>(endpoint: string) {
    return this.request<T>('DELETE', endpoint);
  }
}

export const openwa = new OpenWAClient();
```

---

## Session Lifecycle

A **Session** represents one WhatsApp account connection. In the CRM, each agent has their own session.

### Session States

```
STOPPED → STARTING → CONNECTED → DISCONNECTED
             ↑___________↓
```

| Status | Description |
|--------|-------------|
| `stopped` | Session created but not running |
| `starting` | Session is initializing, QR code may be available |
| `connected` | WhatsApp connected and ready to send/receive |
| `disconnected` | Connection lost, needs restart |
| `error` | Error state, check `lastError` |

### Session CRUD

```typescript
// services/openwa.sessions.ts
import { openwa } from './openwa.client';

export interface Session {
  id: string;
  name: string;
  status: 'stopped' | 'starting' | 'connected' | 'disconnected' | 'error';
  phone?: string;
  pushName?: string;
  connectedAt?: string;
  lastActive?: string;
  lastError?: string;
  createdAt: string;
  updatedAt: string;
}

export const SessionService = {
  /** Create a new session for an agent */
  async create(name: string, phoneNumber?: string): Promise<Session> {
    return openwa.post<Session>('/sessions', {
      name,
      config: phoneNumber ? { phoneNumber } : undefined,
    });
  },

  /** List all sessions */
  async list(limit = 100, offset = 0): Promise<Session[]> {
    return openwa.get<Session[]>(`/sessions?limit=${limit}&offset=${offset}`);
  },

  /** Get a single session */
  async get(id: string): Promise<Session> {
    return openwa.get<Session>(`/sessions/${id}`);
  },

  /** Start a session (agent clicks "Start") */
  async start(id: string): Promise<{ id: string; status: string; message: string }> {
    return openwa.post(`/sessions/${id}/start`);
  },

  /** Stop a session (agent clicks "Pause") */
  async stop(id: string): Promise<{ id: string; status: string; message: string }> {
    return openwa.post(`/sessions/${id}/stop`);
  },

  /** Force-kill a stuck session */
  async forceKill(id: string): Promise<{ message: string; id: string }> {
    return openwa.post(`/sessions/${id}/force-kill`);
  },

  /** Delete a session (agent clicks "Delete") */
  async delete(id: string): Promise<void> {
    return openwa.delete(`/sessions/${id}`);
  },

  /** Get QR code for scanning */
  async getQR(id: string): Promise<{ qrCode: string; status: string }> {
    return openwa.get(`/sessions/${id}/qr`);
  },

  /** Get pairing code (alternative to QR) */
  async getPairingCode(id: string, phoneNumber: string): Promise<{ pairingCode: string; status: string }> {
    return openwa.post(`/sessions/${id}/pairing-code`, { phoneNumber });
  },
};
```

### QR Code Polling

```typescript
// hooks/useSessionQR.ts
import { useState, useEffect, useCallback } from 'react';
import { SessionService } from '../services/openwa.sessions';

export function useSessionQR(sessionId: string) {
  const [qrCode, setQrCode] = useState<string | null>(null);
  const [status, setStatus] = useState<string>('waiting');
  const [error, setError] = useState<string | null>(null);

  const pollQR = useCallback(async () => {
    try {
      const result = await SessionService.getQR(sessionId);
      setQrCode(result.qrCode);
      setStatus(result.status);

      if (result.status === 'connected') {
        return true; // Stop polling
      }
      return false;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to fetch QR');
      return false;
    }
  }, [sessionId]);

  useEffect(() => {
    const interval = setInterval(async () => {
      const done = await pollQR();
      if (done) clearInterval(interval);
    }, 3000);

    return () => clearInterval(interval);
  }, [pollQR]);

  return { qrCode, status, error, refresh: pollQR };
}
```

---

## Messaging APIs

### Send Text Message

```typescript
// services/openwa.messages.ts
export const MessageService = {
  /** Send a text message */
  async sendText(sessionId: string, chatId: string, text: string) {
    return openwa.post(`/sessions/${sessionId}/messages/send-text`, {
      chatId: `${chatId}@c.us`,
      text,
    });
  },

  /** Send using a saved template */
  async sendTemplate(
    sessionId: string,
    chatId: string,
    templateName: string,
    vars: Record<string, string>
  ) {
    return openwa.post(`/sessions/${sessionId}/messages/send-template`, {
      chatId: `${chatId}@c.us`,
      templateName,
      vars,
    });
  },

  /** Send an image */
  async sendImage(sessionId: string, chatId: string, url: string, caption?: string) {
    return openwa.post(`/sessions/${sessionId}/messages/send-image`, {
      chatId: `${chatId}@c.us`,
      url,
      caption,
    });
  },

  /** Send a document */
  async sendDocument(sessionId: string, chatId: string, url: string, filename: string, caption?: string) {
    return openwa.post(`/sessions/${sessionId}/messages/send-document`, {
      chatId: `${chatId}@c.us`,
      url,
      filename,
      caption,
    });
  },

  /** Send bulk messages to multiple recipients */
  async sendBulk(
    sessionId: string,
    messages: Array<{
      chatId: string;
      type: 'text' | 'image' | 'video' | 'audio' | 'document';
      content: Record<string, unknown>;
      variables?: Record<string, string>;
    }>,
    options?: {
      delayBetweenMessages?: number;
      randomizeDelay?: boolean;
      stopOnError?: boolean;
    }
  ) {
    return openwa.post(`/sessions/${sessionId}/messages/send-bulk`, {
      messages: messages.map((m) => ({
        ...m,
        chatId: m.chatId.includes('@') ? m.chatId : `${m.chatId}@c.us`,
      })),
      options: {
        delayBetweenMessages: 2000,
        randomizeDelay: true,
        stopOnError: false,
        ...options,
      },
    });
  },

  /** Get bulk batch status */
  async getBatchStatus(sessionId: string, batchId: string) {
    return openwa.get(`/sessions/${sessionId}/messages/batch/${batchId}`);
  },

  /** Cancel a running batch */
  async cancelBatch(sessionId: string, batchId: string) {
    return openwa.post(`/sessions/${sessionId}/messages/batch/${batchId}/cancel`);
  },
};
```

---

## Contact Verification

### Check if a Phone Number is on WhatsApp

This is the core feature for the **WhatsApp Status Column** in Clients/Businesses tables.

```typescript
// services/openwa.contacts.ts
export const ContactService = {
  /** Check if a phone number is registered on WhatsApp */
  async checkWhatsApp(sessionId: string, number: string): Promise<{
    number: string;
    registered: boolean;
    jid?: string;
  }> {
    // Strip non-numeric characters
    const cleanNumber = number.replace(/\D/g, '');
    return openwa.get(`/sessions/${sessionId}/contacts/check/${cleanNumber}`);
  },

  /** Batch check multiple numbers */
  async checkWhatsAppBatch(
    sessionId: string,
    numbers: string[]
  ): Promise<Array<{ number: string; registered: boolean; jid?: string }>> {
    const results = await Promise.allSettled(
      numbers.map((n) => this.checkWhatsApp(sessionId, n))
    );
    return results.map((result, i) =>
      result.status === 'fulfilled'
        ? result.value
        : { number: numbers[i], registered: false }
    );
  },

  /** Get profile picture */
  async getProfilePicture(sessionId: string, contactId: string) {
    return openwa.get(`/sessions/${sessionId}/contacts/${contactId}/profile-picture`);
  },
};
```

### WhatsApp Status Check Hook (React)

```typescript
// hooks/useWhatsAppStatus.ts
import { useState, useEffect } from 'react';
import { ContactService } from '../services/openwa.contacts';

export interface WhatsAppStatus {
  registered: boolean;
  checking: boolean;
  error: string | null;
}

export function useWhatsAppStatus(
  sessionId: string | undefined,
  phoneNumber: string | undefined
): WhatsAppStatus {
  const [status, setStatus] = useState<WhatsAppStatus>({
    registered: false,
    checking: false,
    error: null,
  });

  useEffect(() => {
    if (!sessionId || !phoneNumber) {
      setStatus({ registered: false, checking: false, error: null });
      return;
    }

    let cancelled = false;

    async function check() {
      setStatus((s) => ({ ...s, checking: true, error: null }));
      try {
        const result = await ContactService.checkWhatsApp(sessionId!, phoneNumber!);
        if (!cancelled) {
          setStatus({ registered: result.registered, checking: false, error: null });
        }
      } catch (err) {
        if (!cancelled) {
          setStatus({
            registered: false,
            checking: false,
            error: err instanceof Error ? err.message : 'Check failed',
          });
        }
      }
    }

    // Debounce: wait 500ms after phoneNumber changes
    const timer = setTimeout(check, 500);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [sessionId, phoneNumber]);

  return status;
}
```

---

## Templates

### Template CRUD

```typescript
// services/openwa.templates.ts
export interface Template {
  id: string;
  sessionId: string;
  name: string;
  body: string;
  header?: string;
  footer?: string;
  createdAt: string;
  updatedAt: string;
}

export const TemplateService = {
  /** Create a template */
  async create(
    sessionId: string,
    name: string,
    body: string,
    header?: string,
    footer?: string
  ): Promise<Template> {
    return openwa.post(`/sessions/${sessionId}/templates`, {
      name,
      body,
      header,
      footer,
    });
  },

  /** List all templates for a session */
  async list(sessionId: string): Promise<Template[]> {
    return openwa.get<Template[]>(`/sessions/${sessionId}/templates`);
  },

  /** Get a single template */
  async get(sessionId: string, id: string): Promise<Template> {
    return openwa.get<Template>(`/sessions/${sessionId}/templates/${id}`);
  },

  /** Update a template */
  async update(
    sessionId: string,
    id: string,
    updates: Partial<Pick<Template, 'name' | 'body' | 'header' | 'footer'>>
  ): Promise<Template> {
    return openwa.put(`/sessions/${sessionId}/templates/${id}`, updates);
  },

  /** Delete a template */
  async delete(sessionId: string, id: string): Promise<void> {
    return openwa.delete(`/sessions/${sessionId}/templates/${id}`);
  },
};
```

### Template Variable Substitution

Templates use `{{variable_name}}` syntax:

```typescript
// utils/template.ts
export function interpolateTemplate(
  template: string,
  variables: Record<string, string>
): string {
  return template.replace(/\{\{(\w+)\}\}/g, (match, key) => {
    return variables[key] !== undefined ? variables[key] : match;
  });
}

// Example
const body = 'Hello {{customer_name}}, your order {{order_number}} is confirmed!';
const result = interpolateTemplate(body, {
  customer_name: 'John',
  order_number: 'ORD-12345',
});
// "Hello John, your order ORD-12345 is confirmed!"
```

---

## Webhooks for Inbound Messages

### Webhook Setup

Configure a webhook per session to receive inbound messages into the CRM:

```typescript
// services/openwa.webhooks.ts
export const WebhookService = {
  async create(sessionId: string, url: string, secret: string) {
    return openwa.post(`/sessions/${sessionId}/webhooks`, {
      url,
      events: ['message', 'message.ack', 'message.reaction'],
      secret,
      retryCount: 3,
    });
  },

  async list(sessionId: string) {
    return openwa.get(`/sessions/${sessionId}/webhooks`);
  },

  async delete(sessionId: string, webhookId: string) {
    return openwa.delete(`/sessions/${sessionId}/webhooks/${webhookId}`);
  },
};
```

### Webhook Handler in CRM

```typescript
// server/webhooks/whatsapp.handler.ts
import crypto from 'crypto';
import { openwaConfig } from '../../config/openwa';

interface WebhookPayload {
  event: string;
  sessionId: string;
  data: {
    messageId: string;
    chatId: string;
    fromMe: boolean;
    type: string;
    text?: string;
    timestamp: string;
    sender: string;
  };
}

export async function handleWhatsAppWebhook(
  payload: WebhookPayload,
  signature?: string
): Promise<void> {
  // 1. Verify signature if secret is configured
  if (openwaConfig.webhookSecret && signature) {
    const expected = crypto
      .createHmac('sha256', openwaConfig.webhookSecret)
      .update(JSON.stringify(payload))
      .digest('hex');
    if (!crypto.timingSafeEqual(Buffer.from(signature), Buffer.from(expected))) {
      throw new Error('Invalid webhook signature');
    }
  }

  // 2. Route by event type
  switch (payload.event) {
    case 'message':
      await handleInboundMessage(payload);
      break;
    case 'message.ack':
      await handleMessageAck(payload);
      break;
    case 'message.reaction':
      await handleReaction(payload);
      break;
  }
}

async function handleInboundMessage(payload: WebhookPayload): Promise<void> {
  const { data, sessionId } = payload;

  // Store message in CRM database
  // Update conversation thread
  // Notify frontend via WebSocket/SSE

  console.log(`[WhatsApp ${sessionId}] Message from ${data.sender}: ${data.text}`);
}

async function handleMessageAck(payload: WebhookPayload): Promise<void> {
  // Update message delivery status (sent/delivered/read)
}

async function handleReaction(payload: WebhookPayload): Promise<void> {
  // Store reaction in conversation
}
```

---

## Per-Agent Session Model

Each CRM agent operates with their **own dedicated WhatsApp session**. This is the core security and isolation model.

### Database Schema (CRM)

```sql
-- Table: agent_whatsapp_sessions
CREATE TABLE agent_whatsapp_sessions (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  agent_id        UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  openwa_session_id UUID NOT NULL UNIQUE,
  name            VARCHAR(100) NOT NULL,
  phone_number    VARCHAR(20),
  status          VARCHAR(20) DEFAULT 'stopped', -- stopped, starting, connected, disconnected, error
  qr_code         TEXT,
  connected_at    TIMESTAMP,
  last_active_at  TIMESTAMP,
  created_at      TIMESTAMP DEFAULT NOW(),
  updated_at      TIMESTAMP DEFAULT NOW()
);

-- Index for fast lookup by agent
CREATE INDEX idx_agent_sessions_agent_id ON agent_whatsapp_sessions(agent_id);

-- Index for OpenWA session lookup
CREATE INDEX idx_agent_sessions_openwa_id ON agent_whatsapp_sessions(openwa_session_id);
```

### Agent Session Service

```typescript
// services/agent.session.service.ts
import { SessionService } from './openwa.sessions';
import { db } from '../db'; // Your ORM

export const AgentSessionService = {
  /** Get or create session for an agent */
  async getOrCreateSession(agentId: string, agentName: string) {
    let session = await db.agentWhatsappSessions.findByAgentId(agentId);

    if (!session) {
      // Create in OpenWA
      const openwaSession = await SessionService.create(
        `agent-${agentName.toLowerCase().replace(/\s+/g, '-')}`,
        undefined
      );

      // Store in CRM DB
      session = await db.agentWhatsappSessions.create({
        agentId,
        openwaSessionId: openwaSession.id,
        name: openwaSession.name,
        status: 'stopped',
      });
    }

    return session;
  },

  /** Start the agent's session */
  async startSession(agentId: string) {
    const session = await this.getOrCreateSession(agentId, '');
    await SessionService.start(session.openwaSessionId);
    await db.agentWhatsappSessions.update(session.id, { status: 'starting' });
    return session;
  },

  /** Pause (stop) the agent's session */
  async pauseSession(agentId: string) {
    const session = await db.agentWhatsappSessions.findByAgentId(agentId);
    if (!session) throw new Error('No session found');

    await SessionService.stop(session.openwaSessionId);
    await db.agentWhatsappSessions.update(session.id, { status: 'stopped' });
    return session;
  },

  /** Delete the agent's session */
  async deleteSession(agentId: string) {
    const session = await db.agentWhatsappSessions.findByAgentId(agentId);
    if (!session) throw new Error('No session found');

    await SessionService.delete(session.openwaSessionId);
    await db.agentWhatsappSessions.delete(session.id);
  },

  /** Get session with live status from OpenWA */
  async getLiveStatus(agentId: string) {
    const session = await db.agentWhatsappSessions.findByAgentId(agentId);
    if (!session) return null;

    const live = await SessionService.get(session.openwaSessionId);
    await db.agentWhatsappSessions.update(session.id, {
      status: live.status,
      lastActiveAt: live.lastActive,
    });

    return { ...session, status: live.status };
  },

  /** Ensure only the agent's own session is used */
  async validateSessionOwnership(agentId: string, sessionId: string): Promise<boolean> {
    const session = await db.agentWhatsappSessions.findByAgentId(agentId);
    return session?.openwaSessionId === sessionId;
  },
};
```

---

## Error Handling

### Common Error Codes

| Status | Code | Cause | Resolution |
|--------|------|-------|------------|
| 400 | `Bad Request` | Invalid parameters | Check request body |
| 401 | `Unauthorized` | Invalid/missing API key | Verify `X-API-Key` header |
| 403 | `Forbidden` | Key scope mismatch | Check key's `allowedSessions` |
| 404 | `Not Found` | Session/message doesn't exist | Verify UUID |
| 409 | `Conflict` | Session already in target state | Check current state first |
| 429 | `Too Many Requests` | Rate limit hit | Implement backoff |
| 500 | `Internal Error` | Server error | Retry or check health |

### Retry Logic

```typescript
// utils/retry.ts
export async function withRetry<T>(
  fn: () => Promise<T>,
  maxRetries = 3,
  delayMs = 1000
): Promise<T> {
  let lastError: Error;

  for (let attempt = 0; attempt < maxRetries; attempt++) {
    try {
      return await fn();
    } catch (err) {
      lastError = err instanceof Error ? err : new Error(String(err));

      // Don't retry on 4xx errors (except 429)
      if (err instanceof OpenWAError && err.statusCode < 500 && err.statusCode !== 429) {
        throw err;
      }

      if (attempt < maxRetries - 1) {
        await new Promise((r) => setTimeout(r, delayMs * Math.pow(2, attempt)));
      }
    }
  }

  throw lastError!;
}
```

---

## Security Best Practices

1. **API Key Storage**: Store the OpenWA API key in environment variables, never in frontend code.
2. **Agent Isolation**: Each agent MUST only access their own session. Enforce this at the API layer.
3. **Webhook Verification**: Always verify the `X-Webhook-Signature` header using HMAC-SHA256.
4. **Rate Limiting**: Respect OpenWA's rate limits. Use delays between bulk messages (min 2000ms).
5. **Phone Number Sanitization**: Strip non-numeric characters before sending to OpenWA.
6. **QR Code Security**: Display QR codes only to the authenticated agent. Auto-expire QR displays.
7. **Session Cleanup**: When an agent is deactivated, delete their OpenWA session.
8. **HTTPS Only**: All communication with OpenWA must use HTTPS in production.
9. **Audit Logging**: Log all WhatsApp sends for compliance: who sent what, to whom, when.
10. **Data Retention**: Define message retention policies. OpenWA stores messages locally.
