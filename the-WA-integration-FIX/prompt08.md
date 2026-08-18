# prompt08 — WhatsApp Popup: Match the Conversation Page + Use Webhook

## Problem
The WhatsApp popup (shown when clicking a chat from client or business pages) is implemented differently from the main `/chats` or conversation page. It probably:
- Makes direct polling REST calls instead of using the webhook-populated store
- Has a different (or absent) send panel
- Doesn't show media correctly
- Doesn't update in real time

## Goal
Make the popup use the **exact same components** as the main conversation page — `ChatList`, `MessageThread`, `MessageBubble`, `SendPanel`, `MessageActions`. Zero duplication.

---

## Step 1 — Find the popup component

Search the codebase:
```bash
grep -r "popup\|modal\|WhatsAppPopup\|ChatPopup\|whatsapp.*modal" --include="*.tsx" -l | grep -v node_modules
```

Read the file(s) found.

---

## Step 2 — Audit what the popup currently does wrong

Look for these antipatterns and note the file + line:

1. **Direct fetch inside the popup** instead of using the Zustand store:
   ```tsx
   // BAD — direct REST polling
   const [messages, setMessages] = useState([]);
   useEffect(() => {
     fetch('/api/whatsapp/messages/...').then(...)
     setInterval(() => fetch(...), 3000)  // polling — also wrong
   }, []);
   ```

2. **MongoDB `_id` used as message id for actions**:
   ```tsx
   // BAD
   reactToMessage(sessionId, chatId, message._id, emoji)
   //                                        ^^^^^ wrong — MongoDB id
   ```

3. **Different send function with different payload shape**:
   ```tsx
   // BAD — nested media
   fetch('/api/whatsapp/send', { body: JSON.stringify({ image: { url: '...' } }) })
   //                                                   ^^^^^^^^ wrong — should be flat
   ```

4. **No real-time updates** — no SSE connection, no store subscription

5. **Missing message history order** — newest first (wrong) or no sorting

---

## Step 3 — Refactor the popup to use shared components

The popup should be a thin wrapper around the same components:

```tsx
// src/components/whatsapp/WhatsAppPopup.tsx
'use client';
import { useState, useEffect } from 'react';
import { useWhatsAppStore } from '@/stores/whatsappStore';
import { useWhatsAppSSE } from '@/hooks/useWhatsAppSSE';
import { MessageThread } from './MessageThread';
import { SendPanel } from './SendPanel';
import type { OWAMessage } from '@/lib/openwa';

interface WhatsAppPopupProps {
  sessionId: string;
  chatId: string;           // JID: "628123@c.us" or "120363...@g.us"
  chatName?: string;
  onClose: () => void;
}

export function WhatsAppPopup({ sessionId, chatId, chatName, onClose }: WhatsAppPopupProps) {
  const [replyTo, setReplyTo] = useState<OWAMessage | null>(null);
  const { setActiveChatId, clearUnread } = useWhatsAppStore();

  // Connect to SSE stream for real-time updates
  // (If the root layout already mounts useWhatsAppSSE, skip this)
  useWhatsAppSSE();

  useEffect(() => {
    setActiveChatId(chatId);
    clearUnread(chatId);
    return () => setActiveChatId(null);
  }, [chatId]);

  return (
    <div className="wa-popup">
      {/* Header */}
      <div className="wa-popup__header">
        <div className="wa-popup__avatar">
          {chatName?.[0]?.toUpperCase() ?? '?'}
        </div>
        <div className="wa-popup__name">{chatName ?? chatId}</div>
        <button className="wa-popup__close" onClick={onClose} aria-label="Fermer">
          ✕
        </button>
      </div>

      {/* Message thread — SAME component as the conversation page */}
      <div className="wa-popup__body">
        <MessageThread
          sessionId={sessionId}
          chatId={chatId}
          onReply={setReplyTo}
        />
      </div>

      {/* Send panel — SAME component */}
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
```

CSS for the popup:

```css
/* wa-popup */
.wa-popup {
  position: fixed;
  bottom: 24px;
  right: 24px;
  width: 380px;
  height: 560px;
  background: var(--surface, #fff);
  border-radius: 12px;
  box-shadow: 0 8px 32px rgba(0,0,0,0.18);
  display: flex;
  flex-direction: column;
  z-index: 900;
  overflow: hidden;
}

.wa-popup__header {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 12px 16px;
  background: #075e54;  /* WhatsApp green */
  color: white;
}

.wa-popup__avatar {
  width: 36px; height: 36px;
  border-radius: 50%;
  background: rgba(255,255,255,0.2);
  display: flex; align-items: center; justify-content: center;
  font-weight: 700;
}

.wa-popup__name { flex: 1; font-weight: 600; }

.wa-popup__close {
  background: none; border: none; color: white;
  font-size: 18px; cursor: pointer; padding: 4px;
}

.wa-popup__body {
  flex: 1;
  overflow: hidden;
  display: flex;
  flex-direction: column;
}

.wa-popup__footer {
  border-top: 1px solid var(--border, #e0e0e0);
}
```

---

## Step 4 — Update client and business pages to use the popup

Find where the popup is triggered in `client.whatsapp` and `businesses.whatsapp` pages. It should look like:

```tsx
// In any page that triggers the WhatsApp popup:
const [popupChat, setPopupChat] = useState<{ chatId: string; name: string } | null>(null);

// Trigger (e.g. from a "Send WhatsApp" button):
const openWhatsApp = (phone: string, name: string) => {
  // phone must be formatted as JID: digits only + @c.us
  const chatId = `${phone.replace(/\D/g, '')}@c.us`;
  setPopupChat({ chatId, name });
};

// Render:
{popupChat && (
  <WhatsAppPopup
    sessionId={process.env.NEXT_PUBLIC_OPENWA_SESSION_ID!}
    chatId={popupChat.chatId}
    chatName={popupChat.name}
    onClose={() => setPopupChat(null)}
  />
)}
```

**Phone number → chatId conversion:**
```typescript
// Always strip non-digits and add @c.us
// Algerian numbers: 213XXXXXXXXX@c.us (country code 213)
function phoneToChatId(phone: string): string {
  const digits = phone.replace(/\D/g, '');
  // If starts with 0, replace with country code 213
  const normalized = digits.startsWith('0') ? '213' + digits.slice(1) : digits;
  return `${normalized}@c.us`;
}
```

---

## Step 5 — Remove polling, use SSE only

Search for any `setInterval`, `setTimeout` doing poll/refetch for WhatsApp messages and remove them:

```bash
grep -r "setInterval\|polling\|refetch" --include="*.tsx" | grep -i "whatsapp\|message\|chat" | grep -v node_modules
```

Any message polling should be replaced by the SSE hook already set up in prompt04.

---

## Step 6 — Make MessageThread work in popup height

The popup has a fixed height (560px). The `MessageThread` must fill `flex: 1` and scroll internally:

```css
/* MessageThread inside popup */
.message-thread {
  display: flex;
  flex-direction: column;
  height: 100%;
  overflow: hidden;
}

.message-list {
  flex: 1;
  overflow-y: auto;
  padding: 12px;
  display: flex;
  flex-direction: column;
  gap: 4px;
}
```

## Checklist
- [ ] Popup uses `MessageThread`, `MessageBubble`, `SendPanel` — no duplicate logic
- [ ] Popup connects to SSE (or relies on root-level SSE connection)
- [ ] Real-time messages appear in popup without polling
- [ ] Send text works from popup
- [ ] Send image/video/audio/document works from popup (same `SendPanel`)
- [ ] Reply works from popup (quotedMessageId = WA native id)
- [ ] React/forward works from popup
- [ ] Phone numbers converted to `<digits>@c.us` before use as chatId
- [ ] Popup scrolls to bottom on new message
- [ ] Popup respects fixed height with internal scroll
- [ ] No `setInterval` polling for messages