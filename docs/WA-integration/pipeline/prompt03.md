# Prompt 03 — Messages Core (15 Endpoints)

> **Scope:** All core messaging endpoints — text, template, every media type, location, contact, sticker, reply, forward, react
> **Depends on:** Prompt 01 (Foundation)
> **Outputs:** 15 API routes + service layer + React hook for sending

---

## YOUR TASK

Implement all core messaging endpoints. Every endpoint must produce: DB model method, service class method, API route handler.

---

## ENDPOINT CHECKLIST

| # | Method | Path | DB | API | UI | UseCase |
|---|--------|------|----|-----|----|---------|
| 17 | GET | `/api/sessions/:sessionId/messages` | ☐ | ☐ | ☐ | ☐ |
| 18 | POST | `/api/sessions/:sessionId/messages/send-text` | ☐ | ☐ | ☐ | ☐ |
| 19 | POST | `/api/sessions/:sessionId/messages/send-template` | ☐ | ☐ | ☐ | ☐ |
| 20 | POST | `/api/sessions/:sessionId/messages/send-image` | ☐ | ☐ | ☐ | ☐ |
| 21 | POST | `/api/sessions/:sessionId/messages/send-video` | ☐ | ☐ | ☐ | ☐ |
| 22 | POST | `/api/sessions/:sessionId/messages/send-audio` | ☐ | ☐ | ☐ | ☐ |
| 23 | POST | `/api/sessions/:sessionId/messages/send-document` | ☐ | ☐ | ☐ | ☐ |
| 24 | POST | `/api/sessions/:sessionId/messages/send-location` | ☐ | ☐ | ☐ | ☐ |
| 25 | POST | `/api/sessions/:sessionId/messages/send-contact` | ☐ | ☐ | ☐ | ☐ |
| 26 | POST | `/api/sessions/:sessionId/messages/send-sticker` | ☐ | ☐ | ☐ | ☐ |
| 29 | POST | `/api/sessions/:sessionId/messages/reply` | ☐ | ☐ | ☐ | ☐ |
| 30 | POST | `/api/sessions/:sessionId/messages/forward` | ☐ | ☐ | ☐ | ☐ |
| 31 | POST | `/api/sessions/:sessionId/messages/react` | ☐ | ☐ | ☐ | ☐ |
| 34 | POST | `/api/sessions/:sessionId/messages/delete` | ☐ | ☐ | ☐ | ☐ |

---

## IMPLEMENTATION DETAILS

### Service Layer: `src/lib/services/openwa.messages.ts`

```typescript
export const MessagesService = {
  async list(sessionId: string, limit = 100, offset = 0) {
    return openwa.get(`/sessions/${sessionId}/messages?limit=${limit}&offset=${offset}`);
  },

  async sendText(sessionId: string, to: string, text: string, options?: TextOptions) {
    return openwa.post(`/sessions/${sessionId}/messages/send-text`, {
      to, text,
      quotedMessageId: options?.quotedMessageId,
      linkPreview: options?.linkPreview ?? true,
      mentions: options?.mentions,
    });
  },

  async sendTemplate(sessionId: string, to: string, templateName: string, vars: Record<string, string>) {
    return openwa.post(`/sessions/${sessionId}/messages/send-template`, { to, templateName, vars });
  },

  async sendImage(sessionId: string, to: string, mediaUrl: string, caption?: string, options?: MediaOptions) {
    return openwa.post(`/sessions/${sessionId}/messages/send-image`, {
      to, caption,
      media: mediaUrl,
      sendAsSticker: options?.sendAsSticker ?? false,
      sendAsDocument: options?.sendAsDocument ?? false,
      mimeType: options?.mimeType,
      width: options?.width,
      height: options?.height,
      quotedMessageId: options?.quotedMessageId,
      mentions: options?.mentions,
      parsePreview: options?.parsePreview ?? false,
    });
  },

  async sendVideo(sessionId: string, to: string, mediaUrl: string, caption?: string, options?: MediaOptions) {
    return openwa.post(`/sessions/${sessionId}/messages/send-video`, {
      to, caption,
      media: mediaUrl,
      quotedMessageId: options?.quotedMessageId,
      mentions: options?.mentions,
      parsePreview: options?.parsePreview ?? false,
    });
  },

  async sendAudio(sessionId: string, to: string, mediaUrl: string, ptt = true) {
    return openwa.post(`/sessions/${sessionId}/messages/send-audio`, {
      to, ptt,
      media: mediaUrl,
    });
  },

  async sendDocument(sessionId: string, to: string, mediaUrl: string, filename: string, caption?: string, options?: MediaOptions) {
    return openwa.post(`/sessions/${sessionId}/messages/send-document`, {
      to, filename, caption,
      media: mediaUrl,
      mimeType: options?.mimeType,
      quotedMessageId: options?.quotedMessageId,
    });
  },

  async sendLocation(sessionId: string, to: string, lat: number, lng: number, address?: string) {
    return openwa.post(`/sessions/${sessionId}/messages/send-location`, { to, lat, lng, address });
  },

  async sendContact(sessionId: string, to: string, contactId: string) {
    return openwa.post(`/sessions/${sessionId}/messages/send-contact`, { to, contactId });
  },

  async sendSticker(sessionId: string, to: string, mediaUrl: string) {
    return openwa.post(`/sessions/${sessionId}/messages/send-sticker`, { to, media: mediaUrl });
  },

  async reply(sessionId: string, to: string, messageId: string, text: string) {
    return openwa.post(`/sessions/${sessionId}/messages/reply`, { to, messageId, text });
  },

  async forward(sessionId: string, to: string, messageId: string) {
    return openwa.post(`/sessions/${sessionId}/messages/forward`, { to, messageId });
  },

  async react(sessionId: string, messageId: string, emoji: string) {
    return openwa.post(`/sessions/${sessionId}/messages/react`, { messageId, emoji });
  },

  async deleteMessage(sessionId: string, messageId: string, everyone = false) {
    return openwa.post(`/sessions/${sessionId}/messages/delete`, { messageId, everyone });
  },
};
```

### Unified Send API Route: `src/app/api/whatsapp/send/route.ts`

Instead of creating 14 separate route files, create ONE unified send endpoint that dispatches to the correct service method based on message type:

```typescript
// POST /api/whatsapp/send
// Body: { type: 'text' | 'image' | 'video' | 'audio' | 'document' | 'location' | 'contact' | 'sticker' | 'template' | 'reply' | 'forward' | 'react', ...type-specific fields }

const sendSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('text'), to: z.string(), text: z.string(), quotedMessageId: z.string().optional(), linkPreview: z.boolean().optional() }),
  z.object({ type: z.literal('image'), to: z.string(), mediaUrl: z.string(), caption: z.string().optional(), sendAsSticker: z.boolean().optional(), sendAsDocument: z.boolean().optional() }),
  // ... for each message type
]);
```

Flow:
1. Authenticate user
2. Get agent's session from `AgentWhatsAppSession.findOne({ agentId })`
3. Validate ownership via `AgentSessionService.validateOwnership`
4. Parse body with Zod schema
5. Switch on `type` to call the correct `MessagesService` method
6. Log to audit collection
7. Store message in `WhatsAppMessage` collection with `direction: 'outbound'`
8. Return `{ success: true, data: result }`

### DB Persistence

Every outbound message must be saved:

```typescript
// After successful send
await WhatsAppMessage.create({
  sessionId: openwaSessionId,
  chatId: to,
  openwaMessageId: result.id,
  fromMe: true,
  body: text || caption || '',
  type,
  mediaUrl,
  mediaMime,
  quotedMessageId,
  timestamp: new Date(),
  direction: 'outbound',
  status: 'sent',
  agentId: user.id,
});

// Update or create conversation
await WhatsAppConversation.findOneAndUpdate(
  { sessionId: openwaSessionId, chatId: to },
  { lastMessage: body, lastMessageAt: new Date(), $inc: { unreadCount: 0 } },
  { upsert: true }
);
```

### React Hook: `src/hooks/useWhatsAppMessages.ts`

```typescript
interface UseWhatsAppMessagesOptions {
  sessionId?: string;
  chatId?: string;
  limit?: number;
}

interface SendMessageInput {
  type: MessageType;
  to: string;
  // ... type-specific fields
}

export function useWhatsAppMessages({ sessionId, chatId, limit = 50 }: UseWhatsAppMessagesOptions) {
  // Query: fetch messages
  const messagesQuery = useQuery({
    queryKey: ['whatsapp-messages', sessionId, chatId, limit],
    queryFn: () => fetchMessages(sessionId!, chatId!, limit),
    enabled: !!sessionId && !!chatId,
    staleTime: 30000,
  });

  // Mutation: send message
  const sendMutation = useMutation({
    mutationFn: (input: SendMessageInput) => fetch('/api/whatsapp/send', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(input),
    }).then(r => r.json()),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['whatsapp-messages', sessionId, chatId] });
    },
  });

  // Helper send functions
  const sendText = (to: string, text: string, options?: TextOptions) =>
    sendMutation.mutateAsync({ type: 'text', to, text, ...options });

  const sendImage = (to: string, mediaUrl: string, caption?: string, options?: MediaOptions) =>
    sendMutation.mutateAsync({ type: 'image', to, mediaUrl, caption, ...options });

  // ... for each message type

  const sendTemplate = (to: string, templateName: string, vars: Record<string, string>) =>
    sendMutation.mutateAsync({ type: 'template', to, templateName, vars });

  return {
    messages: messagesQuery.data ?? [],
    isLoading: messagesQuery.isLoading,
    sendText, sendImage, sendVideo, sendAudio, sendDocument,
    sendLocation, sendContact, sendSticker, sendTemplate,
    sendReply, sendForward, sendReact,
    isSending: sendMutation.isPending,
    sendError: sendMutation.error,
  };
}
```

### Unified Response Shape

Every API response must follow:
```typescript
interface ApiResponse<T> {
  success: boolean;
  data?: T;
  error?: string;
  meta?: { total?: number; limit?: number; offset?: number };
}
```

---

## VERIFICATION

1. All 15 `MessagesService` methods call correct OpenWA endpoints
2. `POST /api/whatsapp/send` validates body with Zod discriminated union
3. Every send is persisted to `WhatsAppMessage` collection
4. Every send creates/updates `WhatsAppConversation` record
5. Every send logs to audit collection
6. Ownership validation happens before every send
7. `useWhatsAppMessages` hook has helpers for all message types
8. `npx tsc --noEmit` passes
9. All media sends (image, video, audio, document) handle Cloudinary URLs correctly

---

## STOP CONDITION

All 14 endpoint checkboxes must be ✅. A message of each type (text, image, template) must successfully send, persist to DB, and appear in the conversation.
