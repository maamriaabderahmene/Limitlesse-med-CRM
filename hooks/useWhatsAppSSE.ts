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
  }, []);
}
