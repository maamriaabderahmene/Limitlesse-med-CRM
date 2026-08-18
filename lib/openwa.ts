const BASE_URL = process.env.NEXT_PUBLIC_OPENWA_BASE_URL ?? process.env.OPENWA_BASE_URL ?? '';
const API_KEY  = process.env.NEXT_PUBLIC_OPENWA_API_KEY  ?? process.env.OPENWA_API_KEY  ?? '';
const SESSION_ID = process.env.NEXT_PUBLIC_OPENWA_SESSION_ID ?? process.env.OPENWA_SESSION_ID ?? '';

if (!BASE_URL || !API_KEY) {
  console.warn('[openwa] OPENWA_BASE_URL or OPENWA_API_KEY is not set');
}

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
  id: string;
  name: string;
  isGroup: boolean;
  unreadCount: number;
  timestamp: number;
  lastMessage: string | null;
}

export interface OWAMessage {
  id: string;
  from: string;
  to: string;
  chatId: string;
  body: string | null;
  type: 'text' | 'image' | 'video' | 'audio' | 'voice' | 'document' | 'sticker' |
        'location' | 'contact' | 'call' | 'revoked' | 'masked' | 'unknown';
  timestamp: number;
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
  timestamp: number;
}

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

  if (res.status === 204) return undefined as T;
  return res.json() as Promise<T>;
}

export function getSessions(): Promise<OWASession[]> {
  return owaFetch<OWASession[]>('/sessions');
}

export function getSession(sessionId: string): Promise<OWASession> {
  return owaFetch<OWASession>(`/sessions/${sessionId}`);
}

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

export async function getChatHistory(
  sessionId: string,
  chatId: string,
  limit = 50
): Promise<OWAMessage[]> {
  const messages = await owaFetch<OWAMessage[]>(
    `/sessions/${sessionId}/messages/${encodeURIComponent(chatId)}/history?limit=${limit}`
  );
  return messages.sort((a, b) => a.timestamp - b.timestamp);
}

export async function getPersistedMessages(
  sessionId: string,
  chatId: string,
  limit = 50,
  offset = 0
): Promise<OWAMessage[]> {
  const res = await fetch(
    `/api/whatsapp/messages?sessionId=${sessionId}&chatId=${encodeURIComponent(chatId)}&limit=${limit}&offset=${offset}`
  );
  if (!res.ok) throw new Error('Failed to load persisted messages');
  const data: OWAMessage[] = await res.json();
  return data.sort((a, b) => a.timestamp - b.timestamp);
}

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
  quotedMessageId: string,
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
  messageId: string
): Promise<OWASendResult> {
  return owaFetch<OWASendResult>(`/sessions/${sessionId}/messages/forward`, {
    method: 'POST',
    body: JSON.stringify({ fromChatId, toChatId, messageId }),
  });
}

export function reactToMessage(
  sessionId: string,
  chatId: string,
  messageId: string,
  emoji: string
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

export const defaultSession = SESSION_ID;
