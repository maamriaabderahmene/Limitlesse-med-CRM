'use client';

import { useState, useEffect, useCallback, useRef } from 'react';

export interface WhatsAppMessageData {
  _id: string;
  chatId: string;
  fromMe: boolean;
  body: string;
  messageType: string;
  mediaUrl: string | null;
  mediaCaption: string | null;
  mediaMimeType: string | null;
  fileName: string | null;
  status: string;
  openwaMessageId: string | null;
  quotedMessageId: Record<string, unknown> | string | null;
  reaction?: string | null;
  timestamp: string;
}

export interface UseWhatsAppMessagesOptions {
  chatId: string;
  hasSession: boolean;
  pageSize?: number;
}

export function useWhatsAppMessages({ chatId, hasSession, pageSize = 50 }: UseWhatsAppMessagesOptions) {
  const [messages, setMessages] = useState<WhatsAppMessageData[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [hasMore, setHasMore] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const pageRef = useRef(0);
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const fetchPage = useCallback(async (pageNum: number, append: boolean) => {
    const res = await fetch(`/api/whatsapp/messages?chatId=${encodeURIComponent(chatId)}&limit=${pageSize}&offset=${pageNum * pageSize}`);
    const json = await res.json();
    if (!json.success) throw new Error(json.message || 'Failed to load messages');
    const msgs = (json.data || []) as WhatsAppMessageData[];
    setHasMore(msgs.length === pageSize);
    if (append) {
      setMessages((prev) => [...msgs, ...prev]);
    } else {
      setMessages(msgs);
    }
    return msgs;
  }, [chatId, pageSize]);

  const load = useCallback(async () => {
    if (!hasSession || !chatId) { setLoading(false); return; }
    setLoading(true);
    setError(null);
    try {
      await fetchPage(0, false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load');
    } finally {
      setLoading(false);
    }
  }, [hasSession, chatId, fetchPage]);

  useEffect(() => {
    pageRef.current = 0;
    load();
    pollRef.current = setInterval(() => {
      fetchPage(0, false).catch((err) => {
        setError(err instanceof Error ? err.message : 'Polling failed');
      });
    }, 15000);
    return () => { if (pollRef.current) clearInterval(pollRef.current); };
  }, [load, fetchPage]);

  const loadMore = useCallback(async () => {
    if (!hasMore || loadingMore) return;
    setLoadingMore(true);
    try {
      pageRef.current += 1;
      await fetchPage(pageRef.current, true);
    } catch {
      pageRef.current -= 1;
    } finally {
      setLoadingMore(false);
    }
  }, [hasMore, loadingMore, fetchPage]);

  const sendText = useCallback(async (text: string): Promise<boolean> => {
    setError(null);
    try {
      const res = await fetch('/api/whatsapp/messages', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ chatId, text }),
      });
      const json = await res.json();
      if (json.success) { await fetchPage(0, false); return true; }
      setError(json.error || 'Failed to send');
      return false;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Network error');
      return false;
    }
  }, [chatId, fetchPage]);

  const sendMedia = useCallback(async (file: File, messageType: string): Promise<boolean> => {
    setError(null);
    try {
      const fd = new FormData();
      fd.append('file', file);
      const uploadRes = await fetch('/api/upload', { method: 'POST', body: fd });
      const uploadJson = await uploadRes.json();
      if (!uploadJson.success) {
        setError(uploadJson.error || 'Upload failed');
        return false;
      }
      const res = await fetch('/api/whatsapp/messages', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ chatId, messageType, mediaUrl: uploadJson.data.url, fileName: file.name, text: '' }),
      });
      const json = await res.json();
      if (json.success) { await fetchPage(0, false); return true; }
      setError(json.error || 'Failed to send media');
      return false;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Network error');
      return false;
    }
  }, [chatId, fetchPage]);

  return {
    messages, loading, loadingMore, hasMore, error, loadMore, load, sendText, sendMedia,
  };
}
