'use client';

import { useState, useEffect, useCallback } from 'react';

export interface Msg {
  _id: string; chatId: string; fromMe: boolean; body: string; messageType: string;
  mediaUrl: string | null; mediaCaption: string | null; mediaMimeType: string | null; fileName: string | null;
  status: string; openwaMessageId: string | null; timestamp: string;
  quotedMessageId: Record<string, unknown> | string | null;
  reaction?: string | null;
}

function pad(n: number) { return n < 10 ? '0' + n : String(n); }

function fmt(ts: string) {
  const d = new Date(ts);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}.${String(d.getMilliseconds()).padStart(3, '0')}Z`;
}

export interface UseWhatsAppConversationReturn {
  messages: Msg[];
  loading: boolean;
  loadingMore: boolean;
  hasMore: boolean;
  error: string | null;
  sendText: (text: string) => Promise<boolean>;
  sendMedia: (file: File, caption?: string) => Promise<boolean>;
  loadMore: () => Promise<void>;
  refresh: () => Promise<void>;
  replyTo: (messageId: string, text: string, fromMe?: boolean) => Promise<boolean>;
  forwardMessage: (fromChatId: string, toChatId: string, messageId: string, fromMe?: boolean, body?: string, messageType?: string) => Promise<boolean>;
  reactToMessage: (messageId: string, emoji: string, fromMe?: boolean) => Promise<void>;
  deleteMessage: (messageId: string, fromMe?: boolean) => Promise<void>;
}

/** Flatten an API error ({code, message}) or unknown into a renderable string. */
function serializeErr(e: unknown): string {
  if (e && typeof e === 'object') {
    const o = e as Record<string, unknown>;
    if (typeof o.message === 'string') return o.message;
    if (typeof o.code === 'string') return o.code;
  }
  if (typeof e === 'string') return e;
  return 'Request failed';
}

export function useWhatsAppConversation({
  chatId, hasSession, pageSize = 50,
}: {
  chatId: string; hasSession: boolean; pageSize?: number;
}): UseWhatsAppConversationReturn {
  const [messages, setMessages] = useState<Msg[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [hasMore, setHasMore] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const offsetRef = { current: 0 };

  function detectMediaType(file: File): string {
    const t = file.type;
    if (t.startsWith('image/')) return 'image';
    if (t.startsWith('video/')) return 'video';
    if (t.startsWith('audio/')) return 'audio';
    return 'document';
  }

  const fetchPage = useCallback(async (pageNum: number, append: boolean) => {
    const offset = pageNum * pageSize;
    const res = await fetch(`/api/whatsapp/messages?chatId=${encodeURIComponent(chatId)}&limit=${pageSize}&offset=${offset}`);
    const j = await res.json();
    if (j.success) {
      setHasMore((j.data || []).length >= pageSize);
      if (append) {
        setMessages((prev) => [...(j.data || []), ...prev]);
      } else {
        setMessages(j.data || []);
      }
    }
  }, [chatId, pageSize]);

  useEffect(() => {
    if (!hasSession || !chatId) { setLoading(false); return; }
    setLoading(true); offsetRef.current = 0;
    fetchPage(0, false).catch(() => {}).finally(() => setLoading(false));
  }, [hasSession, chatId, fetchPage]);

  const loadMore = useCallback(async () => {
    if (!hasMore || loadingMore) return;
    setLoadingMore(true);
    try {
      offsetRef.current += 1;
      await fetchPage(offsetRef.current, true);
    } catch { offsetRef.current -= 1; }
    finally { setLoadingMore(false); }
  }, [hasMore, loadingMore, fetchPage]);

  const refresh = useCallback(async () => {
    offsetRef.current = 0; setLoading(true);
    await fetchPage(0, false); setLoading(false);
  }, [fetchPage]);

  const sendText = useCallback(async (text: string): Promise<boolean> => {
    const opt: Msg = {
      _id: `opt-${Date.now()}`, chatId, fromMe: true, body: text, messageType: 'text',
      mediaUrl: null, mediaCaption: null, mediaMimeType: null, fileName: null,
      status: 'pending', openwaMessageId: null, quotedMessageId: null, timestamp: fmt(new Date().toISOString()),
    };
    setMessages((prev) => [...prev, opt]);
    try {
      const res = await fetch('/api/whatsapp/messages', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ chatId, text }),
      });
      const ok = (await res.json()).success;
      if (ok) { await fetchPage(0, false); return true; }
    } catch {}
    setMessages((prev) => prev.filter((m) => m._id !== opt._id));
    return false;
  }, [chatId, fetchPage]);

  const sendMedia = useCallback(async (file: File, caption?: string): Promise<boolean> => {
    const fileType = detectMediaType(file);
    const _caption = caption || file.name;
    const opt: Msg = {
      _id: `opt-${Date.now()}`, chatId, fromMe: true, body: _caption, messageType: fileType,
      mediaUrl: null, mediaCaption: _caption, mediaMimeType: file.type, fileName: file.name,
      status: 'pending', openwaMessageId: null, quotedMessageId: null, timestamp: fmt(new Date().toISOString()),
    };
    setMessages((prev) => [...prev, opt]);
    try {
      // Direct Cloudinary Upload to bypass Vercel 4.5MB limit
      const signRes = await fetch('/api/upload');
      const signJson = await signRes.json();
      if (!signJson.success) throw new Error('Signature failed');
      const { signature, timestamp, folder, cloudName, apiKey } = signJson.data;

      const fd = new FormData();
      fd.append('file', file);
      fd.append('api_key', apiKey);
      fd.append('timestamp', timestamp.toString());
      fd.append('signature', signature);
      fd.append('folder', folder);

      const uploadRes = await fetch(`https://api.cloudinary.com/v1_1/${cloudName}/auto/upload`, {
        method: 'POST', body: fd
      });
      const uploadData = await uploadRes.json();
      if (!uploadData.secure_url) throw new Error('Upload failed');
      const url = uploadData.secure_url;
      const sendRes = await fetch('/api/whatsapp/messages', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          chatId, text: _caption, messageType: fileType,
          mediaUrl: url, caption: _caption, fileName: file.name,
          mimetype: file.type
        }),
      });
      const ok = (await sendRes.json()).success;
      if (ok) { await fetchPage(0, false); return true; }
    } catch {}
    setMessages((prev) => prev.filter((m) => m._id !== opt._id));
    return false;
  }, [chatId, fetchPage]);

  const replyTo = useCallback(async (messageId: string, text: string, fromMe?: boolean): Promise<boolean> => {
    setError(null);
    try {
      const res = await fetch('/api/whatsapp/messages/reply', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ chatId, quotedMessageId: messageId, text, ...(typeof fromMe === 'boolean' ? { fromMe } : {}) }),
      });
      const json = await res.json();
      if (json.success) { await fetchPage(0, false); return true; }
      setError(serializeErr(json.error) || 'Failed to reply');
    } catch {
      setError('Network error sending reply');
    }
    return false;
  }, [chatId, fetchPage]);

  const forwardMessage = useCallback(async (fromChatId: string, toChatId: string, messageId: string, fromMe?: boolean, body?: string, messageType?: string): Promise<boolean> => {
    setError(null);
    try {
      const res = await fetch('/api/whatsapp/messages/forward', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ fromChatId, toChatId, messageId, ...(typeof fromMe === 'boolean' ? { fromMe } : {}), ...(body ? { body, messageType } : {}) }),
      });
      const json = await res.json();
      if (json.success) return true;
      setError(serializeErr(json.error) || 'Failed to forward');
      return false;
    } catch {
      setError('Network error forwarding message');
      return false;
    }
  }, []);

  const reactToMessage = useCallback(async (messageId: string, emoji: string, fromMe?: boolean) => {
    setError(null);
    try {
      const res = await fetch('/api/whatsapp/messages/react', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ chatId, messageId, emoji, ...(typeof fromMe === 'boolean' ? { fromMe } : {}) }),
      });
      const json = await res.json();
      if (!json.success) {
        setError(serializeErr(json.error) || 'Failed to send reaction');
      }
    } catch {
      setError('Network error sending reaction');
    }
  }, [chatId]);

  const deleteMessage = useCallback(async (messageId: string, fromMe?: boolean) => {
    setMessages((prev) => prev.filter((m) => m._id !== messageId && m.openwaMessageId !== messageId));
    try {
      await fetch('/api/whatsapp/messages/delete', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ chatId, messageId, forEveryone: true, ...(typeof fromMe === 'boolean' ? { fromMe } : {}) }),
      });
    } catch {}
  }, [chatId]);

  return {
    messages, loading, loadingMore, hasMore, error,
    sendText, sendMedia, loadMore, refresh, replyTo, forwardMessage, reactToMessage, deleteMessage,
  };
}
