# Prompt 06 — Labels, Channels, Status & Catalog (19 Endpoints)

> **Scope:** Business labels, channel subscribe/read, status story updates, product catalog
> **Depends on:** Prompt 01 (Foundation)
> **Outputs:** 19 API routes + service layer + UI components

---

## YOUR TASK

Implement all Labels, Channels, Status, and Catalog endpoints. These are supporting modules that enhance the core messaging experience.

---

## ENDPOINT CHECKLIST

### LABELS (5 endpoints)

| # | Method | Path | DB | API | UI | UseCase |
|---|--------|------|----|-----|----|---------|
| 66 | GET | `/api/sessions/:sessionId/labels` | ☐ | ☐ | ☐ | ☐ |
| 67 | GET | `/api/sessions/:sessionId/labels/:labelId` | ☐ | ☐ | ☐ | ☐ |
| 68 | GET | `/api/sessions/:sessionId/labels/chat/:chatId` | ☐ | ☐ | ☐ | ☐ |
| 69 | POST | `/api/sessions/:sessionId/labels/chat/:chatId` | ☐ | ☐ | ☐ | ☐ |
| 70 | DELETE | `/api/sessions/:sessionId/labels/chat/:chatId/:labelId` | ☐ | ☐ | ☐ | ☐ |

### CHANNELS (5 endpoints)

| # | Method | Path | DB | API | UI | UseCase |
|---|--------|------|----|-----|----|---------|
| 71 | GET | `/api/sessions/:sessionId/channels` | ☐ | ☐ | ☐ | ☐ |
| 72 | GET | `/api/sessions/:sessionId/channels/:channelId` | ☐ | ☐ | ☐ | ☐ |
| 73 | DELETE | `/api/sessions/:sessionId/channels/:channelId` | ☐ | ☐ | ☐ | ☐ |
| 74 | GET | `/api/sessions/:sessionId/channels/:channelId/messages` | ☐ | ☐ | ☐ | ☐ |
| 75 | POST | `/api/sessions/:sessionId/channels/subscribe` | ☐ | ☐ | ☐ | ☐ |

### STATUS (6 endpoints)

| # | Method | Path | DB | API | UI | UseCase |
|---|--------|------|----|-----|----|---------|
| 76 | GET | `/api/sessions/:sessionId/status` | ☐ | ☐ | ☐ | ☐ |
| 77 | GET | `/api/sessions/:sessionId/status/:contactId` | ☐ | ☐ | ☐ | ☐ |
| 78 | POST | `/api/sessions/:sessionId/status/send-text` | ☐ | ☐ | ☐ | ☐ |
| 79 | POST | `/api/sessions/:sessionId/status/send-image` | ☐ | ☐ | ☐ | ☐ |
| 80 | POST | `/api/sessions/:sessionId/status/send-video` | ☐ | ☐ | ☐ | ☐ |
| 81 | DELETE | `/api/sessions/:sessionId/status/:statusId` | ☐ | ☐ | ☐ | ☐ |

### CATALOG (3 endpoints)

| # | Method | Path | DB | API | UI | UseCase |
|---|--------|------|----|-----|----|---------|
| 82 | GET | `/api/sessions/:sessionId/catalog` | ☐ | ☐ | ☐ | ☐ |
| 83 | GET | `/api/sessions/:sessionId/catalog/products` | ☐ | ☐ | ☐ | ☐ |
| 84 | GET | `/api/sessions/:sessionId/catalog/products/:productId` | ☐ | ☐ | ☐ | ☐ |

---

## CRM USE CASES

1. **Labels** — Categorize patient conversations ("Urgent", "Follow-up", "Prescription")
2. **Channels** — Subscribe to health news channels
3. **Status Marketing** — Post promotional stories visible to patients
4. **Product Catalog** — Browse and share products directly in chat

---

## IMPLEMENTATION DETAILS

### Service Layer: `src/lib/services/openwa.labels.ts`

```typescript
export const LabelsService = {
  async list(sessionId: string) {
    return openwa.get(`/sessions/${sessionId}/labels`);
  },
  async get(sessionId: string, labelId: string) {
    return openwa.get(`/sessions/${sessionId}/labels/${labelId}`);
  },
  async getForChat(sessionId: string, chatId: string) {
    return openwa.get(`/sessions/${sessionId}/labels/chat/${chatId}`);
  },
  async assign(sessionId: string, chatId: string, labelIds: string[]) {
    return openwa.post(`/sessions/${sessionId}/labels/chat/${chatId}`, { labelIds });
  },
  async remove(sessionId: string, chatId: string, labelId: string) {
    return openwa.delete(`/sessions/${sessionId}/labels/chat/${chatId}/${labelId}`);
  },
};
```

### Service Layer: `src/lib/services/openwa.channels.ts`

```typescript
export const ChannelsService = {
  async list(sessionId: string) {
    return openwa.get(`/sessions/${sessionId}/channels`);
  },
  async get(sessionId: string, channelId: string) {
    return openwa.get(`/sessions/${sessionId}/channels/${channelId}`);
  },
  async delete(sessionId: string, channelId: string) {
    return openwa.delete(`/sessions/${sessionId}/channels/${channelId}`);
  },
  async getMessages(sessionId: string, channelId: string, limit = 50) {
    return openwa.get(`/sessions/${sessionId}/channels/${channelId}/messages?limit=${limit}`);
  },
  async subscribe(sessionId: string, channelIds: string[]) {
    return openwa.post(`/sessions/${sessionId}/channels/subscribe`, { channelIds });
  },
};
```

### Service Layer: `src/lib/services/openwa.status.ts`

```typescript
export const StatusService = {
  async list(sessionId: string) {
    return openwa.get(`/sessions/${sessionId}/status`);
  },
  async getForContact(sessionId: string, contactId: string) {
    return openwa.get(`/sessions/${sessionId}/status/${contactId}`);
  },
  async sendText(sessionId: string, text: string) {
    return openwa.post(`/sessions/${sessionId}/status/send-text`, { text });
  },
  async sendImage(sessionId: string, mediaUrl: string, caption?: string) {
    return openwa.post(`/sessions/${sessionId}/status/send-image`, { media: mediaUrl, caption });
  },
  async sendVideo(sessionId: string, mediaUrl: string, caption?: string) {
    return openwa.post(`/sessions/${sessionId}/status/send-video`, { media: mediaUrl, caption });
  },
  async delete(sessionId: string, statusId: string) {
    return openwa.delete(`/sessions/${sessionId}/status/${statusId}`);
  },
};
```

### Service Layer: `src/lib/services/openwa.catalog.ts`

```typescript
export const CatalogService = {
  async list(sessionId: string) {
    return openwa.get(`/sessions/${sessionId}/catalog`);
  },
  async getProducts(sessionId: string, limit = 50) {
    return openwa.get(`/sessions/${sessionId}/catalog/products?limit=${limit}`);
  },
  async getProduct(sessionId: string, productId: string) {
    return openwa.get(`/sessions/${sessionId}/catalog/products/${productId}`);
  },
};
```

### Label Sync

Like contacts, labels must be synced periodically:

```typescript
export async function syncLabels(sessionId: string, openwaSessionId: string) {
  const labels = await LabelsService.list(openwaSessionId);
  for (const label of labels) {
    await WhatsAppLabel.findOneAndUpdate(
      { openwaId: label.id, sessionId: openwaSessionId },
      { name: label.name, colorHex: label.colorHex, updatedAt: new Date() },
      { upsert: true }
    );
  }
}
```

### Status Marketing Component

**File:** `src/components/whatsapp/StatusComposer.tsx`

A component that allows sending status updates:
- Text input for text statuses
- Image/video upload (via Cloudinary)
- Preview before sending
- History of recent statuses

---

## VERIFICATION

1. All 5 Labels methods call correct OpenWA endpoints
2. All 5 Channels methods call correct OpenWA endpoints
3. All 6 Status methods call correct OpenWA endpoints
4. All 3 Catalog methods call correct OpenWA endpoints
5. Label sync updates MongoDB correctly
6. Status composer handles text, image, and video types
7. Product catalog displays products with images and prices
8. `npx tsc --noEmit` passes

---

## STOP CONDITION

All 19 endpoint checkboxes ✅. Status sending works, label sync works, catalog displays products.
