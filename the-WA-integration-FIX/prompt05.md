# prompt05 — Chat List + Message History (Correct Order + Real-time)

## Goal
Fix the chat list and message thread display so they:
- Load correctly from the webhook-populated DB (initial load) and live OpenWA API
- Sort chats most-recent-first (like WhatsApp Web left panel)
- Sort messages oldest-first top-to-bottom (like WhatsApp Web right panel)
- Update in real time via SSE/webhook without polling

---

## Part A — Chat list component

Find the existing chat list component (search for files rendering a list of chats/contacts) and audit then fix it.

### Correct data flow for chat list

```
Initial load:
  GET /api/sessions/:sessionId/chats          ← OpenWA live chat list
  → sorted by timestamp DESC (most recent first) ← already sorted by OpenWA
  → store in Zustand: store.setChats(chats)

Real-time updates (via SSE → useWhatsAppSSE hook):
  message.received event:
    → store.updateChatLastMessage(chatId, body, timestamp, type)
    → store.incrementUnread(chatId)
    → Zustand re-sorts the chat list

User opens a chat:
  → store.clearUnread(chatId)
  → markChatRead(sessionId, chatId)  ← tell OpenWA
```

### Chat list item format

Each chat item must show:
- Contact name or phone number (fallback if no name)
- Last message preview (truncated to ~40 chars)
- Time of last message (format: `HH:mm` for today, `DD/MM` for older)
- Unread badge (number, hidden when 0)
- Group icon if `isGroup === true`

### Timestamp formatting for chat list

```typescript
// src/utils/formatChatTime.ts
export function formatChatTime(epochSeconds: number): string {
  const date = new Date(epochSeconds * 1000);  // convert seconds → ms
  const now = new Date();
  const isToday =
    date.getDate() === now.getDate() &&
    date.getMonth() === now.getMonth() &&
    date.getFullYear() === now.getFullYear();

  if (isToday) {
    return date.toLocaleTimeString('fr-DZ', { hour: '2-digit', minute: '2-digit', hour12: false });
  }
  return date.toLocaleDateString('fr-DZ', { day: '2-digit', month: '2-digit' });
}
```

### Chat list component skeleton

```tsx
// src/components/whatsapp/ChatList.tsx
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

  // Initial load from OpenWA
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
```

---

## Part B — Message history component

### Correct data flow for messages

```
Initial load when a chat is opened:
  1. Try local DB first (fast, works offline):
     GET /api/whatsapp/messages?sessionId=...&chatId=...&limit=50
  2. If local DB has < 10 messages, fetch live from OpenWA:
     GET /api/sessions/:sessionId/messages/:chatId/history?limit=50
  3. Sort all messages by timestamp ASC (oldest first = top of view)
  4. Scroll to bottom (most recent)
  5. store.setMessages(chatId, messages)

Real-time additions (via useWhatsAppSSE):
  message.received or message.sent:
    → store.appendMessage(msg)   ← already handles dedup and re-sort
    → auto-scroll to bottom

Initial load via Next.js API route:
  The component calls /api/whatsapp/messages (CRM internal route)
  which queries MongoDB WhatsAppMessage collection.
```

### CRM internal API route for persisted messages

Create `src/app/api/whatsapp/messages/route.ts`:

```typescript
import { NextRequest, NextResponse } from 'next/server';
import { connectDB } from '@/lib/mongodb';
import { WhatsAppMessage } from '@/models/WhatsAppMessage';

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const sessionId = searchParams.get('sessionId');
  const chatId = searchParams.get('chatId');
  const limit = parseInt(searchParams.get('limit') ?? '50', 10);
  const offset = parseInt(searchParams.get('offset') ?? '0', 10);

  if (!sessionId || !chatId) {
    return NextResponse.json({ error: 'sessionId and chatId are required' }, { status: 400 });
  }

  await connectDB();

  const messages = await WhatsAppMessage.find({ sessionId, chatId })
    .sort({ timestamp: 1 })   // oldest first
    .skip(offset)
    .limit(limit)
    .lean();

  // Map Mongoose docs to OWAMessage shape
  const mapped = messages.map((m) => ({
    id: m.waMessageId,
    from: m.from,
    to: m.to,
    chatId: m.chatId,
    body: m.body,
    type: m.type,
    timestamp: Math.floor(m.timestamp.getTime() / 1000),  // back to epoch seconds
    fromMe: m.fromMe,
    isGroup: m.isGroup,
    hasMedia: m.hasMedia,
    media: m.media,
    quotedMessage: m.quotedMessage,
    contact: m.contact,
    status: m.status,
    reactions: m.reactions,
  }));

  return NextResponse.json(mapped);
}
```

### Message thread component skeleton

```tsx
// src/components/whatsapp/MessageThread.tsx
'use client';
import { useEffect, useRef, useCallback } from 'react';
import { useWhatsAppStore } from '@/stores/whatsappStore';
import { getChatHistory } from '@/lib/openwa';
import { MessageBubble } from './MessageBubble';

interface MessageThreadProps {
  sessionId: string;
  chatId: string;
}

export function MessageThread({ sessionId, chatId }: MessageThreadProps) {
  const { messages, setMessages } = useWhatsAppStore();
  const chatMessages = messages[chatId] ?? [];
  const bottomRef = useRef<HTMLDivElement>(null);

  const loadMessages = useCallback(async () => {
    try {
      // 1. Try local DB first
      const local = await fetch(
        `/api/whatsapp/messages?sessionId=${sessionId}&chatId=${encodeURIComponent(chatId)}&limit=50`
      ).then((r) => r.json());

      if (local.length >= 10) {
        setMessages(chatId, local);
        return;
      }

      // 2. Fallback to live OpenWA history
      const live = await getChatHistory(sessionId, chatId, 50);
      setMessages(chatId, live);
    } catch (err) {
      console.error('Failed to load messages:', err);
    }
  }, [sessionId, chatId]);

  useEffect(() => {
    loadMessages();
  }, [loadMessages]);

  // Auto-scroll to bottom when messages change
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [chatMessages.length]);

  return (
    <div className="message-thread">
      <div className="message-list">
        {chatMessages.map((msg) => (
          <MessageBubble
            key={msg.id}
            message={msg}
            sessionId={sessionId}
          />
        ))}
        <div ref={bottomRef} />
      </div>
    </div>
  );
}
```

---

## Part C — Date separators (WhatsApp Web style)

WhatsApp Web shows date separators between messages from different days:

```tsx
// src/components/whatsapp/DateSeparator.tsx
export function DateSeparator({ timestamp }: { timestamp: number }) {
  const date = new Date(timestamp * 1000);
  const today = new Date();
  const yesterday = new Date(today);
  yesterday.setDate(yesterday.getDate() - 1);

  let label: string;
  if (date.toDateString() === today.toDateString()) {
    label = "Aujourd'hui";
  } else if (date.toDateString() === yesterday.toDateString()) {
    label = 'Hier';
  } else {
    label = date.toLocaleDateString('fr-DZ', {
      day: '2-digit', month: 'long', year: 'numeric',
    });
  }

  return (
    <div className="date-separator">
      <span>{label}</span>
    </div>
  );
}
```

Use it when rendering the message list:

```tsx
// In MessageThread.tsx — wrap messages with date separators
{chatMessages.map((msg, idx) => {
  const showSeparator =
    idx === 0 ||
    new Date(chatMessages[idx - 1].timestamp * 1000).toDateString() !==
      new Date(msg.timestamp * 1000).toDateString();

  return (
    <div key={msg.id}>
      {showSeparator && <DateSeparator timestamp={msg.timestamp} />}
      <MessageBubble message={msg} sessionId={sessionId} />
    </div>
  );
})}
```

## Checklist
- [ ] Chat list sorted most-recent-first (most recent conversation at top)
- [ ] Message timestamps treated as epoch seconds (`new Date(ts * 1000)`)
- [ ] Messages sorted oldest-first (oldest message at top of thread)
- [ ] Auto-scroll to bottom on new messages
- [ ] Date separators between days
- [ ] Unread badges update in real time via SSE hook
- [ ] Chat time shows `HH:mm` for today, `DD/MM` for older
- [ ] Chat list re-sorts when a new message arrives in any chat