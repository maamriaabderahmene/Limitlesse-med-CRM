'use client';

import { useEffect, useRef, useCallback } from 'react';

interface SSEHandlers {
  onMessage?: (data: Record<string, unknown>) => void;
  onMessageAck?: (data: Record<string, unknown>) => void;
  onSessionStatus?: (data: Record<string, unknown>) => void;
  onTyping?: (data: { chatId: string; state: string; isTyping: boolean }) => void;
  onContactUpdate?: (data: Record<string, unknown>) => void;
}

const RECONNECT_DELAY_MS = 3000;
const MAX_RECONNECT_ATTEMPTS = 10;

export function useWhatsAppEvents(handlers: SSEHandlers, enabled: boolean) {
  const stableHandlers = useRef(handlers);
  stableHandlers.current = handlers;
  const reconnectAttempts = useRef(0);
  const esRef = useRef<EventSource | null>(null);

  const connect = useCallback(() => {
    let active = true;
    let lastSince = Date.now().toString();

    const poll = async () => {
      if (!active) return;
      try {
        const res = await fetch(`/api/whatsapp/events/poll?since=${lastSince}`);
        const json = await res.json();
        if (json.success && Array.isArray(json.data) && json.data.length > 0) {
          lastSince = Date.now().toString(); // update timestamp
          const h = stableHandlers.current;
          
          for (const evt of json.data) {
            const type = evt.eventType;
            const data = evt.data;
            if (type === 'message' && h.onMessage) h.onMessage(data);
            if (type === 'message.ack' && h.onMessageAck) h.onMessageAck(data);
            if (type === 'session.status' && h.onSessionStatus) h.onSessionStatus(data);
            if (type === 'typing' && h.onTyping) h.onTyping(data);
            if (type === 'contact.update' && h.onContactUpdate) h.onContactUpdate(data);
          }
        }
      } catch {
        // ignore network errors
      }
      
      if (active) {
        pollTimeoutRef.current = setTimeout(poll, 3000);
      }
    };

    poll();

    return () => {
      active = false;
      if (pollTimeoutRef.current) clearTimeout(pollTimeoutRef.current);
    };
  }, []);

  const pollTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (!enabled) {
      if (pollTimeoutRef.current) clearTimeout(pollTimeoutRef.current);
      return;
    }

    const cleanup = connect();
    return cleanup;
  }, [enabled, connect]);
}
