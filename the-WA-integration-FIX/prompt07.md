# prompt07 — Message Actions: Reply, Forward, React (Fix "Message Not Found")

## Root cause of "message not found"

The error occurs because reaction/reply/forward calls are sending the **MongoDB document `_id`** instead of the **WhatsApp native message `id`** (e.g. `true_628123456789@c.us_3EB0ABCD`).

OpenWA's `react`, `reply`, and `forward` endpoints all require the **WA native message id** — the string that starts with `true_` or `false_` and contains the JID and a hex suffix.

**Fix:** Always use `message.id` (the WA native id stored as `waMessageId` in your Mongoose model), never `message._id` (the MongoDB ObjectId).

---

## The three send payloads (copy these exactly)

### Reply
```json
POST /api/sessions/:sessionId/messages/reply
{
  "chatId": "628123456789@c.us",
  "quotedMessageId": "true_628123456789@c.us_3EB0ABCD",   ← WA native id
  "text": "Reply text here"
}
```

### React
```json
POST /api/sessions/:sessionId/messages/react
{
  "chatId": "628123456789@c.us",
  "messageId": "true_628123456789@c.us_3EB0ABCD",         ← WA native id
  "emoji": "👍"
}
```
Empty string emoji `""` removes the reaction.

### Forward
```json
POST /api/sessions/:sessionId/messages/forward
{
  "fromChatId": "628111111111@c.us",
  "toChatId": "628222222222@c.us",
  "messageId": "true_628111111111@c.us_3EB0XYZ"           ← WA native id
}
```

---

## MessageActions component

```tsx
// src/components/whatsapp/MessageActions.tsx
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
  onReply?: (msg: OWAMessage) => void;   // tells the send panel which message to quote
}

const EMOJI_LIST = ['👍', '❤️', '😂', '😮', '😢', '🙏'];

export function MessageActions({ message, sessionId, onReply }: MessageActionsProps) {
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);
  const [showForwardModal, setShowForwardModal] = useState(false);
  const { updateMessageReactions, revokeMessage } = useWhatsAppStore();

  // ── React ──────────────────────────────────────────────────────────────────
  const handleReact = async (emoji: string) => {
    setShowEmojiPicker(false);
    try {
      // Use message.id — the WA native id, NOT any MongoDB _id
      await reactToMessage(sessionId, message.chatId, message.id, emoji);
      // Optimistic update (webhook will confirm)
      // Build optimistic reactions map
    } catch (err) {
      console.error('React failed:', err);
      alert(`Réaction échouée: ${(err as Error).message}`);
    }
  };

  // ── Reply ──────────────────────────────────────────────────────────────────
  const handleReply = () => {
    // Pass the message up so the send panel can pre-fill quotedMessageId
    onReply?.(message);
  };

  // ── Forward ───────────────────────────────────────────────────────────────
  const handleForward = (toChatId: string) => {
    setShowForwardModal(false);
    forwardMessage(sessionId, message.chatId, toChatId, message.id)
      .catch((err) => {
        console.error('Forward failed:', err);
        alert(`Transfert échoué: ${(err as Error).message}`);
      });
  };

  // ── Delete ────────────────────────────────────────────────────────────────
  const handleDelete = async () => {
    if (!confirm('Supprimer ce message pour tout le monde?')) return;
    try {
      await deleteMessage(sessionId, message.chatId, message.id, true);
      revokeMessage(message.id, message.chatId);  // optimistic
    } catch (err) {
      console.error('Delete failed:', err);
    }
  };

  return (
    <div className="message-actions">
      {/* Emoji quick reactions */}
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

      {/* Reply */}
      <button className="action-btn" title="Répondre" onClick={handleReply}>
        ↩️
      </button>

      {/* Forward */}
      <button className="action-btn" title="Transférer" onClick={() => setShowForwardModal(true)}>
        ↪️
      </button>

      {/* Delete (only own messages) */}
      {message.fromMe && (
        <button className="action-btn action-btn--danger" title="Supprimer" onClick={handleDelete}>
          🗑️
        </button>
      )}

      {/* Forward chat picker modal */}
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

// ── Forward modal ─────────────────────────────────────────────────────────────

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
```

---

## SendPanel with reply support

The send panel needs to know which message is being replied to, so it can send `quotedMessageId`.

```tsx
// src/components/whatsapp/SendPanel.tsx
'use client';
import { useState, useRef } from 'react';
import type { OWAMessage } from '@/lib/openwa';
import {
  sendText,
  sendImage,
  sendVideo,
  sendAudio,
  sendDocument,
  replyToMessage,
} from '@/lib/openwa';
import { useWhatsAppStore } from '@/stores/whatsappStore';

interface SendPanelProps {
  sessionId: string;
  chatId: string;
  replyTo?: OWAMessage | null;        // set by MessageActions.onReply
  onClearReply?: () => void;
}

export function SendPanel({ sessionId, chatId, replyTo, onClearReply }: SendPanelProps) {
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [attachType, setAttachType] = useState<'image' | 'video' | 'audio' | 'document' | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const { appendMessage } = useWhatsAppStore();

  const toBase64 = (file: File): Promise<string> =>
    new Promise((res, rej) => {
      const r = new FileReader();
      r.onload = () => res((r.result as string).split(',')[1]);
      r.onerror = rej;
      r.readAsDataURL(file);
    });

  const handleSendText = async () => {
    if (!text.trim()) return;
    setSending(true);
    try {
      if (replyTo) {
        // Use the WA native id as quotedMessageId
        await replyToMessage(sessionId, chatId, replyTo.id, text.trim());
        onClearReply?.();
      } else {
        await sendText(sessionId, chatId, text.trim());
      }
      setText('');
    } catch (err) {
      alert(`Envoi échoué: ${(err as Error).message}`);
    } finally {
      setSending(false);
    }
  };

  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !attachType) return;
    setSending(true);
    try {
      const base64 = await toBase64(file);
      const opts = { base64, mimetype: file.type, filename: file.name };

      switch (attachType) {
        case 'image':
          await sendImage(sessionId, chatId, opts);
          break;
        case 'video':
          await sendVideo(sessionId, chatId, opts);
          break;
        case 'audio':
          // PTT voice note: use audio/ogg if possible
          await sendAudio(sessionId, chatId, { ...opts, ptt: file.type === 'audio/ogg' });
          break;
        case 'document':
          await sendDocument(sessionId, chatId, opts);
          break;
      }
      setAttachType(null);
    } catch (err) {
      alert(`Envoi fichier échoué: ${(err as Error).message}`);
    } finally {
      setSending(false);
      e.target.value = '';
    }
  };

  return (
    <div className="send-panel">
      {/* Reply preview */}
      {replyTo && (
        <div className="reply-preview">
          <span className="reply-bar" />
          <div className="reply-content">
            <strong>{replyTo.fromMe ? 'Vous' : replyTo.contact?.pushName ?? replyTo.from}</strong>
            <p>{replyTo.body ?? '[Media]'}</p>
          </div>
          <button className="reply-clear" onClick={onClearReply}>✕</button>
        </div>
      )}

      <div className="send-row">
        {/* Attachment picker */}
        <div className="attach-menu">
          <button className="attach-btn" title="Image" onClick={() => { setAttachType('image'); fileRef.current?.click(); }}>🖼️</button>
          <button className="attach-btn" title="Vidéo" onClick={() => { setAttachType('video'); fileRef.current?.click(); }}>🎬</button>
          <button className="attach-btn" title="Audio" onClick={() => { setAttachType('audio'); fileRef.current?.click(); }}>🎤</button>
          <button className="attach-btn" title="Document" onClick={() => { setAttachType('document'); fileRef.current?.click(); }}>📄</button>
          <input
            ref={fileRef}
            type="file"
            style={{ display: 'none' }}
            accept={
              attachType === 'image' ? 'image/*' :
              attachType === 'video' ? 'video/*' :
              attachType === 'audio' ? 'audio/*' :
              '*/*'
            }
            onChange={handleFileSelect}
          />
        </div>

        {/* Text input */}
        <textarea
          className="send-input"
          placeholder="Écrire un message…"
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault();
              handleSendText();
            }
          }}
          rows={1}
          disabled={sending}
        />

        {/* Send button */}
        <button
          className="send-btn"
          onClick={handleSendText}
          disabled={sending || !text.trim()}
        >
          {sending ? '⏳' : '➤'}
        </button>
      </div>
    </div>
  );
}
```

---

## Wiring MessageBubble ↔ MessageActions ↔ SendPanel

In `MessageThread.tsx`, manage `replyTo` state at the thread level:

```tsx
// src/components/whatsapp/MessageThread.tsx (updated)
const [replyTo, setReplyTo] = useState<OWAMessage | null>(null);

// In JSX:
<div className="thread-container">
  <div className="message-list">
    {chatMessages.map((msg) => (
      <MessageBubble
        key={msg.id}
        message={msg}
        sessionId={sessionId}
        onReply={setReplyTo}      // ← pass down
      />
    ))}
    <div ref={bottomRef} />
  </div>
  <SendPanel
    sessionId={sessionId}
    chatId={chatId}
    replyTo={replyTo}
    onClearReply={() => setReplyTo(null)}
  />
</div>
```

And in `MessageBubble.tsx`, forward `onReply` to `MessageActions`:

```tsx
<MessageActions
  message={message}
  sessionId={sessionId}
  onReply={onReply}   // ← forwarded from MessageThread
/>
```

## Checklist
- [ ] `reactToMessage` uses `message.id` (WA native `true_628...@c.us_3EB...`), never MongoDB `_id`
- [ ] `replyToMessage` uses `message.id` as `quotedMessageId`
- [ ] `forwardMessage` uses `message.id` as `messageId`
- [ ] Reply preview shows quoted message content above the send input
- [ ] Clearing the reply resets the send panel to normal mode
- [ ] Forward modal lets user pick destination chat from `chats` store
- [ ] Delete calls `deleteMessage` then optimistically marks as revoked in store
- [ ] Error messages are user-readable (not raw JSON)
- [ ] `MessageActions` only shows delete button for `message.fromMe === true`