# prompt04 — OpenWA API Client + Zustand Store

## Goal
Create a clean, correct OpenWA API client and a Zustand store that:
- Provides typed functions for every OpenWA call the CRM needs
- Stores sessions, chats, messages in state
- Gets updated by webhook events via a simple pub/sub bridge
- Never puts the API key in a URL

---

## Part A — OpenWA API Client

Create `src/lib/openwa.ts`:

```typescript
// src/lib/openwa.ts
// Typed client for the OpenWA REST API
// All calls go through this file — never call OpenWA directly from components

const BASE_URL = process.env.NEXT_PUBLIC_OPENWA_BASE_URL ?? process.env.OPENWA_BASE_URL ?? '';
const API_KEY  = process.env.NEXT_PUBLIC_OPENWA_API_KEY  ?? process.env.OPENWA_API_KEY  ?? '';
const SESSION_ID = process.env.NEXT_PUBLIC_OPENWA_SESSION_ID ?? process.env.OPENWA_SESSION_ID ?? '';

if (!BASE_URL || !API_KEY) {
  // This will show in server/client logs but not throw at import time
  console.warn('[openwa] OPENWA_BASE_URL or OPENWA_API_KEY is not set');
}

// ── Types ──────────────────────────────────────────────────────────────────────

export interface OWASession {
  id: string;
  name: string;
  status: 'created' | 'initializing' | 'qr_ready' | 'authenticating' | 'ready' | 'disconnected' | 'failed';
  phone: string | null;
  pushName: string | null;
  connectedAt: string | null;
  lastActive: string | null;
  createdAt: string;
  updatedAt: string;
  lastError: string | null;
}

export interface OWAChatSummary {
  id: string;          // JID e.g. "628123@c.us"
  name: string;
  isGroup: boolean;
  unreadCount: number;
  timestamp: number;   // epoch seconds
  lastMessage: string | null;
}

export interface OWAMessage {
  id: string;          // WhatsApp native id e.g. "true_628123@c.us_3EB0ABCD"
  from: string;
  to: string;
  chatId: string;
  body: string | null;
  type: 'text' | 'image' | 'video' | 'audio' | 'voice' | 'document' | 'sticker' |
        'location' | 'contact' | 'call' | 'revoked' | 'masked' | 'unknown';
  timestamp: number;   // epoch seconds
  fromMe: boolean;
  isGroup: boolean;
  hasMedia: boolean;
  author?: string;
  contact?: { name?: string; pushName?: string };
  media?: {
    mimetype: string;
    filename?: string | null;
    data?: string | null;
    omitted?: boolean;
    sizeBytes?: number;
  };
  quotedMessage?: { id: string; body: string | null };
  mentionedIds?: string[];
}

export interface OWASendResult {
  messageId: string;
  timestamp: number;   // epoch seconds
}

// ── Internal fetch helper ─────────────────────────────────────────────────────

async function owaFetch<T>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const url = `${BASE_URL}${path}`;
  const res = await fetch(url, {
    ...options,
    headers: {
      'X-API-Key': API_KEY,
      'Content-Type': 'application/json',
      ...options.headers,
    },
  });

  if (!res.ok) {
    const error = await res.json().catch(() => ({ message: res.statusText }));
    throw new Error(
      `OpenWA ${options.method ?? 'GET'} ${path} → ${res.status}: ${
        Array.isArray(error.message) ? error.message.join(', ') : (error.message ?? res.statusText)
      }`
    );
  }

  // 204 No Content
  if (res.status === 204) return undefined as T;
  return res.json() as Promise<T>;
}

// ── Sessions ──────────────────────────────────────────────────────────────────

export function getSessions(): Promise<OWASession[]> {
  return owaFetch<OWASession[]>('/sessions');
}

export function getSession(sessionId: string): Promise<OWASession> {
  return owaFetch<OWASession>(`/sessions/${sessionId}`);
}

// ── Chats ─────────────────────────────────────────────────────────────────────

/** Returns the live chat list for a session, most-recent first */
export function getChats(sessionId: string, limit = 100, offset = 0): Promise<OWAChatSummary[]> {
  return owaFetch<OWAChatSummary[]>(
    `/sessions/${sessionId}/chats?limit=${limit}&offset=${offset}`
  );
}

export function markChatRead(sessionId: string, chatId: string): Promise<void> {
  return owaFetch<void>(`/sessions/${sessionId}/chats/read`, {
    method: 'POST',
    body: JSON.stringify({ chatId }),
  });
}

export function sendTyping(sessionId: string, chatId: string, state: 'typing' | 'recording' | 'paused'): Promise<void> {
  return owaFetch<void>(`/sessions/${sessionId}/chats/typing`, {
    method: 'POST',
    body: JSON.stringify({ chatId, state }),
  });
}

// ── Message history ───────────────────────────────────────────────────────────

/**
 * Fetch live message history from WhatsApp (not DB).
 * Returns oldest-first when sorted by timestamp ASC.
 * Use this for initial load of a chat.
 */
export async function getChatHistory(
  sessionId: string,
  chatId: string,
  limit = 50
): Promise<OWAMessage[]> {
  const messages = await owaFetch<OWAMessage[]>(
    `/sessions/${sessionId}/messages/${encodeURIComponent(chatId)}/history?limit=${limit}`
  );
  // Sort oldest first (WhatsApp Web UX)
  return messages.sort((a, b) => a.timestamp - b.timestamp);
}

/** Get persisted messages from the CRM DB (via local API, not OpenWA) */
export async function getPersistedMessages(
  sessionId: string,
  chatId: string,
  limit = 50,
  offset = 0
): Promise<OWAMessage[]> {
  // This calls the CRM's own Next.js API route, not OpenWA
  const res = await fetch(
    `/api/whatsapp/messages?sessionId=${sessionId}&chatId=${encodeURIComponent(chatId)}&limit=${limit}&offset=${offset}`
  );
  if (!res.ok) throw new Error('Failed to load persisted messages');
  const data: OWAMessage[] = await res.json();
  // Sort oldest first
  return data.sort((a, b) => a.timestamp - b.timestamp);
}

// ── Send messages ─────────────────────────────────────────────────────────────

export function sendText(
  sessionId: string,
  chatId: string,
  text: string,
  mentions?: string[]
): Promise<OWASendResult> {
  return owaFetch<OWASendResult>(`/sessions/${sessionId}/messages/send-text`, {
    method: 'POST',
    body: JSON.stringify({ chatId, text, ...(mentions?.length ? { mentions } : {}) }),
  });
}

export function sendImage(
  sessionId: string,
  chatId: string,
  opts: { url?: string; base64?: string; mimetype?: string; caption?: string; filename?: string }
): Promise<OWASendResult> {
  // Flat DTO — no nesting
  return owaFetch<OWASendResult>(`/sessions/${sessionId}/messages/send-image`, {
    method: 'POST',
    body: JSON.stringify({ chatId, ...opts }),
  });
}

export function sendVideo(
  sessionId: string,
  chatId: string,
  opts: { url?: string; base64?: string; mimetype?: string; caption?: string; filename?: string }
): Promise<OWASendResult> {
  return owaFetch<OWASendResult>(`/sessions/${sessionId}/messages/send-video`, {
    method: 'POST',
    body: JSON.stringify({ chatId, ...opts }),
  });
}

export function sendAudio(
  sessionId: string,
  chatId: string,
  opts: { url?: string; base64?: string; mimetype?: string; ptt?: boolean }
): Promise<OWASendResult> {
  return owaFetch<OWASendResult>(`/sessions/${sessionId}/messages/send-audio`, {
    method: 'POST',
    body: JSON.stringify({ chatId, ...opts }),
  });
}

export function sendDocument(
  sessionId: string,
  chatId: string,
  opts: { url?: string; base64?: string; mimetype?: string; filename?: string; caption?: string }
): Promise<OWASendResult> {
  return owaFetch<OWASendResult>(`/sessions/${sessionId}/messages/send-document`, {
    method: 'POST',
    body: JSON.stringify({ chatId, ...opts }),
  });
}

export function replyToMessage(
  sessionId: string,
  chatId: string,
  quotedMessageId: string,    // WhatsApp native message id
  text: string
): Promise<OWASendResult> {
  return owaFetch<OWASendResult>(`/sessions/${sessionId}/messages/reply`, {
    method: 'POST',
    body: JSON.stringify({ chatId, quotedMessageId, text }),
  });
}

export function forwardMessage(
  sessionId: string,
  fromChatId: string,
  toChatId: string,
  messageId: string           // WhatsApp native message id
): Promise<OWASendResult> {
  return owaFetch<OWASendResult>(`/sessions/${sessionId}/messages/forward`, {
    method: 'POST',
    body: JSON.stringify({ fromChatId, toChatId, messageId }),
  });
}

export function reactToMessage(
  sessionId: string,
  chatId: string,
  messageId: string,          // WhatsApp native message id
  emoji: string               // empty string = remove reaction
): Promise<{ success: boolean }> {
  return owaFetch<{ success: boolean }>(`/sessions/${sessionId}/messages/react`, {
    method: 'POST',
    body: JSON.stringify({ chatId, messageId, emoji }),
  });
}

export function deleteMessage(
  sessionId: string,
  chatId: string,
  messageId: string,
  forEveryone = true
): Promise<void> {
  return owaFetch<void>(`/sessions/${sessionId}/messages/delete`, {
    method: 'POST',
    body: JSON.stringify({ chatId, messageId, forEveryone }),
  });
}

// ── Convenience: default session ──────────────────────────────────────────────

/** Helper to use the default session from env without threading sessionId everywhere */
export const defaultSession = SESSION_ID;
```

---

## Part B — Zustand store

Create `src/stores/whatsappStore.ts`:

```typescript
// src/stores/whatsappStore.ts
import { create } from 'zustand';
import { immer } from 'zustand/middleware/immer';
import type { OWASession, OWAChatSummary, OWAMessage } from '@/lib/openwa';

interface MessageMap {
  [chatId: string]: OWAMessage[];   // sorted oldest-first
}

interface WhatsAppState {
  // Sessions
  sessions: OWASession[];
  setSessions: (sessions: OWASession[]) => void;
  updateSessionStatus: (sessionId: string, status: OWASession['status']) => void;

  // Chats
  chats: OWAChatSummary[];          // sorted most-recent first
  setChats: (chats: OWAChatSummary[]) => void;
  updateChatLastMessage: (chatId: string, body: string, timestamp: number, type: string) => void;
  incrementUnread: (chatId: string) => void;
  clearUnread: (chatId: string) => void;

  // Messages
  messages: MessageMap;
  setMessages: (chatId: string, msgs: OWAMessage[]) => void;
  appendMessage: (msg: OWAMessage) => void;
  updateMessageStatus: (messageId: string, chatId: string, status: string) => void;
  updateMessageReactions: (messageId: string, chatId: string, reactions: Record<string, string>) => void;
  revokeMessage: (messageId: string, chatId: string) => void;

  // Active chat
  activeChatId: string | null;
  setActiveChatId: (chatId: string | null) => void;

  // Active session
  activeSessionId: string;
  setActiveSessionId: (sessionId: string) => void;
}

export const useWhatsAppStore = create<WhatsAppState>()(
  immer((set) => ({
    sessions: [],
    setSessions: (sessions) =>
      set((s) => { s.sessions = sessions; }),
    updateSessionStatus: (sessionId, status) =>
      set((s) => {
        const idx = s.sessions.findIndex((se) => se.id === sessionId);
        if (idx >= 0) s.sessions[idx].status = status;
      }),

    chats: [],
    setChats: (chats) =>
      set((s) => {
        // Sort most-recent first
        s.chats = [...chats].sort((a, b) => b.timestamp - a.timestamp);
      }),
    updateChatLastMessage: (chatId, body, timestamp, type) =>
      set((s) => {
        const idx = s.chats.findIndex((c) => c.id === chatId);
        if (idx >= 0) {
          s.chats[idx].lastMessage = body;
          s.chats[idx].timestamp = timestamp;
          // Re-sort after update
          s.chats.sort((a, b) => b.timestamp - a.timestamp);
        }
      }),
    incrementUnread: (chatId) =>
      set((s) => {
        const idx = s.chats.findIndex((c) => c.id === chatId);
        if (idx >= 0) s.chats[idx].unreadCount += 1;
      }),
    clearUnread: (chatId) =>
      set((s) => {
        const idx = s.chats.findIndex((c) => c.id === chatId);
        if (idx >= 0) s.chats[idx].unreadCount = 0;
      }),

    messages: {},
    setMessages: (chatId, msgs) =>
      set((s) => {
        // Always store oldest-first
        s.messages[chatId] = [...msgs].sort((a, b) => a.timestamp - b.timestamp);
      }),
    appendMessage: (msg) =>
      set((s) => {
        const list = s.messages[msg.chatId] ?? [];
        // Deduplicate by id
        if (!list.find((m) => m.id === msg.id)) {
          list.push(msg);
          // Keep sorted oldest-first
          list.sort((a, b) => a.timestamp - b.timestamp);
        }
        s.messages[msg.chatId] = list;
      }),
    updateMessageStatus: (messageId, chatId, status) =>
      set((s) => {
        const list = s.messages[chatId];
        if (!list) return;
        const idx = list.findIndex((m) => m.id === messageId);
        if (idx >= 0) (list[idx] as any).status = status;
      }),
    updateMessageReactions: (messageId, chatId, reactions) =>
      set((s) => {
        const list = s.messages[chatId];
        if (!list) return;
        const idx = list.findIndex((m) => m.id === messageId);
        if (idx >= 0) (list[idx] as any).reactions = reactions;
      }),
    revokeMessage: (messageId, chatId) =>
      set((s) => {
        const list = s.messages[chatId];
        if (!list) return;
        const idx = list.findIndex((m) => m.id === messageId);
        if (idx >= 0) {
          list[idx].type = 'revoked';
          list[idx].body = null;
        }
      }),

    activeChatId: null,
    setActiveChatId: (chatId) =>
      set((s) => { s.activeChatId = chatId; }),

    activeSessionId: process.env.NEXT_PUBLIC_OPENWA_SESSION_ID ?? '',
    setActiveSessionId: (sessionId) =>
      set((s) => { s.activeSessionId = sessionId; }),
  }))
);
```

---

## Part C — Server-Sent Events bridge (webhook → UI)

The webhook hits the Next.js API route (server-side). To push updates to the browser in real time, use Server-Sent Events (SSE).

Create `src/app/api/whatsapp/events/route.ts`:

```typescript
// Server-sent event stream — browser subscribes, webhook pushes here
// src/app/api/whatsapp/events/route.ts
import { NextRequest } from 'next/server';

// Simple in-memory event emitter (works for single Vercel instance)
// For multi-instance, replace with Redis pub/sub
const clients = new Set<ReadableStreamDefaultController>();

// Called by the webhook handler after processing an event
export function broadcastEvent(payload: object) {
  const data = `data: ${JSON.stringify(payload)}\n\n`;
  for (const ctrl of clients) {
    try {
      ctrl.enqueue(new TextEncoder().encode(data));
    } catch {
      clients.delete(ctrl);
    }
  }
}

export async function GET(_req: NextRequest) {
  let controller: ReadableStreamDefaultController;
  const stream = new ReadableStream({
    start(ctrl) {
      controller = ctrl;
      clients.add(ctrl);
      // Keep-alive ping every 25s
      const ping = setInterval(() => {
        try { ctrl.enqueue(new TextEncoder().encode(': ping\n\n')); }
        catch { clearInterval(ping); clients.delete(ctrl); }
      }, 25000);
    },
    cancel() {
      clients.delete(controller);
    },
  });

  return new Response(stream, {
    headers: {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache',
      Connection: 'keep-alive',
    },
  });
}
```

Then in `src/app/api/webhook/openwa/route.ts`, after every handler call, broadcast the event:

```typescript
import { broadcastEvent } from '../events/route'; // adjust path

// At the end of the switch statement:
broadcastEvent({ event, sessionId, data });
```

Create a React hook to consume the SSE stream:

```typescript
// src/hooks/useWhatsAppSSE.ts
import { useEffect } from 'react';
import { useWhatsAppStore } from '@/stores/whatsappStore';

export function useWhatsAppSSE() {
  const store = useWhatsAppStore();

  useEffect(() => {
    const es = new EventSource('/api/whatsapp/events');

    es.onmessage = (e) => {
      const payload = JSON.parse(e.data);
      const { event, data } = payload;

      switch (event) {
        case 'message.received':
        case 'message.sent':
          store.appendMessage(data);
          store.updateChatLastMessage(
            data.chatId,
            data.body ?? `[${data.type}]`,
            data.timestamp,
            data.type
          );
          if (event === 'message.received') {
            store.incrementUnread(data.chatId);
          }
          break;
        case 'message.ack':
          store.updateMessageStatus(data.messageId, data.chatId ?? data.id, data.status);
          break;
        case 'message.revoked':
          store.revokeMessage(data.revokedId ?? data.id, data.chatId);
          break;
        case 'message.reaction':
          store.updateMessageReactions(data.messageId, data.chatId, data.reactions);
          break;
        case 'session.status':
          store.updateSessionStatus(data.sessionId, data.status);
          break;
      }
    };

    return () => es.close();
  }, []); // mount once
}
```

Use `useWhatsAppSSE()` at the top of your layout or a global provider so it runs for the whole app.

## Checklist
- [ ] `src/lib/openwa.ts` created with all send/receive functions
- [ ] No API key in any URL — only in `X-API-Key` header
- [ ] `chatId` always in `<phone>@c.us` format (never just a phone number)
- [ ] `replyToMessage` uses `quotedMessageId` (the WA native id, not MongoDB `_id`)
- [ ] `reactToMessage` uses the WA native message `id`
- [ ] `forwardMessage` uses the WA native message `id`
- [ ] Zustand store created with correct oldest-first message sorting
- [ ] SSE route created for real-time push to browser
- [ ] `useWhatsAppSSE` hook mounted at app root