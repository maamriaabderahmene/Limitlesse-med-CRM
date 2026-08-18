'use client';
import { useEffect } from 'react';
import { useWhatsAppStore } from '@/stores/whatsappStore';
import { getChats } from '@/lib/openwa';
import { formatChatTime } from '@/utils/formatChatTime';

interface ChatListProps {
  sessionId: string;
  onChatSelect?: (chatId: string) => void;
}

export function ChatList({ sessionId, onChatSelect }: ChatListProps) {
  const { chats, setChats, activeChatId, setActiveChatId, clearUnread } = useWhatsAppStore();

  useEffect(() => {
    getChats(sessionId).then(setChats).catch(console.error);
  }, [sessionId]);

  const handleSelect = (chatId: string) => {
    setActiveChatId(chatId);
    clearUnread(chatId);
    onChatSelect?.(chatId);
  };

  return (
    <div className="chat-list">
      {chats.map((chat) => (
        <div
          key={chat.id}
          className={`chat-item ${activeChatId === chat.id ? 'chat-item--active' : ''}`}
          onClick={() => handleSelect(chat.id)}
        >
          <div className="chat-avatar">
            {chat.isGroup ? '👥' : chat.name[0]?.toUpperCase() ?? '?'}
          </div>
          <div className="chat-info">
            <div className="chat-header">
              <span className="chat-name">{chat.name}</span>
              <span className="chat-time">{formatChatTime(chat.timestamp)}</span>
            </div>
            <div className="chat-preview">
              <span className="chat-last-message">
                {chat.lastMessage
                  ? (chat.lastMessage.length > 40
                      ? chat.lastMessage.slice(0, 40) + '…'
                      : chat.lastMessage)
                  : ''}
              </span>
              {chat.unreadCount > 0 && (
                <span className="chat-unread-badge">{chat.unreadCount}</span>
              )}
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}
