'use client';
import { useEffect, useRef, useCallback } from 'react';
import type { OWAMessage } from '@/lib/openwa';
import { useWhatsAppStore } from '@/stores/whatsappStore';
import { getChatHistory } from '@/lib/openwa';
import MessageBubble from './molecules/MessageBubble';
import DateSeparator from './atoms/DateSeparator';

interface MessageThreadProps {
  sessionId: string;
  chatId: string;
  onReply?: (msg: OWAMessage) => void;
}

export function MessageThread({ sessionId, chatId, onReply }: MessageThreadProps) {
  const { messages, setMessages } = useWhatsAppStore();
  const chatMessages = messages[chatId] ?? [];
  const bottomRef = useRef<HTMLDivElement>(null);

  const loadMessages = useCallback(async () => {
    try {
      const local = await fetch(
        `/api/whatsapp/messages?sessionId=${sessionId}&chatId=${encodeURIComponent(chatId)}&limit=50`
      ).then((r) => r.json());

      const items = Array.isArray(local) ? local : (local?.data ?? []);
      if (items.length >= 10) {
        setMessages(chatId, items);
        return;
      }

      const live = await getChatHistory(sessionId, chatId, 50);
      setMessages(chatId, live);
    } catch (err) {
      console.error('Failed to load messages:', err);
    }
  }, [sessionId, chatId]);

  useEffect(() => {
    loadMessages();
  }, [loadMessages]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [chatMessages.length]);

  return (
    <div className="message-thread">
      <div className="message-list">
        {chatMessages.map((msg, idx) => {
          const showSeparator =
            idx === 0 ||
            new Date(chatMessages[idx - 1].timestamp * 1000).toDateString() !==
              new Date(msg.timestamp * 1000).toDateString();
          return (
            <div key={msg.id}>
              {showSeparator && <DateSeparator date={new Date(msg.timestamp * 1000).toISOString()} />}
              <MessageBubble message={msg as any} />
            </div>
          );
        })}
        <div ref={bottomRef} />
      </div>
    </div>
  );
}
