'use client';
import { useState } from 'react';
import type { OWAMessage } from '@/lib/openwa';
import {
  replyToMessage,
  forwardMessage,
  reactToMessage,
  deleteMessage,
} from '@/lib/openwa';
import { useWhatsAppStore } from '@/stores/whatsappStore';

interface MessageActionsProps {
  message: OWAMessage;
  sessionId: string;
  onReply?: (msg: OWAMessage) => void;
}

const EMOJI_LIST = ['👍', '❤️', '😂', '😮', '😢', '🙏'];

export function MessageActions({ message, sessionId, onReply }: MessageActionsProps) {
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);
  const [showForwardModal, setShowForwardModal] = useState(false);

  const handleReact = async (emoji: string) => {
    setShowEmojiPicker(false);
    try {
      await reactToMessage(sessionId, message.chatId, message.id, emoji);
    } catch (err) {
      console.error('React failed:', err);
      alert(`Réaction échouée: ${(err as Error).message}`);
    }
  };

  const handleReply = () => {
    onReply?.(message);
  };

  const handleForward = (toChatId: string) => {
    setShowForwardModal(false);
    forwardMessage(sessionId, message.chatId, toChatId, message.id)
      .catch((err) => {
        console.error('Forward failed:', err);
        alert(`Transfert échoué: ${(err as Error).message}`);
      });
  };

  const handleDelete = async () => {
    if (!confirm('Supprimer ce message pour tout le monde?')) return;
    try {
      await deleteMessage(sessionId, message.chatId, message.id, true);
    } catch (err) {
      console.error('Delete failed:', err);
    }
  };

  return (
    <div className="message-actions">
      <button className="action-btn" title="Réagir" onClick={() => setShowEmojiPicker((v) => !v)}>
        😊
      </button>

      {showEmojiPicker && (
        <div className="emoji-picker">
          {EMOJI_LIST.map((emoji) => (
            <button key={emoji} className="emoji-btn" onClick={() => handleReact(emoji)}>
              {emoji}
            </button>
          ))}
        </div>
      )}

      <button className="action-btn" title="Répondre" onClick={handleReply}>
        ↩️
      </button>

      <button className="action-btn" title="Transférer" onClick={() => setShowForwardModal(true)}>
        ↪️
      </button>

      {message.fromMe && (
        <button className="action-btn action-btn--danger" title="Supprimer" onClick={handleDelete}>
          🗑️
        </button>
      )}

      {showForwardModal && (
        <ForwardModal
          sessionId={sessionId}
          onSelect={handleForward}
          onClose={() => setShowForwardModal(false)}
        />
      )}
    </div>
  );
}

function ForwardModal({
  sessionId,
  onSelect,
  onClose,
}: {
  sessionId: string;
  onSelect: (chatId: string) => void;
  onClose: () => void;
}) {
  const { chats } = useWhatsAppStore();

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <h3>Transférer vers…</h3>
        <div className="forward-chat-list">
          {chats.map((chat) => (
            <button
              key={chat.id}
              className="forward-chat-item"
              onClick={() => onSelect(chat.id)}
            >
              {chat.name}
            </button>
          ))}
        </div>
        <button onClick={onClose}>Annuler</button>
      </div>
    </div>
  );
}
