'use client';
import { useState, useEffect } from 'react';
import { useWhatsAppStore } from '@/stores/whatsappStore';
import { useWhatsAppSSE } from '@/hooks/useWhatsAppSSE';
import { MessageThread } from './MessageThread';
import { SendPanel } from './SendPanel';
import type { OWAMessage } from '@/lib/openwa';

interface WhatsAppPopupProps {
  sessionId: string;
  chatId: string;
  chatName?: string;
  onClose: () => void;
}

export function WhatsAppPopup({ sessionId, chatId, chatName, onClose }: WhatsAppPopupProps) {
  const [replyTo, setReplyTo] = useState<OWAMessage | null>(null);
  const { setActiveChatId, clearUnread } = useWhatsAppStore();

  useWhatsAppSSE();

  useEffect(() => {
    setActiveChatId(chatId);
    clearUnread(chatId);
    return () => setActiveChatId(null);
  }, [chatId]);

  return (
    <div className="wa-popup">
      <div className="wa-popup__header">
        <div className="wa-popup__avatar">
          {chatName?.[0]?.toUpperCase() ?? '?'}
        </div>
        <div className="wa-popup__name">{chatName ?? chatId}</div>
        <button className="wa-popup__close" onClick={onClose} aria-label="Fermer">
          ✕
        </button>
      </div>

      <div className="wa-popup__body">
        <MessageThread
          sessionId={sessionId}
          chatId={chatId}
          onReply={setReplyTo}
        />
      </div>

      <div className="wa-popup__footer">
        <SendPanel
          sessionId={sessionId}
          chatId={chatId}
          replyTo={replyTo}
          onClearReply={() => setReplyTo(null)}
        />
      </div>
    </div>
  );
}
