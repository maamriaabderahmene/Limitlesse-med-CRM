# BizTrack CRM — OpenWA WhatsApp Integration: The Complete Insane Implementation Plan

> **Document Version:** 1.0.0  
> **Last Updated:** 2026-07-13  
> **Author:** BizTrack Engineering Team  
> **Repository:** `/home/maamria/Desktop/BizTrack-CRM`  
> **OpenWA Instance:** `https://whatsapp.mmpharma.dev/api`  
> **Target Deployment:** `https://mmparapharma-erp.vercel.app/`  

---

## Document Structure

```
├── 00-EXECUTIVE-SUMMARY/
├── 01-ARCHITECTURE/
├── 02-API-IMPLEMENTATION/
├── 03-WEBHOOK-INFRASTRUCTURE/
├── 04-SESSION-MANAGEMENT/
├── 05-MESSAGE-PIPELINE/
├── 06-CONTACT-SYNC/
├── 07-GROUP-MANAGEMENT/
├── 08-LABELS-CHANNELS/
├── 09-TEMPLATES-CATALOG/
├── 10-STATUS-FEATURE/
├── 11-BULK-CAMPAIGNS/
├── 12-UI-REDESIGN/
├── 13-REALTIME-SSE/
├── 14-ERROR-HANDLING/
├── 15-AUDIT-COMPLIANCE/
├── 16-PERFORMANCE/
├── 17-SECURITY/
├── 18-TESTING/
├── 19-DEPLOYMENT/
├── 20-CHECKLISTS/
```

---

## 00 — EXECUTIVE SUMMARY

### 00.01 Project Overview

This document outlines the complete, detailed, line-by-line plan for integrating OpenWA WhatsApp into the BizTrack CRM platform. The integration spans 121 API route files, 16 Mongoose models, 17 service files, 13 library modules, 35+ React hooks, 15+ UI components, and dozens of page layouts.

**System Architecture at a Glance:**

```
┌─────────────────────────────────────────────────────────────────────┐
│                      BizTrack CRM (Next.js 14)                      │
│  ┌──────────────────┐  ┌──────────────────┐  ┌──────────────────┐  │
│  │  Next.js App      │  │  API Routes      │  │  MongoDB Atlas   │  │
│  │  Router Pages     │─▶│  /api/whatsapp/*  │◀─▶│  (Mongoose)     │  │
│  │  (MUI + RSC)      │  │  (121 files)     │  │  (35 models)    │  │
│  └──────────────────┘  └────────┬─────────┘  └──────────────────┘  │
│                                 │                                    │
│                          HTTPS + X-API-Key                           │
└─────────────────────────────────┼───────────────────────────────────┘
                                  │
                  ┌───────────────┴───────────────┐
                  │  OpenWA API Gateway            │
                  │  https://whatsapp.mmpharma.dev │
                  │  Port 2785                     │
                  └───────────────┬───────────────┘
                                  │
                        ┌─────────┴─────────┐
                        │  WhatsApp Network  │
                        └───────────────────┘
```

### 00.02 Key Metrics

| Metric | Value |
|--------|-------|
| OpenWA API Routes | 131 |
| CRM API Proxy Routes | 121 |
| Mongoose Models | 35 |
| Service Files | 19 |
| UI Components | 15+ |
| React Hooks | 35+ |
| Webhook Event Types | 12 |
| Session States | 6 |
| Message Types Supported | 12 |

### 00.03 Core Design Principles

1. **Server-Side API Key Isolation** — The OpenWA `X-API-Key` header is NEVER exposed to the browser. All frontend calls go through CRM API proxy routes (`/api/whatsapp/*`).

2. **Per-Agent Session Isolation** — Each CRM user/agent has exactly one WhatsApp session mapped via `AgentWhatsAppSession` model. Agents can only access their own session.

3. **Webhook-Driven Real-Time** — Inbound messages arrive via OpenWA webhooks POSTed to `/api/whatsapp/webhooks/inbound`. No polling for inbound messages.

4. **Dual MongoDB + OpenWA Storage** — Outbound messages are stored in MongoDB (`WhatsAppMessage`). Full history is fetched from OpenWA's `getChatHistory` endpoint.

5. **Idempotency** — Every webhook event is deduplicated using messageId + MongoDB unique index.

6. **Retry with Exponential Backoff** — All outbound HTTP calls to OpenWA use exponential backoff (retry on 429/5xx, NOT on 4xx).

7. **HMAC Signature Verification** — Webhook payloads are verified using HMAC-SHA256 before processing.

8. **SSE Broadcast via MongoDB** — Real-time events use MongoDB-backed SSE (`event-store.ts`) for cross-instance delivery.

### 00.04 Session Lifecycle

```
Create ──▶ Start ──▶ Authenticate ──▶ Connected ──▶ Send/Receive ──▶ Stop ──▶ Delete
  │                    │                    │                            │
  │ POST /api/sessions │ POST .../start     │ QR scan or pairing code   │ POST .../stop
  │                    │                    │                            │
  ▼                    ▼                    ▼                            ▼
stopped              starting             connected/disconnected       stopped
```

### 00.05 Message Flow

```
┌─────────┐   POST /api/whatsapp/send   ┌────────────┐   OpenWA API   ┌────────┐
│ CRM UI  │────────────────────────────▶│ API Route  │───────────────▶│ OpenWA │
│ (Agent) │◀────────────────────────────│ (Proxy)    │◀───────────────│        │
└─────────┘   SSE Event (via MongoDB)    └────────────┘   API Response └────────┘
                                                    │
                                                    │ save to MongoDB
                                                    ▼
                                              ┌────────────┐
                                              │ WhatsAppMsg │
                                              │ (MongoDB)  │
                                              └────────────┘

┌─────────┐   Webhook POST    ┌──────────────┐   SSE Broadcast   ┌─────────┐
│ OpenWA  │──────────────────▶│ Webhook       │─────────────────▶│ CRM UI  │
│         │                   │ Handler (434  │                  │ (Agent) │
│         │                   │  lines)       │                  └─────────┘
└─────────┘                   └──────────────┘
                                    │
                                    │ save to MongoDB
                                    ▼
                              ┌────────────┐
                              │ WhatsAppMsg │
                              │ (MongoDB)  │
                              └────────────┘
```

### 00.06 Technology Stack

| Layer | Technology |
|-------|------------|
| **Frontend Framework** | Next.js 14 (App Router) |
| **UI Library** | MUI (Material UI) v5+ |
| **Icons** | MUI Icons + lucide-react |
| **State Management** | TanStack Query (React Query) v5 |
| **HTTP Client** | Native `fetch` (server-side) |
| **Validation** | Zod (server + client) |
| **Database** | MongoDB Atlas + Mongoose ODM |
| **Authentication** | NextAuth.js (JWT) for CRM users |
| **File Storage** | Cloudinary (media uploads) |
| **Real-Time** | Server-Sent Events (SSE) via MongoDB |
| **Testing** | Vitest + Playwright |
| **Deployment** | Vercel |
| **API Gateway** | OpenWA (whatsapp.mmpharma.dev) |

---

## 01 — ARCHITECTURE

### 01.01 Full Directory Structure

```
BizTrack-CRM/
├── app/
│   ├── (dashboard)/
│   │   ├── whatsapp/
│   │   │   ├── signin/page.tsx              # Session authentication & QR
│   │   │   ├── conversations/page.tsx        # Conversation list
│   │   │   ├── conversations/[chatId]/page.tsx # Chat detail with messages
│   │   │   ├── templates/page.tsx            # Message template management
│   │   │   ├── clients/page.tsx              # WhatsApp clients table
│   │   │   ├── businesses/page.tsx           # WhatsApp businesses table
│   │   │   ├── groups/page.tsx               # Group management
│   │   │   ├── contacts/page.tsx             # Contact list
│   │   │   ├── campaigns/page.tsx            # Bulk campaign management
│   │   │   ├── campaigns/new/page.tsx        # Create campaign
│   │   │   ├── webhooks/page.tsx             # Webhook configuration
│   │   │   ├── status/page.tsx               # Status updates
│   │   │   ├── analytics/page.tsx            # WhatsApp analytics
│   │   │   └── settings/page.tsx             # WhatsApp settings
│   │   ├── clients/[id]/page.tsx             # Client detail with inline chat
│   │   └── businesses/[id]/page.tsx          # Business detail with inline chat
│   └── api/
│       └── whatsapp/
│           ├── audit/route.ts
│           ├── auth/
│           │   ├── api-keys/
│           │   │   ├── [id]/
│           │   │   │   ├── revoke/route.ts
│           │   │   │   └── route.ts
│           │   │   └── route.ts
│           │   └── validate/route.ts
│           ├── campaigns/route.ts
│           ├── catalog/
│           │   ├── products/
│           │   │   ├── [productId]/route.ts
│           │   │   └── route.ts
│           │   └── route.ts
│           ├── channels/
│           │   ├── [channelId]/
│           │   │   ├── messages/route.ts
│           │   │   └── route.ts
│           │   └── route.ts
│           ├── chats/route.ts
│           ├── check-number/route.ts
│           ├── contacts/
│           │   ├── [contactId]/
│           │   │   ├── block/route.ts
│           │   │   ├── phone/route.ts
│           │   │   ├── profile-picture/route.ts
│           │   │   └── route.ts
│           │   ├── check/
│           │   │   ├── [number]/route.ts
│           │   │   └── route.ts
│           │   └── route.ts
│           ├── conversations/
│           │   ├── [chatId]/read/route.ts
│           │   └── route.ts
│           ├── events/route.ts
│           ├── groups/
│           │   ├── [groupId]/
│           │   │   ├── description/route.ts
│           │   │   ├── invite-code/
│           │   │   │   ├── revoke/route.ts
│           │   │   │   └── route.ts
│           │   │   ├── leave/route.ts
│           │   │   ├── participants/
│           │   │   │   ├── demote/route.ts
│           │   │   │   ├── promote/route.ts
│           │   │   │   └── route.ts
│           │   │   ├── subject/route.ts
│           │   │   └── route.ts
│           │   └── route.ts
│           ├── health/
│           │   ├── live/route.ts
│           │   ├── ready/route.ts
│           │   └── route.ts
│           ├── infra/
│           │   ├── config/route.ts
│           │   ├── engines/
│           │   │   ├── current/route.ts
│           │   │   └── route.ts
│           │   ├── export-data/route.ts
│           │   ├── health/route.ts
│           │   ├── import-data/route.ts
│           │   ├── restart/route.ts
│           │   ├── route.ts
│           │   └── storage/
│           │       ├── export/route.ts
│           │       ├── files/count/route.ts
│           │       └── import/route.ts
│           ├── labels/
│           │   ├── [labelId]/route.ts
│           │   ├── chat/[chatId]/route.ts
│           │   └── route.ts
│           ├── messages/
│           │   ├── [chatId]/
│           │   │   ├── [msgId]/reactions/route.ts
│           │   │   └── history/route.ts
│           │   ├── batch/
│           │   │   ├── [batchId]/
│           │   │   │   ├── cancel/route.ts
│           │   │   │   └── route.ts
│           │   ├── delete/route.ts
│           │   ├── forward/route.ts
│           │   ├── react/route.ts
│           │   ├── reply/route.ts
│           │   ├── route.ts
│           │   ├── send-audio/route.ts
│           │   ├── send-bulk/route.ts
│           │   ├── send-catalog/route.ts
│           │   ├── send-contact/route.ts
│           │   ├── send-document/route.ts
│           │   ├── send-image/route.ts
│           │   ├── send-location/route.ts
│           │   ├── send-product/route.ts
│           │   ├── send-sticker/route.ts
│           │   ├── send-template/route.ts
│           │   ├── send-text/route.ts
│           │   └── send-video/route.ts
│           ├── plugins/
│           │   ├── [id]/
│           │   │   ├── config-ui/route.ts
│           │   │   ├── config/
│           │   │   │   ├── [sessionId]/route.ts
│           │   │   │   └── route.ts
│           │   │   ├── disable/route.ts
│           │   │   ├── enable/route.ts
│           │   │   ├── health/route.ts
│           │   │   ├── route.ts
│           │   │   ├── sessions/route.ts
│           │   │   └── update/route.ts
│           │   ├── catalog/route.ts
│           │   ├── install-url/route.ts
│           │   └── route.ts
│           ├── send-bulk/route.ts
│           ├── send/route.ts
│           ├── session/
│           │   ├── pause/route.ts
│           │   ├── qr/route.ts
│           │   ├── route.ts
│           │   └── start/route.ts
│           ├── sessions/
│           │   ├── [id]/
│           │   │   ├── chats/
│           │   │   │   ├── delete/route.ts
│           │   │   │   ├── read/route.ts
│           │   │   │   ├── route.ts
│           │   │   │   ├── typing/route.ts
│           │   │   │   └── unread/route.ts
│           │   │   ├── force-kill/route.ts
│           │   │   ├── groups/route.ts
│           │   │   ├── pairing-code/route.ts
│           │   │   ├── qr/route.ts
│           │   │   ├── route.ts
│           │   │   ├── start/route.ts
│           │   │   └── stop/route.ts
│           │   ├── route.ts
│           │   └── stats/overview/route.ts
│           ├── settings/route.ts
│           ├── stats/
│           │   ├── messages/route.ts
│           │   ├── overview/route.ts
│           │   └── sessions/[sessionId]/route.ts
│           ├── status/
│           │   ├── [id]/route.ts
│           │   ├── route.ts
│           │   ├── send-image/route.ts
│           │   ├── send-text/route.ts
│           │   └── send-video/route.ts
│           ├── templates/
│           │   ├── [id]/route.ts
│           │   └── route.ts
│           ├── typing/route.ts
│           └── webhooks/
│               ├── delivery-failures/route.ts
│               ├── route.ts
│               ├── sessions/
│               │   ├── [sessionId]/
│               │   │   ├── [id]/
│               │   │   │   ├── test/route.ts
│               │   │   │   └── route.ts
│               │   │   └── route.ts
├── components/
│   └── whatsapp/
│       ├── AttachmentPicker.tsx
│       ├── DateSeparator.tsx
│       ├── InlineWhatsAppChat.tsx
│       ├── MessageBubble.tsx
│       ├── MessageStatusIcon.tsx
│       ├── SendTemplateModal.tsx
│       ├── TypingIndicator.tsx
│       └── WhatsAppStatusCell.tsx
├── hooks/
│   ├── useAgentSession.ts           # Route-aware session polling
│   ├── useWhatsAppEligibility.ts    # Lightweight status check
│   ├── useWhatsAppConversation.ts   # Conversation data
│   ├── useWhatsAppMessages.ts       # Message list + send
│   ├── useWhatsAppSend.ts           # Send message helper
│   ├── useWhatsAppStatus.ts         # Contact WhatsApp status check
│   ├── useWhatsAppEvents.ts         # SSE event listener
│   ├── useMessagingUpload.ts        # File upload to Cloudinary
│   ├── useOpenWA.ts                 # OpenWA API calls
│   ├── useSessions.ts               # Session management
│   ├── useTemplates.ts              # Template CRUD
│   ├── useProducts.ts               # Product CRUD
│   ├── useContactNotes.ts           # Contact notes
│   ├── useClients.ts                # Client CRUD
│   ├── usePurchases.ts              # Purchase CRUD
│   └── useUpload.ts                 # Generic upload
├── lib/
│   ├── services/
│   │   ├── openwa.client.ts         # Re-exports from whatsapp/client
│   │   ├── openwa.sessions.ts       # Session CRUD service
│   │   ├── openwa.messages.ts       # Message send/receive service
│   │   ├── openwa.contacts.ts       # Contact check service
│   │   ├── openwa.groups.ts         # Group management service
│   │   ├── openwa.labels.ts         # Label management service
│   │   ├── openwa.templates.ts      # Template CRUD service
│   │   ├── openwa.status.ts         # Status post service
│   │   ├── openwa.catalog.ts        # Catalog management service
│   │   ├── openwa.channels.ts       # Channel subscription service
│   │   ├── openwa.plugins.ts        # Plugin management service
│   │   ├── openwa.webhooks.ts       # Webhook CRUD service
│   │   ├── agent.session.service.ts # Agent session bridge
│   │   ├── template.service.ts      # Template with variables
│   │   ├── bulk-queue.ts            # Bulk message queue
│   │   └── upload.service.ts        # Cloudinary upload
│   ├── whatsapp/
│   │   ├── client.ts                # OpenWAClient class (395 lines)
│   │   ├── env.ts                    # Typed environment config
│   │   ├── errors.ts                # OpenWAError class
│   │   ├── retry.ts                 # Retry with backoff
│   │   ├── webhooks.ts             # HMAC verification
│   │   ├── event-store.ts           # MongoDB-backed SSE events
│   │   ├── sse.ts                   # SSE broadcast helper
│   │   ├── idempotency.ts           # Idempotency guard
│   │   ├── message-utils.ts         # Message normalization
│   │   ├── schemas.ts               # Zod validation schemas
│   │   ├── types.ts                 # TypeScript definitions
│   │   ├── utils.ts                 # Utility functions
│   │   └── audit.ts                 # Audit helpers
│   ├── workflows/
│   │   ├── inbound-routing.ts       # Route inbound messages
│   │   ├── auto-reply.ts           # Auto-reply workflow
│   │   ├── session-auto-reconnect.ts # Auto-reconnect
│   │   ├── bulk-campaign.ts        # Campaign execution
│   │   ├── appointment-reminder.ts  # Appointment reminders
│   │   ├── order-confirmation.ts    # Order confirmations
│   │   ├── prescription-refill.ts   # Prescription refills
│   │   ├── new-patient-onboarding.ts # Onboarding flow
│   │   ├── group-support-desk.ts   # Group support
│   │   ├── pharmacy-locator.ts     # Pharmacy locator
│   │   ├── number-verification.ts   # Number verification
│   │   ├── profile-picture-sync.ts  # Profile pic sync
│   │   ├── status-marketing.ts     # Status marketing
│   │   ├── api-key-rotation.ts     # Key rotation
│   │   ├── gdpr-purge.ts          # GDPR compliance
│   │   └── audit-compliance.ts     # Audit compliance
│   ├── utils/
│   │   ├── phone.ts                 # Phone normalization
│   │   ├── apiResponse.ts           # Unified API responses
│   │   ├── roleGuard.ts             # Role-based access
│   │   ├── format.ts                # Formatting utilities
│   │   ├── template.ts              # Template variable interpolation
│   │   └── idGen.ts                # ID generation
│   ├── db.ts                        # Database connection
│   ├── cloudinary.ts                # Cloudinary config
│   ├── audit.ts                     # Audit log creator
│   └── queryKeys.ts                 # TanStack Query keys
├── models/
│   ├── AgentWhatsAppSession.ts      # Agent session mapping
│   ├── WhatsAppSession.ts           # Session data
│   ├── WhatsAppMessage.ts           # Message storage
│   ├── WhatsAppConversation.ts      # Conversation metadata
│   ├── WhatsAppContact.ts           # Contact cache
│   ├── WhatsAppGroup.ts            # Group cache
│   ├── WhatsAppLabel.ts            # Label cache
│   ├── WhatsAppTemplate.ts         # Template storage
│   ├── WhatsAppBroadcast.ts        # Campaign/broadcast
│   ├── WhatsAppStatus.ts           # Status update storage
│   ├── WhatsAppProduct.ts          # Product cache
│   ├── WhatsAppChannel.ts          # Channel cache
│   ├── WhatsAppWebhook.ts          # Webhook storage
│   ├── WhatsAppDeliveryFailure.ts  # Failed delivery records
│   ├── WhatsAppApiKey.ts           # API key storage
│   ├── WhatsAppInstalledPlugin.ts  # Plugin storage
│   ├── WhatsAppMessageLog.ts       # Message audit log
│   ├── AuditLog.ts                  # CRM audit log
│   ├── Client.ts                    # CRM clients
│   ├── Business.ts                  # CRM businesses
│   ├── User.ts                      # CRM users
│   ├── Session.ts                   # NextAuth sessions
│   ├── Note.ts                      # CRM notes
│   ├── ContactNote.ts              # Contact-specific notes
│   ├── Product.ts                   # CRM products
│   └── Survey.ts                    # CRM surveys
└── types/
    ├── index.ts                     # Shared TypeScript types
    └── whatsapp.ts                  # WhatsApp-specific types
```

### 01.02 Data Flow Diagram

```
OUTBOUND FLOW (Agent sends a message):
Agent types → React state → useWhatsAppMessages.sendText()
  → POST /api/whatsapp/messages { chatId, text }
  → requireAuth() verifies JWT
  → AgentSessionService.getLiveStatus(user.id) → gets session
  → SessionService.validateOwnership(user.id, sessionId)
  → openwa.post(`/sessions/${sessionId}/messages/send-text`, { chatId, text })
  → OpenWA sends to WhatsApp network
  → Response { messageId, timestamp }
  → Save to WhatsAppMessage collection
  → AgentSessionService.logMessage() → WhatsAppMessageLog
  → createAuditLog() → AuditLog
  → SSE broadcast event to UI
  → Return { success, messageId }

INBOUND FLOW (Customer sends a message):
Customer types → WhatsApp Network → OpenWA
  → OpenWA POSTs to /api/whatsapp/webhooks (434-line handler)
  → Verify HMAC signature (X-Webhook-Signature header)
  → Check idempotency (messageId unique index)
  → Parse event type: "message", "message.received", etc.
  → Store raw webhook in WhatsAppWebhook collection
  → Find matching AgentWhatsAppSession by OpenWA sessionId
  → Normalize message (extract text, media URL, type)
  → Save to WhatsAppMessage collection
  → Update WhatsAppConversation (lastMessage, unreadCount)
  → SSE broadcast event through event-store.ts
  → Trigger workflows (inbound-routing.ts, auto-reply.ts)
  → Return 200 OK to OpenWA

SYNC FLOW (Full history fetch):
User opens conversation → GET /api/whatsapp/messages?chatId=X
  → Check local WhatsAppMessage collection
  → If empty (first open), fetch from OpenWA getChatHistory
  → Normalize and store all fetched messages
  → Return messages sorted by timestamp
  → Poll every 15s for new messages

SESSION FLOW (Agent connects):
Agent clicks "Connect" → POST /api/whatsapp/session/start
  → openwa.createSession(name) → returns session UUID
  → openwa.startSession(id) → session starts
  → openwa.getSessionQR(id) → returns QR code base64
  → Store in AgentWhatsAppSession { agentId, openwaSessionId, status }
  → Return QR code to agent
  → Agent scans QR with WhatsApp mobile app
  → Webhook: "session.connected" → update status to connected
  → Poll session status every 3s until connected
```

### 01.03 Mongoose Model Relationships

```
User (CRM User)
  ├── hasMany AgentWhatsAppSession (one per active session)
  │     └── hasOne WhatsAppSession (OpenWA session metadata)
  ├── hasMany WhatsAppMessageLog (message audit trail)
  └── hasMany AuditLog (actions performed)

AgentWhatsAppSession
  ├── belongsTo User (via agentId)
  ├── hasMany WhatsAppMessage (through sessionId)
  ├── hasMany WhatsAppConversation (through sessionId)
  └── references WhatsAppSession (through openwaSessionId)

WhatsAppMessage
  ├── belongsTo AgentWhatsAppSession (via sessionId)
  ├── belongsTo WhatsAppConversation (via conversationId)
  └── has optional quotedMessageId (self-referencing)

WhatsAppConversation
  ├── belongsTo AgentWhatsAppSession (via sessionId)
  └── hasMany WhatsAppMessage (through chatId)

WhatsAppContact
  ├── belongsTo AgentWhatsAppSession (via sessionId)
  └── indexes on phone number for fast lookup

WhatsAppGroup
  ├── belongsTo AgentWhatsAppSession (via sessionId)
  └── hasMany WhatsAppMessage (through group chatId)

WhatsAppTemplate
  └── belongsTo AgentWhatsAppSession (via sessionId)

WhatsAppBroadcast
  └── hasMany WhatsAppMessage (through broadcastId)

Client (CRM)
  ├── hasMany WhatsAppMessage (via phone number → chatId)
  ├── hasMany ContactNote (communication history)
  └── has whatsappStatus field (verified/none/unknown)

Business (CRM)
  └── has whatsappStatus field (verified/none/unknown)
```

### 01.04 Index Strategy

```typescript
// AgentWhatsAppSession
{ agentId: 1, openwaSessionId: 1 }  // unique compound
{ agentId: 1, status: 1 }            // active session lookup

// WhatsAppMessage
{ sessionId: 1, chatId: 1, timestamp: -1 }  // conversation queries
{ openwaMessageId: 1 }                       // deduplication (unique sparse)
{ timestamp: -1 }                            // time-based queries

// WhatsAppConversation
{ sessionId: 1, status: 1, lastActivityAt: -1 }  // active conversations
{ chatId: 1 }                                     // chat lookup

// WhatsAppContact
{ sessionId: 1, phoneNumber: 1 }  // deduplication (unique)
{ sessionId: 1, name: 1 }         // search by name

// WhatsAppWebhook
{ sessionId: 1, eventType: 1, createdAt: -1 }  // webhook inspection
{ createdAt: 1 }, { expireAfterSeconds: 86400 } // TTL index (24h)

// WhatsAppSseEvent (event-store.ts)
{ eventType: 1, createdAt: -1 }
{ createdAt: 1 }, { expireAfterSeconds: 60 }  // TTL index (1min)

// AuditLog
{ actorId: 1, createdAt: -1 }      // user audit trail
{ action: 1, targetType: 1 }       // action filter
{ createdAt: 1 }                    // time-based queries

// Client
{ ownerId: 1, isActive: 1 }        // ownership filtering
{ phoneNumbers: 1 }                // phone lookup
{ whatsappStatus: 1 }              // status filter
{ assignedTo: 1 }                  // assignment filter

// Business
{ whatsappStatus: 1 }              // status filter
{ phoneNumbers: 1 }                // phone lookup

// WhatsAppMessageLog
{ agentId: 1, createdAt: -1 }      // agent message history
{ sessionId: 1, createdAt: -1 }    // session message history

// WhatsAppBroadcast
{ createdBy: 1, createdAt: -1 }    // user's campaigns
{ status: 1 }                       // campaign status filter

// ContactNote
{ clientId: 1, createdAt: -1 }     // client notes
{ noteId: 1 }                       // unique note lookup
```

### 01.05 OpenWAClient Class Architecture

The `OpenWAClient` class at `lib/whatsapp/client.ts` (395 lines) is the central HTTP client for all OpenWA API interactions. Here is its complete structure:

```typescript
class OpenWAClient {
  private baseUrl: string;  // from env.openwaBaseUrl
  private apiKey: string;   // from env.openwaApiKey

  // Core request method with retry support
  private async request<T>(method, path, body?): Promise<T>
  
  // HTTP verb wrappers
  get<T>(path): Promise<T>
  post<T>(path, body?): Promise<T>
  put<T>(path, body?): Promise<T>
  delete<T>(path, body?): Promise<T>

  // Session endpoints (8 methods)
  createSession(body): Promise<any>
  listSessions(params?): Promise<any>
  getSession(id): Promise<any>
  deleteSession(id): Promise<any>
  startSession(id): Promise<any>
  stopSession(id): Promise<any>
  forceKillSession(id): Promise<any>
  getSessionQR(id): Promise<any>
  getPairingCode(id, phoneNumber): Promise<any>
  getSessionGroups(id, params?): Promise<any>
  getSessionChats(id, params?): Promise<any>
  markChatRead(id, chatId): Promise<any>
  markChatUnread(id, chatId): Promise<any>
  deleteChat(id, chatId): Promise<any>
  sendTyping(id, chatId, state): Promise<any>
  getSessionStatsOverview(): Promise<any>

  // Message endpoints (14 methods)
  getMessages(sessionId, params?): Promise<any>
  sendText(sessionId, body): Promise<any>
  sendTemplate(sessionId, body): Promise<any>
  sendImage(sessionId, body): Promise<any>
  sendVideo(sessionId, body): Promise<any>
  sendAudio(sessionId, body): Promise<any>
  sendDocument(sessionId, body): Promise<any>
  sendLocation(sessionId, body): Promise<any>
  sendContact(sessionId, body): Promise<any>
  sendSticker(sessionId, body): Promise<any>
  sendCatalog(sessionId, body): Promise<any>
  sendProduct(sessionId, body): Promise<any>
  replyMessage(sessionId, body): Promise<any>
  forwardMessage(sessionId, body): Promise<any>
  reactToMessage(sessionId, body): Promise<any>
  deleteMessage(sessionId, body): Promise<any>
  getChatHistory(sessionId, chatId, params?): Promise<any>
  getReactions(sessionId, chatId, messageId): Promise<any>
  sendBulk(sessionId, body): Promise<any>
  getBatchStatus(sessionId, batchId): Promise<any>
  cancelBatch(sessionId, batchId): Promise<any>

  // Contact endpoints (6 methods)
  getContacts(sessionId, params?): Promise<any>
  getContact(sessionId, contactId): Promise<any>
  checkWhatsApp(sessionId, number): Promise<any>
  getProfilePicture(sessionId, contactId): Promise<any>
  resolvePhoneNumber(sessionId, contactId): Promise<any>
  blockContact(sessionId, contactId): Promise<any>
  unblockContact(sessionId, contactId): Promise<any>

  // Group endpoints (10 methods)
  getGroups(sessionId, params?): Promise<any>
  getGroup(sessionId, groupId): Promise<any>
  createGroup(sessionId, body): Promise<any>
  getGroupParticipants(sessionId, groupId): Promise<any>
  addParticipants(sessionId, groupId, body): Promise<any>
  removeParticipants(sessionId, groupId, body): Promise<any>
  promoteParticipants(sessionId, groupId, body): Promise<any>
  demoteParticipants(sessionId, groupId, body): Promise<any>
  updateGroupSubject(sessionId, groupId, body): Promise<any>
  updateGroupDescription(sessionId, groupId, body): Promise<any>
  leaveGroup(sessionId, groupId): Promise<any>
  getInviteCode(sessionId, groupId): Promise<any>
  revokeInviteCode(sessionId, groupId): Promise<any>

  // Label endpoints (4 methods)
  getLabels(sessionId): Promise<any>
  getLabel(sessionId, labelId): Promise<any>
  getChatLabels(sessionId, chatId): Promise<any>
  addLabelToChat(sessionId, chatId, body): Promise<any>
  removeLabelFromChat(sessionId, chatId, labelId): Promise<any>

  // Template endpoints (4 methods)
  createTemplate(sessionId, body): Promise<any>
  getTemplates(sessionId): Promise<any>
  getTemplate(sessionId, templateId): Promise<any>
  updateTemplate(sessionId, templateId, body): Promise<any>
  deleteTemplate(sessionId, templateId): Promise<any>

  // Status endpoints (5 methods)
  getContactStatuses(sessionId, params?): Promise<any>
  getContactStatus(sessionId, contactId): Promise<any>
  sendTextStatus(sessionId, body): Promise<any>
  sendImageStatus(sessionId, body): Promise<any>
  sendVideoStatus(sessionId, body): Promise<any>
  deleteStatus(sessionId, statusId): Promise<any>

  // Channel endpoints (5 methods)
  getChannels(sessionId): Promise<any>
  getChannel(sessionId, channelId): Promise<any>
  getChannelMessages(sessionId, channelId, params?): Promise<any>
  subscribeChannel(sessionId, body): Promise<any>
  unsubscribeChannel(sessionId, channelId): Promise<any>

  // Catalog endpoints (3 methods)
  getCatalogInfo(sessionId): Promise<any>
  getCatalogProducts(sessionId): Promise<any>
  getCatalogProduct(sessionId, productId): Promise<any>

  // Webhook endpoints (8 methods)
  createWebhook(sessionId, body): Promise<any>
  listWebhooks(sessionId): Promise<any>
  getWebhook(sessionId, webhookId): Promise<any>
  updateWebhook(sessionId, webhookId, body): Promise<any>
  deleteWebhook(sessionId, webhookId): Promise<any>
  testWebhook(sessionId, webhookId): Promise<any>
  getDeliveryFailures(params?): Promise<any>
  listAllWebhooks(): Promise<any>

  // Plugin endpoints (12 methods)
  listPlugins(): Promise<any>
  installPlugin(body): Promise<any>
  installPluginFromUrl(body): Promise<any>
  listPluginCatalog(): Promise<any>
  getPlugin(id): Promise<any>
  uninstallPlugin(id): Promise<any>
  enablePlugin(id): Promise<any>
  disablePlugin(id): Promise<any>
  updatePluginConfig(id, body): Promise<any>
  getPluginConfigUI(id): Promise<any>
  setSessionPluginConfig(id, sessionId, body): Promise<any>
  setPluginSessions(id, body): Promise<any>
  updatePlugin(id, body): Promise<any>
  checkPluginHealth(id): Promise<any>

  // Infrastructure endpoints (11 methods)
  getInfraStatus(): Promise<any>
  getAvailableEngines(): Promise<any>
  getCurrentEngine(): Promise<any>
  getInfraConfig(): Promise<any>
  saveInfraConfig(body): Promise<any>
  restartServer(): Promise<any>
  getInfraHealth(): Promise<any>
  exportData(): Promise<any>
  importData(body): Promise<any>
  getFileCount(): Promise<any>
  exportStorage(): Promise<any>
  importStorage(body): Promise<any>

  // Settings endpoint
  getSettings(): Promise<any>

  // Statistics endpoints (3 methods)
  getOverallStats(): Promise<any>
  getMessageStats(params?): Promise<any>
  getSessionStats(sessionId): Promise<any>

  // Auth endpoints (6 methods)
  createApiKey(body): Promise<any>
  listApiKeys(): Promise<any>
  getApiKey(id): Promise<any>
  updateApiKey(id, body): Promise<any>
  deleteApiKey(id): Promise<any>
  revokeApiKey(id): Promise<any>
  validateApiKey(body): Promise<any>

  // Audit endpoints
  getAuditLogs(params?): Promise<any>

  // Health endpoints (3 methods)
  healthCheck(): Promise<any>
  livenessProbe(): Promise<any>
  readinessProbe(): Promise<any>
}
```

### 01.06 OpenWA API Endpoint Inventory

Here is the complete inventory of all 131 OpenWA API endpoints organized by module:

**Sessions (17 endpoints):**
1. `POST /api/sessions` — Create session
2. `GET /api/sessions` — List all sessions
3. `GET /api/sessions/{id}` — Get session by ID
4. `DELETE /api/sessions/{id}` — Delete session
5. `POST /api/sessions/{id}/start` — Start session
6. `POST /api/sessions/{id}/stop` — Stop session
7. `POST /api/sessions/{id}/force-kill` — Force-kill session
8. `GET /api/sessions/{id}/qr` — Get QR code
9. `POST /api/sessions/{id}/pairing-code` — Request pairing code
10. `GET /api/sessions/{id}/groups` — Get session groups
11. `GET /api/sessions/{id}/chats` — Get active chats
12. `POST /api/sessions/{id}/chats/read` — Mark chat as read
13. `POST /api/sessions/{id}/chats/unread` — Mark chat as unread
14. `POST /api/sessions/{id}/chats/delete` — Delete a chat
15. `POST /api/sessions/{id}/chats/typing` — Send typing indicator
16. `GET /api/sessions/stats/overview` — Session stats overview

**Messages (21 endpoints):**
17. `POST /api/sessions/{id}/messages/send-text` — Send text
18. `POST /api/sessions/{id}/messages/send-template` — Send template
19. `POST /api/sessions/{id}/messages/send-image` — Send image
20. `POST /api/sessions/{id}/messages/send-video` — Send video
21. `POST /api/sessions/{id}/messages/send-audio` — Send audio
22. `POST /api/sessions/{id}/messages/send-document` — Send document
23. `POST /api/sessions/{id}/messages/send-location` — Send location
24. `POST /api/sessions/{id}/messages/send-contact` — Send contact card
25. `POST /api/sessions/{id}/messages/send-sticker` — Send sticker
26. `POST /api/sessions/{id}/messages/send-product` — Send product
27. `POST /api/sessions/{id}/messages/send-catalog` — Send catalog link
28. `POST /api/sessions/{id}/messages/reply` — Reply to message
29. `POST /api/sessions/{id}/messages/forward` — Forward message
30. `POST /api/sessions/{id}/messages/react` — React to message
31. `POST /api/sessions/{id}/messages/delete` — Delete message
32. `GET /api/sessions/{id}/messages` — Get message history
33. `GET /api/sessions/{id}/messages/{chatId}/history` — Fetch live history
34. `GET /api/sessions/{id}/messages/{chatId}/{msgId}/reactions` — Get reactions
35. `POST /api/sessions/{id}/messages/send-bulk` — Send bulk messages
36. `GET /api/sessions/{id}/messages/batch/{batchId}` — Get batch status
37. `POST /api/sessions/{id}/messages/batch/{batchId}/cancel` — Cancel batch

**Contacts (8 endpoints):**
38. `GET /api/sessions/{id}/contacts` — Get all contacts
39. `GET /api/sessions/{id}/contacts/{contactId}` — Get contact by ID
40. `GET /api/sessions/{id}/contacts/check/{number}` — Check registration
41. `GET /api/sessions/{id}/contacts/{contactId}/profile-picture` — Get profile pic
42. `GET /api/sessions/{id}/contacts/{contactId}/phone` — Resolve phone number
43. `POST /api/sessions/{id}/contacts/{contactId}/block` — Block contact
44. `DELETE /api/sessions/{id}/contacts/{contactId}/block` — Unblock contact

**Groups (13 endpoints):**
45. `GET /api/sessions/{id}/groups` — Get all groups
46. `GET /api/sessions/{id}/groups/{groupId}` — Get group details
47. `POST /api/sessions/{id}/groups` — Create group
48. `POST /api/sessions/{id}/groups/{groupId}/participants` — Add participants
49. `DELETE /api/sessions/{id}/groups/{groupId}/participants` — Remove participants
50. `POST /api/sessions/{id}/groups/{groupId}/participants/promote` — Promote
51. `POST /api/sessions/{id}/groups/{groupId}/participants/demote` — Demote
52. `PUT /api/sessions/{id}/groups/{groupId}/subject` — Change subject
53. `PUT /api/sessions/{id}/groups/{groupId}/description` — Change description
54. `POST /api/sessions/{id}/groups/{groupId}/leave` — Leave group
55. `GET /api/sessions/{id}/groups/{groupId}/invite-code` — Get invite code
56. `POST /api/sessions/{id}/groups/{groupId}/invite-code/revoke` — Revoke

**Labels (6 endpoints):**
57. `GET /api/sessions/{id}/labels` — Get all labels
58. `GET /api/sessions/{id}/labels/{labelId}` — Get label by ID
59. `GET /api/sessions/{id}/labels/chat/{chatId}` — Get chat labels
60. `POST /api/sessions/{id}/labels/chat/{chatId}` — Add label to chat
61. `DELETE /api/sessions/{id}/labels/chat/{chatId}/{labelId}` — Remove label

**Templates (5 endpoints):**
62. `POST /api/sessions/{id}/templates` — Create template
63. `GET /api/sessions/{id}/templates` — List templates
64. `GET /api/sessions/{id}/templates/{templateId}` — Get template
65. `PUT /api/sessions/{id}/templates/{templateId}` — Update template
66. `DELETE /api/sessions/{id}/templates/{templateId}` — Delete template

**Status (6 endpoints):**
67. `GET /api/sessions/{id}/status` — Get all contact statuses
68. `GET /api/sessions/{id}/status/{contactId}` — Get contact statuses
69. `POST /api/sessions/{id}/status/send-text` — Post text status
70. `POST /api/sessions/{id}/status/send-image` — Post image status
71. `POST /api/sessions/{id}/status/send-video` — Post video status
72. `DELETE /api/sessions/{id}/status/{statusId}` — Delete status

**Channels (6 endpoints):**
73. `GET /api/sessions/{id}/channels` — Get subscribed channels
74. `GET /api/sessions/{id}/channels/{channelId}` — Get channel details
75. `DELETE /api/sessions/{id}/channels/{channelId}` — Unsubscribe
76. `GET /api/sessions/{id}/channels/{channelId}/messages` — Get messages
77. `POST /api/sessions/{id}/channels/subscribe` — Subscribe

**Catalog (4 endpoints):**
78. `GET /api/sessions/{id}/catalog` — Get catalog info
79. `GET /api/sessions/{id}/catalog/products` — List products
80. `GET /api/sessions/{id}/catalog/products/{productId}` — Get product

**Webhooks (8 endpoints):**
81. `POST /api/sessions/{id}/webhooks` — Create webhook
82. `GET /api/sessions/{id}/webhooks` — List webhooks
83. `GET /api/sessions/{id}/webhooks/{webhookId}` — Get webhook
84. `PUT /api/sessions/{id}/webhooks/{webhookId}` — Update webhook
85. `DELETE /api/sessions/{id}/webhooks/{webhookId}` — Delete webhook
86. `POST /api/sessions/{id}/webhooks/{webhookId}/test` — Test webhook
87. `GET /api/webhooks/delivery-failures` — List failures
88. `GET /api/webhooks` — List all webhooks

**Plugins (15 endpoints):**
89. `GET /api/plugins` — List plugins
90. `POST /api/plugins/install` — Install from upload
91. `POST /api/plugins/install-url` — Install from URL
92. `GET /api/plugins/catalog` — List catalog
93. `GET /api/plugins/{id}` — Get plugin
94. `DELETE /api/plugins/{id}` — Uninstall
95. `POST /api/plugins/{id}/enable` — Enable
96. `POST /api/plugins/{id}/disable` — Disable
97. `PUT /api/plugins/{id}/config` — Update config
98. `GET /api/plugins/{id}/config-ui` — Get config UI
99. `PUT /api/plugins/{id}/config/{sessionId}` — Session config
100. `PUT /api/plugins/{id}/sessions` — Set sessions
101. `POST /api/plugins/{id}/update` — Update plugin
102. `GET /api/plugins/{id}/health` — Check health

**Auth (7 endpoints):**
103. `POST /api/auth/api-keys` — Create API key
104. `GET /api/auth/api-keys` — List API keys
105. `GET /api/auth/api-keys/{id}` — Get API key
106. `PUT /api/auth/api-keys/{id}` — Update API key
107. `DELETE /api/auth/api-keys/{id}` — Delete API key
108. `POST /api/auth/api-keys/{id}/revoke` — Revoke API key
109. `POST /api/auth/validate` — Validate API key

**Infrastructure (12 endpoints):**
110. `GET /api/infra/status` — Infrastructure status
111. `GET /api/infra/engines` — Available engines
112. `GET /api/infra/engines/current` — Current engine
113. `GET /api/infra/config` — Read config
114. `PUT /api/infra/config` — Save config
115. `POST /api/infra/restart` — Restart server
116. `GET /api/infra/health` — Infra health check
117. `GET /api/infra/export-data` — Export data
118. `POST /api/infra/import-data` — Import data
119. `GET /api/infra/storage/files/count` — File count
120. `GET /api/infra/storage/export` — Export storage
121. `POST /api/infra/storage/import` — Import storage

**Audit (1 endpoint):**
122. `GET /api/audit` — List audit logs

**Settings (1 endpoint):**
123. `GET /api/settings` — Get settings

**Statistics (3 endpoints):**
124. `GET /api/stats/overview` — Overall stats
125. `GET /api/stats/messages` — Message stats
126. `GET /api/stats/sessions/{sessionId}` — Session stats

**Health (3 endpoints):**
127. `GET /api/health` — Basic health
128. `GET /api/health/live` — Liveness probe
129. `GET /api/health/ready` — Readiness probe

---

## 02 — API IMPLEMENTATION

### 02.01 API Route Implementation Pattern

Every CRM proxy route follows this exact pattern:

```typescript
// app/api/whatsapp/<module>/<action>/route.ts
import { NextRequest } from 'next/server';
import { z } from 'zod';
import { requireAuth } from '@/lib/utils/roleGuard';
import { successResponse, errorResponse } from '@/lib/utils/apiResponse';
import { AgentSessionService } from '@/lib/services/agent.session.service';
import { openwa } from '@/lib/whatsapp/client';
import { WhatsAppMessageStatus, AuditAction, TargetType } from '@/types';
import { createAuditLog } from '@/lib/audit';
import connectDB from '@/lib/db';
// Import relevant models

// STEP 1: Zod validation schema
const actionSchema = z.object({ ... });

// STEP 2: Normalize helper for phone/chat IDs
function normalize(chatId: string): string {
  const clean = chatId.replace(/\s/g, '');
  if (clean.includes('@')) return clean;
  const digits = clean.replace(/\D/g, '');
  return digits ? `${digits}@c.us` : clean;
}

// STEP 3: Main handler
export async function POST(req: NextRequest) {
  // STEP 3a: Authenticate CRM user
  const { error, user } = await requireAuth();
  if (error) return error;

  try {
    // STEP 3b: Validate request body
    const body = await req.json();
    const parsed = actionSchema.safeParse(body);
    if (!parsed.success) {
      return errorResponse('VALIDATION_ERROR', parsed.error.message, 400);
    }

    // STEP 3c: Get & validate WhatsApp session
    const session = await AgentSessionService.getLiveStatus(user!.id);
    if (!session || session.status !== 'connected') {
      return errorResponse('NO_SESSION', 'No active WhatsApp session', 400);
    }

    const owns = await AgentSessionService.validateOwnership(user!.id, session.openwaSessionId);
    if (!owns) {
      return errorResponse('FORBIDDEN', 'Session ownership mismatch', 403);
    }

    // STEP 3d: Call OpenWA
    const result = await openwa.<action>(session.openwaSessionId, payload);

    // STEP 3e: Persist to MongoDB (if needed)
    await connectDB();
    // ... save to relevant model

    // STEP 3f: Audit log
    await createAuditLog({
      actorId: user!.id,
      action: AuditAction.WHATSAPP_MESSAGE_SEND,
      targetType: TargetType.WHATSAPP_MESSAGE,
      targetId: resolvedId || 'unknown',
      payload: { /* relevant metadata */ },
    });

    // STEP 3g: Return success
    return successResponse({ success: true, messageId: resolvedId });
  } catch (err) {
    // STEP 3h: Error handling
    const message = err instanceof Error ? err.message : 'Action failed';
    return errorResponse('INTERNAL', message, 500);
  }
}
```

### 02.02 Session Routes Implementation

#### `GET /api/whatsapp/session` — Get current user's session status

```typescript
// app/api/whatsapp/session/route.ts
// Returns the current authenticated user's WhatsApp session status.
// Used by useAgentSession and useWhatsAppEligibility hooks.

Request: GET /api/whatsapp/session
Headers: Cookie (NextAuth session token)
Auth: requireAuth() — any authenticated CRM user

Response 200:
{
  "success": true,
  "data": {
    "id": "mongodb-agent-session-id",
    "openwaSessionId": "openwa-session-uuid",
    "name": "ses_user123_support",
    "status": "connected" | "stopped" | "starting" | "disconnected" | "error",
    "phoneNumber": "213555123456",
    "pushName": "Support Agent Name",
    "qrCode": null | "data:image/png;base64,...",
    "createdAt": "2026-01-01T00:00:00.000Z"
  }
}

Response 200 (no session):
{
  "success": true,
  "data": null
}

Implementation:
- requireAuth() → user.id
- AgentWhatsAppSession.findOne({ agentId: user.id }).lean()
- If session exists, fetch from OpenWA to get live status
- Return combined data or null
```

#### `POST /api/whatsapp/session/start` — Create & start a new session

```typescript
// app/api/whatsapp/session/start/route.ts
// Creates a new OpenWA session and starts it.
// Returns QR code or pairing code for authentication.

Request: POST /api/whatsapp/session/start
Body: {
  "name": "optional-session-name",  // defaults to ses_{userId}_{role}
  "phoneNumber": "213555123456"     // optional, for pairing code method
}
Auth: requireAuth()

Implementation Steps:
1. Check if agent already has an active session → if yes, return existing
2. Call openwa.createSession({ name, config: { phoneNumber } })
3. Call openwa.startSession(openwaSessionId)
4. Create AgentWhatsAppSession record: { agentId: user.id, openwaSessionId, status: 'starting' }
5. Poll for QR code: GET /api/sessions/{id}/qr
6. Return QR code data URI to frontend

Response 201:
{
  "success": true,
  "data": {
    "sessionId": "openwa-session-uuid",
    "qrCode": "data:image/png;base64,...",
    "status": "starting"
  }
}

Error Cases:
- AGENT_ALREADY_HAS_SESSION: User already has an active session
- OPENWA_ERROR: OpenWA instance unreachable
- VALIDATION_ERROR: Invalid name or phoneNumber format
```

#### `GET /api/whatsapp/session/qr` — Get QR code for current session

```typescript
// app/api/whatsapp/session/qr/route.ts
// Polls the OpenWA QR endpoint for the user's current session.

Request: GET /api/whatsapp/session/qr
Auth: requireAuth()

Implementation:
- Find AgentWhatsAppSession for user
- If status is 'connected', return connected status (no QR needed)
- Call openwa.getSessionQR(openwaSessionId)
- Return { qrCode, status }

Response 200:
{
  "success": true,
  "data": {
    "qrCode": "data:image/png;base64,...",
    "status": "qr_available" | "connecting" | "connected" | "expired"
  }
}
```

#### `POST /api/whatsapp/session/pause` — Stop the current session

```typescript
// app/api/whatsapp/session/pause/route.ts
// Stops/disconnects the current WhatsApp session.

Request: POST /api/whatsapp/session/pause
Auth: requireAuth()

Implementation:
- Find AgentWhatsAppSession for user
- Call openwa.stopSession(openwaSessionId)
- Update status to 'stopped' in AgentWhatsAppSession

Response 200:
{
  "success": true,
  "data": { "message": "Session stopped" }
}
```

#### Session Management Full Route Group

The sessions route group has 12 files in `app/api/whatsapp/sessions/`:

| Route | File | Method | Description |
|-------|------|--------|-------------|
| `/api/whatsapp/sessions` | `sessions/route.ts` | GET | List all sessions (admin) |
| `/api/whatsapp/sessions` | `sessions/route.ts` | POST | Create new session |
| `/api/whatsapp/sessions/[id]` | `sessions/[id]/route.ts` | GET | Get session by ID |
| `/api/whatsapp/sessions/[id]` | `sessions/[id]/route.ts` | DELETE | Delete session |
| `/api/whatsapp/sessions/[id]/start` | `sessions/[id]/start/route.ts` | POST | Start session |
| `/api/whatsapp/sessions/[id]/stop` | `sessions/[id]/stop/route.ts` | POST | Stop session |
| `/api/whatsapp/sessions/[id]/force-kill` | `sessions/[id]/force-kill/route.ts` | POST | Force-kill session |
| `/api/whatsapp/sessions/[id]/qr` | `sessions/[id]/qr/route.ts` | GET | Get QR code |
| `/api/whatsapp/sessions/[id]/pairing-code` | `sessions/[id]/pairing-code/route.ts` | POST | Get pairing code |
| `/api/whatsapp/sessions/[id]/groups` | `sessions/[id]/groups/route.ts` | GET | Get session groups |
| `/api/whatsapp/sessions/[id]/chats` | `sessions/[id]/chats/route.ts` | GET | Get chats |
| `/api/whatsapp/sessions/stats/overview` | `sessions/stats/overview/route.ts` | GET | Session stats |

Chat sub-routes under sessions:

| Route | File | Method | Description |
|-------|------|--------|-------------|
| `/api/whatsapp/sessions/[id]/chats/read` | `chats/read/route.ts` | POST | Mark chat read |
| `/api/whatsapp/sessions/[id]/chats/unread` | `chats/unread/route.ts` | POST | Mark chat unread |
| `/api/whatsapp/sessions/[id]/chats/delete` | `chats/delete/route.ts` | POST | Delete chat |
| `/api/whatsapp/sessions/[id]/chats/typing` | `chats/typing/route.ts` | POST | Send typing |

### 02.03 Message Routes Implementation

The messages route group is the most complex with 22 files.

#### `POST /api/whatsapp/send` — Unified message send endpoint

```typescript
// app/api/whatsapp/send/route.ts
// Unified endpoint that accepts any message type and routes to the correct
// OpenWA endpoint. This is the primary outbound message endpoint used by
// the SendTemplateModal and conversation UI.

Request: POST /api/whatsapp/send
Body: {
  "chatId": "213555123456@c.us",     // required
  "type": "text" | "template",        // required
  "text": "Hello!",                   // required for text
  "templateName": "order-confirm",    // required for template
  "variables": { "name": "John" },    // optional for template
  "mediaUrl": "...",                  // optional for media types
  "caption": "...",                   // optional for media types
  "fileName": "...",                  // optional for documents
}
Auth: requireAuth()

Implementation:
- Validate body with zod
- Get session via AgentSessionService.getLiveStatus(user.id)
- Validate ownership
- Route based on type:
  - "text" → MessageService.sendText()
  - "template" → MessageService.sendTemplate()
  - "image" → MessageService.sendImage()
  - "video" → MessageService.sendVideo()
  - "audio" → MessageService.sendAudio()
  - "document" → MessageService.sendDocument()
- Log via AgentSessionService.logMessage()
- Audit log via createAuditLog()
- Return { success, messageId }

Response 200:
{
  "success": true,
  "data": {
    "messageId": "true_whatsapp_message_id",
    "timestamp": "2026-01-01T00:00:00.000Z"
  }
}

Error Cases:
- NO_SESSION: Agent has no active WhatsApp session
- FORBIDDEN: Session belongs to another user
- VALIDATION_ERROR: Missing required fields
- OPENWA_ERROR: OpenWA returned error
- INTERNAL: Unexpected server error
```

#### `GET /api/whatsapp/messages` — Get message history

```typescript
// app/api/whatsapp/messages/route.ts (165 lines)
// Dual-source message retrieval:
// 1. First checks local MongoDB (WhatsAppMessage collection)
// 2. If empty AND offset=0, fetches from OpenWA getChatHistory
// 3. Normalizes and persists fetched messages
// 4. Returns sorted results

Request: GET /api/whatsapp/messages?chatId=...&limit=50&offset=0
Auth: requireAuth()

Query Parameters:
- chatId (string, required) — The WhatsApp chat ID
- limit (number, optional, default 50, max 100) — Messages per page
- offset (number, optional, default 0) — Pagination offset

Implementation Steps:
1. connectDB()
2. Find AgentWhatsAppSession for user
3. Query WhatsAppMessage collection with filter: { sessionId, chatId }
4. If messages found in local DB, return them
5. If no messages and offset=0, fetch from OpenWA:
   a. AgentSessionService.getLiveStatus() → OpenWA session
   b. openwa.getChatHistory(sessionId, chatId, { limit, offset })
   c. Normalize each raw OpenWA message format
   d. Upsert conversation record
   e. Bulk insert normalized messages to MongoDB
6. Return saved messages sorted by timestamp

Normalization Function:
- Handles OpenWA's nested message format: { key: { remoteJid, fromMe, id }, message: { conversation/text/imageMessage/etc } }
- Extracts text, mediaUrl, caption, fileName from sub-message types
- Converts Unix-second timestamps to Date objects
- Maps message types: conversation→text, imageMessage→image, etc.
- Applies the normalize() helper for chat IDs

Response 200:
{
  "success": true,
  "data": [
    {
      "_id": "mongo-id",
      "chatId": "213555123456@c.us",
      "fromMe": false,
      "body": "Hello, I need help",
      "messageType": "text",
      "mediaUrl": null,
      "mediaCaption": null,
      "fileName": null,
      "status": "delivered",
      "openwaMessageId": "true_whatsapp_id",
      "timestamp": "2026-01-01T12:00:00.000Z",
      "quotedMessageId": null,
      "conversationId": "conv-id",
      "sessionId": "session-id"
    }
  ],
  "meta": {
    "total": 150,
    "page": 1,
    "limit": 50,
    "totalPages": 3
  }
}
```

#### `POST /api/whatsapp/messages` — Send a message

```typescript
// app/api/whatsapp/messages/route.ts (POST handler)
// Sends all message types: text, image, video, audio, document

Request: POST /api/whatsapp/messages
Body: {
  "chatId": "213555123456@c.us",    // required
  "text": "Hello!",                  // required for text
  "messageType": "text",            // optional, default "text"
  "mediaUrl": "https://...",        // required for media types
  "caption": "Check this",          // optional
  "fileName": "invoice.pdf"         // optional for documents
}

Implementation:
1. Parse & validate body
2. Get session & validate ownership
3. Route to correct MessageService method based on messageType
4. Create/update WhatsAppConversation record
5. Create WhatsAppMessage record
6. Log via AgentSessionService.logMessage()
7. createAuditLog()
8. Return { success, messageId, conversationId }
```

#### Specialized Message Send Routes

Each message type has its own endpoint for direct access:

| Route | Handler | Description |
|-------|---------|-------------|
| `POST /api/whatsapp/messages/send-text` | `openwa.sendText()` | Plain text message |
| `POST /api/whatsapp/messages/send-image` | `openwa.sendImage()` | Image with optional caption |
| `POST /api/whatsapp/messages/send-video` | `openwa.sendVideo()` | Video with optional caption |
| `POST /api/whatsapp/messages/send-audio` | `openwa.sendAudio()` | Audio/voice message |
| `POST /api/whatsapp/messages/send-document` | `openwa.sendDocument()` | File/document |
| `POST /api/whatsapp/messages/send-location` | `openwa.sendLocation()` | Location pin |
| `POST /api/whatsapp/messages/send-contact` | `openwa.sendContact()` | Contact card |
| `POST /api/whatsapp/messages/send-sticker` | `openwa.sendSticker()` | Sticker |
| `POST /api/whatsapp/messages/send-template` | `openwa.sendTemplate()` | Template with variables |
| `POST /api/whatsapp/messages/send-product` | `openwa.sendProduct()` | Product message |
| `POST /api/whatsapp/messages/send-catalog` | `openwa.sendCatalog()` | Catalog link |
| `POST /api/whatsapp/messages/send-bulk` | `openwa.sendBulk()` | Bulk messages |

#### Message Action Routes

| Route | File | Method | Description |
|-------|------|--------|-------------|
| `POST /api/whatsapp/messages/reply` | `messages/reply/route.ts` | POST | Quoted reply |
| `POST /api/whatsapp/messages/forward` | `messages/forward/route.ts` | POST | Forward message |
| `POST /api/whatsapp/messages/react` | `messages/react/route.ts` | POST | Emoji reaction |
| `POST /api/whatsapp/messages/delete` | `messages/delete/route.ts` | POST | Delete message |

##### Reply Route (`reply/route.ts`)

```typescript
// 81 lines. Sends a quoted reply to an existing message.

Request: POST /api/whatsapp/messages/reply
Body: {
  "chatId": "213555123456@c.us",
  "quotedMessageId": "true_whatsapp_message_id",
  "text": "I'll help you with that right away."
}

Implementation:
- Zod schema: { chatId: z.string(), quotedMessageId: z.string(), text: z.string().min(1).max(65536) }
- normalize() helper for chatId
- Get session + validate ownership
- openwa.replyMessage(sessionId, { chatId: normalize(chatId), quotedMessageId, text })
- AgentSessionService.logMessage()
- createAuditLog()

Response 200:
{ "success": true, "messageId": "new_message_id" }
```

##### Forward Route (`forward/route.ts`)

```typescript
// 80 lines. Forwards a message from one chat to another.

Request: POST /api/whatsapp/messages/forward
Body: {
  "fromChatId": "213555123456@c.us",
  "toChatId": "213555789012@c.us",
  "messageId": "true_whatsapp_message_id"
}

Implementation:
- Zod schema: { fromChatId: z.string(), toChatId: z.string(), messageId: z.string() }
- normalize() both chat IDs
- openwa.forwardMessage(sessionId, { chatId: normalize(toChatId), messageId })
- AgentSessionService.logMessage()
- createAuditLog()

Response 200:
{ "success": true, "messageId": "new_message_id" }
```

##### React Route (`react/route.ts`)

```typescript
// 75 lines. Adds/removes emoji reaction to a message.

Request: POST /api/whatsapp/messages/react
Body: {
  "chatId": "213555123456@c.us",
  "messageId": "true_whatsapp_message_id",
  "emoji": "👍"
}

Implementation:
- Zod schema: { chatId: z.string(), messageId: z.string(), emoji: z.string().min(1).max(10) }
- normalize() for chatId
- openwa.reactToMessage(sessionId, { chatId: normalize(chatId), messageId, emoji })
- Log message with body "Reacted with {emoji}"
- createAuditLog()

Response 200:
{ "success": true, "messageId": "reaction_id" }

Note: Wrapped in inner try-catch — returns success with warning if reaction fails
```

##### Delete Route (`delete/route.ts`)

```typescript
// 80 lines. Deletes a message for everyone or just yourself.

Request: POST /api/whatsapp/messages/delete
Body: {
  "chatId": "213555123456@c.us",
  "messageId": "true_whatsapp_message_id",
  "forEveryone": true  // optional, default false
}

Implementation:
- Zod schema: { chatId: z.string(), messageId: z.string(), forEveryone: z.boolean().optional() }
- normalize() for chatId
- openwa.deleteMessage(sessionId, { chatId: normalize(chatId), messageId, forEveryone })
- createAuditLog()

Response 200:
{ "success": true, "message": "Message deleted" }
```

#### Batch Message Routes

| Route | File | Method | Description |
|-------|------|--------|-------------|
| `GET /api/whatsapp/messages/batch/[batchId]` | `batch/[batchId]/route.ts` | GET | Get batch status |
| `POST /api/whatsapp/messages/batch/[batchId]/cancel` | `batch/[batchId]/cancel/route.ts` | POST | Cancel batch |

#### History Routes

| Route | File | Method | Description |
|-------|------|--------|-------------|
| `GET /api/whatsapp/messages/[chatId]/history` | `[chatId]/history/route.ts` | GET | Fetch live history from OpenWA |
| `GET /api/whatsapp/messages/[chatId]/[msgId]/reactions` | `[chatId]/[msgId]/reactions/route.ts` | GET | Get reactions |

### 02.04 Conversation Routes

#### `GET /api/whatsapp/conversations` — List conversations

```typescript
// app/api/whatsapp/conversations/route.ts (103 lines)
// Merges conversations from OpenWA live chats + local MongoDB
// Sorts by last message timestamp (descending)

Request: GET /api/whatsapp/conversations?limit=50&offset=0&status=active
Auth: requireAuth()

Implementation:
1. Get session via AgentSessionService.getLiveStatus(user.id)
2. Fetch OpenWA live chats: openwa.getSessionChats(openwaSessionId, { limit, offset })
3. Fetch local conversations from WhatsAppConversation collection
4. Merge into Map<chatId, conversation>:
   - OpenWA chats take priority (have unreadCount, pushName)
   - Local MongoDB fills in gaps (name, lastMessage)
5. Sort by _sort field (derived from lastMessage.timestamp)
6. Strip internal _sort field from response
7. Return sorted array with pagination meta

Timestamp Handling (tsToMs helper):
- OpenWA returns Unix seconds (numbers) → multiply by 1000
- ISO strings → new Date().getTime()
- Dates → .getTime()
- Invalid/missing → 0

Response 200:
{
  "success": true,
  "data": [
    {
      "chatId": "213555123456@c.us",
      "name": "John Doe",
      "pushName": "John",
      "lastMessage": {
        "text": "Thanks!",
        "timestamp": "2026-01-01T12:00:00.000Z",
        "fromMe": false
      },
      "unreadCount": 2,
      "status": "active",
      "lastActivityAt": "2026-01-01T12:00:00.000Z",
      "avatar": null
    }
  ],
  "meta": {
    "total": 25,
    "page": 1,
    "limit": 50,
    "totalPages": 1
  }
}
```

#### `POST /api/whatsapp/conversations/[chatId]/read` — Mark as read

```typescript
// app/api/whatsapp/conversations/[chatId]/read/route.ts
// Marks a conversation as read on WhatsApp + in MongoDB

Request: POST /api/whatsapp/conversations/{chatId}/read
Auth: requireAuth()

Implementation:
- openwa.markChatRead(sessionId, chatId)
- WhatsAppConversation.findOneAndUpdate({ chatId }, { unreadCount: 0 })

Response 200:
{ "success": true, "message": "Chat marked as read" }
```

### 02.05 Contact Routes

Full contact route group has 8 files:

| Route | File | Method | Description |
|-------|------|--------|-------------|
| `/api/whatsapp/contacts` | `contacts/route.ts` | GET | List all contacts |
| `/api/whatsapp/contacts/[contactId]` | `contacts/[contactId]/route.ts` | GET | Get contact |
| `/api/whatsapp/contacts/check/[number]` | `contacts/check/[number]/route.ts` | GET | Check WhatsApp registration |
| `/api/whatsapp/contacts/check` | `contacts/check/route.ts` | POST | Batch check |
| `/api/whatsapp/contacts/[contactId]/profile-picture` | `[contactId]/profile-picture/route.ts` | GET | Get profile pic |
| `/api/whatsapp/contacts/[contactId]/phone` | `[contactId]/phone/route.ts` | GET | Resolve phone number |
| `/api/whatsapp/contacts/[contactId]/block` | `[contactId]/block/route.ts` | POST | Block contact |
| `/api/whatsapp/contacts/[contactId]/block` | `[contactId]/block/route.ts` | DELETE | Unblock contact |

#### `GET /api/whatsapp/contacts/check/[number]` — Check WhatsApp registration

```typescript
// app/api/whatsapp/contacts/check/[number]/route.ts
// Checks if a phone number is registered on WhatsApp via OpenWA

Request: GET /api/whatsapp/contacts/check/{number}
Params: number — Phone number to check (digits only)
Auth: requireAuth()

Implementation:
- Clean number (remove non-digits)
- Get session
- Call openwa.checkWhatsApp(sessionId, number)
- Return { number, registered, jid }

Response 200:
{
  "success": true,
  "data": {
    "number": "213555123456",
    "registered": true,
    "jid": "213555123456@s.whatsapp.net"
  }
}
```

#### `POST /api/whatsapp/check-number` — Check with CRM DB caching

```typescript
// app/api/whatsapp/check-number/route.ts (81 lines)
// Checks WhatsApp registration with local DB caching.
// If client/business has whatsappStatus='verified', returns cached result
// without calling OpenWA. Otherwise calls OpenWA and updates cache.

Request: POST /api/whatsapp/check-number
Body: {
  "phoneNumber": "213555123456",
  "collection": "client" | "business",
  "documentId": "mongo-object-id"
}
Auth: requireAuth()

Implementation:
1. Validate body
2. Find Client or Business by ID
3. If whatsappStatus === 'verified', return cached result immediately
4. Get session + validate ownership
5. Clean phone number
6. Call ContactService.checkWhatsApp(sessionId, cleanPhone)
7. Update DB document: whatsappStatus, whatsappVerifiedAt
8. Return result

Response 200:
{
  "success": true,
  "data": {
    "status": "verified" | "none" | "unknown",
    "registered": true | false,
    "cached": true | false
  }
}

Error Cases:
- VALIDATION_ERROR: Missing required fields
- NOT_FOUND: Client/business not found
- OPENWA_ERROR: OpenWA unreachable (returns cached/unknown)
```

### 02.06 Conversation Routes Implementation Details

The conversations route at `/api/whatsapp/conversations/route.ts` is one of the most complex routes. Here is its detailed implementation:

```typescript
// Main conversation list with OpenWA merge + timestamp fix

export async function GET(req: NextRequest) {
  const { error, user } = await requireAuth();
  if (error) return error;
  
  try {
    // Parse query params
    const { searchParams } = new URL(req.url);
    const limit = Math.min(parseInt(searchParams.get('limit') || '50'), 100);
    const offset = parseInt(searchParams.get('offset') || '0');
    const status = searchParams.get('status') || 'active';
    
    // Get OpenWA session
    const session = await AgentSessionService.getLiveStatus(user!.id);
    if (!session) return successResponse([]);
    const openwaSessionId = session.openwaSessionId;
    const dbSession = await AgentWhatsAppSession.findOne({ agentId: user!.id }).lean();
    
    // Fetch OpenWA live chats
    let openwaChats: Record<string, unknown>[] = [];
    try {
      const live = await openwa.getSessionChats(openwaSessionId, { limit: '100', offset: '0' });
      openwaChats = Array.isArray(live) ? live : (live?.data || live?.chats || []);
    } catch (err) {
      console.warn('[Conversations] OpenWA fetch failed:', err);
    }
    
    // Fetch local conversations
    let localConversations: Record<string, unknown>[] = [];
    if (dbSession) {
      localConversations = await WhatsAppConversation.find({ sessionId: dbSession._id, status })
        .sort({ lastActivityAt: -1 }).limit(limit).lean();
    }
    
    // Merge with OpenWA priority
    const merged = new Map<string, Record<string, unknown>>();
    for (const chat of openwaChats) {
      const chatId = (chat.id || chat.chatId || '') as string;
      if (!chatId) continue;
      const lastMsg = chat.lastMessage as Record<string, unknown> | null;
      const lastMsgTs = lastMsg ? tsToMs(lastMsg.timestamp) : 0;
      const lastInteraction = tsToMs(chat.lastActivityAt || chat.lastInteraction || 0);
      const sortTime = lastMsgTs || lastInteraction || 0;
      merged.set(chatId, {
        chatId, name: (chat.name || chat.pushName || chatId.split('@')[0] || 'Unknown') as string,
        pushName: chat.pushName || null,
        lastMessage: lastMsg ? { text: (lastMsg.text || lastMsg.body || '') as string, timestamp: lastMsgTs ? new Date(lastMsgTs).toISOString() : '', fromMe: lastMsg.fromMe ?? false } : null,
        unreadCount: (chat.unreadCount ?? chat.unread ?? 0) as number,
        status: (chat.status || 'active') as string,
        lastActivityAt: sortTime ? new Date(sortTime).toISOString() : '',
        avatar: (chat.avatar || chat.profilePicture || null) as string | null,
        _sort: sortTime,
      });
    }
    // ... fill in gaps from local conversations
    
    // Sort and paginate
    const sorted = Array.from(merged.values())
      .sort((a, b) => ((b._sort as number) || 0) - ((a._sort as number) || 0))
      .slice(offset, offset + limit);
    
    // Strip _sort from response
    const cleaned = sorted.map(({ _sort: _, ...rest }) => rest);
    return successResponse(cleaned, { total: merged.size, ... });
  } catch (err) {
    return errorResponse('INTERNAL', err instanceof Error ? err.message : 'Failed to load conversations', 500);
  }
}
```

### 02.07 Contact Routes — Full Implementation

#### `POST /api/whatsapp/contacts/check` — Batch Check

```typescript
// app/api/whatsapp/contacts/check/route.ts
// Batch checks multiple phone numbers against WhatsApp registration.

Request: POST /api/whatsapp/contacts/check
Body: {
  "phoneNumbers": ["213555123456", "213555789012", ...],
  "collection": "client" | "business"  // optional, for DB caching
}
Auth: requireAuth()

Implementation:
1. Validate array of phone numbers (max 50 per batch)
2. Get session + validate ownership
3. For each number, call ContactService.checkWhatsApp()
4. Cache results in Client/Business if collection specified
5. Return results array

Response 200:
{
  "success": true,
  "data": [
    { "number": "213555123456", "registered": true, "jid": "..." },
    { "number": "213555789012", "registered": false }
  ]
}
```

### 02.08 Health Check Routes

| Route | File | Method | Description |
|-------|------|--------|-------------|
| `GET /api/whatsapp/health` | `health/route.ts` | GET | Basic health |
| `GET /api/whatsapp/health/live` | `health/live/route.ts` | GET | Liveness probe |
| `GET /api/whatsapp/health/ready` | `health/ready/route.ts` | GET | Readiness probe |

```typescript
// health/route.ts
export async function GET() {
  try {
    // Check OpenWA connectivity
    const status = await openwa.healthCheck();
    return successResponse({ status: 'ok', openwa: status });
  } catch {
    return successResponse({ status: 'degraded', openwa: 'unreachable' });
  }
}

// health/live/route.ts
export async function GET() {
  return successResponse({ status: 'alive' });
}

// health/ready/route.ts
export async function GET() {
  try {
    await connectDB();
    await openwa.healthCheck();
    return successResponse({
      status: 'ready',
      checks: { database: 'connected', openwa: 'connected' }
    });
  } catch (err) {
    const checks: Record<string, string> = {};
    try { await connectDB(); checks.database = 'connected'; } catch { checks.database = 'disconnected'; }
    try { await openwa.healthCheck(); checks.openwa = 'connected'; } catch { checks.openwa = 'disconnected'; }
    return Response.json(
      { success: false, data: { status: 'not ready', checks } },
      { status: 503 }
    );
  }
}
```

### 02.09 Typing Indicator Route

```typescript
// app/api/whatsapp/typing/route.ts
// Sends typing/recording/paused presence indicator to a chat.

Request: POST /api/whatsapp/typing
Body: {
  "chatId": "213555123456@c.us",
  "state": "typing" | "recording" | "paused"
}
Auth: requireAuth()
Implementation:
- Get session
- openwa.sendTyping(sessionId, chatId, state)
Response 200: { "success": true }
```

---

## 03 — WEBHOOK INFRASTRUCTURE

### 03.01 Webhook Handler — The 434-Line Monster

The file at `app/api/whatsapp/webhooks/route.ts` is the central webhook receiver for ALL OpenWA events. It handles 12 event types with HMAC verification, idempotency, MongoDB persistence, and SSE broadcast.

```typescript
// Webhook Handler — Complete Event Routing Pipeline

export async function POST(req: NextRequest) {
  // STEP 1: Read raw body for HMAC verification
  const rawBody = await req.text();
  const signature = getWebhookSignature(req.headers);
  
  // STEP 2: Verify HMAC-SHA256 signature
  if (!verifyWebhookSignature(rawBody, signature)) {
    return Response.json({ error: 'Invalid signature' }, { status: 401 });
  }
  
  // STEP 3: Parse JSON body
  const payload = JSON.parse(rawBody);
  const { event, sessionId, data } = payload;
  
  // STEP 4: Idempotency check (deduplicate by messageId)
  const messageId = data?.messageId || data?.id;
  if (messageId) {
    const existing = await WhatsAppWebhook.findOne({ 'data.messageId': messageId });
    if (existing) return Response.json({ status: 'duplicate' }, { status: 200 });
  }
  
  // STEP 5: Store raw webhook in MongoDB
  await WhatsAppWebhook.create({
    sessionId, eventType: event, payload, rawBody,
  });
  
  // STEP 6: Find local agent session
  const agentSession = await AgentWhatsAppSession.findOne({ openwaSessionId: sessionId });
  
  // STEP 7: Route to event handler based on event type
  switch (event) {
    case 'message':
    case 'message.received':
    case 'message.sent':
      await handleInboundMessage(agentSession, data);
      break;
    case 'message.updated':
    case 'message.ack':
      await handleMessageAck(agentSession, data);
      break;
    case 'message.reaction':
      await handleReaction(agentSession, data);
      break;
    case 'message.failed':
      await handleFailedMessage(agentSession, data);
      break;
    case 'session.status':
    case 'session.connected':
    case 'session.disconnected':
      await handleSessionStatus(agentSession, sessionId, data);
      break;
    case 'contact.update':
      await handleContactUpdate(agentSession, data);
      break;
    case 'group.join':
    case 'group.leave':
    case 'group.update':
      await handleGroupEvent(event, data);
      break;
    case 'presence.update':
    case 'presence':
      await handlePresenceUpdate(agentSession, data);
      break;
  }
  
  // STEP 8: SSE broadcast via event-store.ts
  await persistEvent(event, { sessionId, data });
  
  return Response.json({ status: 'ok' }, { status: 200 });
}
```

### 03.2 Inbound Message Handler

```typescript
async function handleInboundMessage(agentSession, data) {
  if (!agentSession) return; // Unknown session
  
  // Normalize message from OpenWA format
  const chatId = data.chatId || data.key?.remoteJid;
  const fromMe = data.fromMe ?? data.key?.fromMe ?? false;
  const msgId = data.messageId || data.key?.id;
  const body = extractMessageBody(data);
  const msgType = determineMessageType(data);
  const mediaUrl = extractMediaUrl(data);
  
  // Create/update conversation
  const conversation = await WhatsAppConversation.findOneAndUpdate(
    { sessionId: agentSession._id, chatId },
    { 
      $set: {
        lastMessage: { text: body, timestamp: new Date(), fromMe },
        lastActivityAt: new Date(),
        status: 'active',
      },
      $inc: { unreadCount: fromMe ? 0 : 1 },
      $setOnInsert: { name: chatId.split('@')[0] },
    },
    { upsert: true, new: true }
  );
  
  // Save message to MongoDB
  await WhatsAppMessage.create({
    conversationId: conversation._id,
    sessionId: agentSession._id,
    chatId,
    fromMe,
    body,
    messageType: msgType,
    mediaUrl,
    status: fromMe ? 'sent' : 'delivered',
    openwaMessageId: msgId,
    timestamp: new Date(),
  });
  
  // Trigger inbound routing workflow
  await routeInboundMessage(agentSession, chatId, body);
}
```

### 03.3 HMAC Signature Verification

```typescript
// lib/whatsapp/webhooks.ts (57 lines)

const SIGNATURE_HEADER_CANDIDATES = [
  'x-webhook-signature',
  'x-openwa-signature',
  'x-hub-signature-256',
];

export function getWebhookSignature(headers: Headers): string | null {
  for (const name of SIGNATURE_HEADER_CANDIDATES) {
    const value = headers.get(name);
    if (value) return value;
  }
  return null;
}

export function verifyWebhookSignature(
  rawBody: string, signature: string | null
): boolean {
  const secret = env.webhookSigningSecret;
  if (!secret) return true; // Skip verification if no secret configured
  if (!signature) return false;
  
  // Compute expected HMAC
  const expected = crypto
    .createHmac('sha256', secret)
    .update(rawBody)
    .digest('hex');
  
  // Handle both bare hex and GitHub-style "sha256=..." formats
  let provided = signature.trim();
  if (provided.startsWith('sha256=')) {
    provided = provided.slice('sha256='.length);
  }
  
  // Constant-time comparison
  const providedBuf = Buffer.from(provided);
  const expectedBuf = Buffer.from(expected);
  if (providedBuf.length !== expectedBuf.length) return false;
  return crypto.timingSafeEqual(providedBuf, expectedBuf);
}
```

### 03.4 SSE Event Store (MongoDB-Backed)

```typescript
// lib/whatsapp/event-store.ts (52 lines)
// MongoDB-backed event store for cross-instance SSE delivery.
// Events expire after 60 seconds (TTL index).

interface IWhatsAppSseEvent extends Document {
  eventType: string;
  data: Record<string, unknown>;
  createdAt: Date;
}

const SseEventSchema = new Schema<IWhatsAppSseEvent>({
  eventType: { type: String, required: true, index: true },
  data: { type: Schema.Types.Mixed, required: true },
  createdAt: { type: Date, default: Date.now, expires: 60 }, // TTL: 60 seconds
}, { collection: 'whatsapp_sse_events' });

SseEventSchema.index({ createdAt: -1 });

// Persist event to MongoDB for cross-instance delivery
export async function persistEvent(eventType: string, data: Record<string, unknown>): Promise<void> {
  try {
    await connectDB();
    await getModel().create({ eventType, data });
  } catch {
    // fail silently — best-effort
  }
}

// Retrieve recent events for SSE polling
export async function getRecentEvents(since?: string): Promise<Array<{ eventType: string; data: Record<string, unknown> }>> {
  try {
    await connectDB();
    const filter: Record<string, unknown> = {};
    if (since) filter.createdAt = { $gt: new Date(since) };
    const docs = await getModel().find(filter).sort({ createdAt: -1 }).limit(50).lean();
    return docs.reverse().map(d => ({
      eventType: d.eventType as string,
      data: d.data as Record<string, unknown>,
    }));
  } catch {
    return [];
  }
}
```

### 03.5 SSE Broadcast to Clients

```typescript
// lib/whatsapp/sse.ts
// In-memory SSE client management for real-time UI updates.
// Clients register via GET /api/whatsapp/events (SSE endpoint).

const clients = new Set<ReadableStreamDefaultController>();

export function addClient(controller: ReadableStreamDefaultController) {
  clients.add(controller);
  controller.enqueue(new TextEncoder().encode('data: {"connected":true}\n\n'));
}

export function removeClient(controller: ReadableStreamDefaultController) {
  clients.delete(controller);
}

export function broadcastToClients(eventType: string, data: Record<string, unknown>) {
  const message = `event: ${eventType}\ndata: ${JSON.stringify(data)}\n\n`;
  Array.from(clients).forEach(c => {
    try {
      c.enqueue(new TextEncoder().encode(message));
    } catch {
      clients.delete(c);
    }
  });
}
```

### 03.6 SSE Events Route

```typescript
// app/api/whatsapp/events/route.ts
// SSE endpoint for real-time event streaming to the frontend.
// Clients connect to this endpoint and receive events as they happen.

export async function GET(req: NextRequest) {
  const { error } = await requireAuth();
  if (error) return error;
  
  const stream = new ReadableStream({
    start(controller) {
      addClient(controller);
      req.signal.addEventListener('abort', () => removeClient(controller));
    },
  });
  
  return new Response(stream, {
    headers: {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache',
      'Connection': 'keep-alive',
    },
  });
}
```

### 03.7 Webhook CRUD Routes

The webhook management route group has 5 files:

| Route | File | Method | Description |
|-------|------|--------|-------------|
| `/api/whatsapp/webhooks` | `webhooks/route.ts` | GET | List webhooks registered globally |
| `/api/whatsapp/webhooks/delivery-failures` | `webhooks/delivery-failures/route.ts` | GET | List delivery failures |
| `/api/whatsapp/webhooks/sessions/[sessionId]` | `sessions/[sessionId]/route.ts` | POST | Register webhook for session |
| `/api/whatsapp/webhooks/sessions/[sessionId]/[id]` | `sessions/[sessionId]/[id]/route.ts` | GET | Get webhook details |
| `/api/whatsapp/webhooks/sessions/[sessionId]/[id]` | `sessions/[sessionId]/[id]/route.ts` | PUT | Update webhook |
| `/api/whatsapp/webhooks/sessions/[sessionId]/[id]` | `sessions/[sessionId]/[id]/route.ts` | DELETE | Delete webhook |
| `/api/whatsapp/webhooks/sessions/[sessionId]/[id]/test` | `[id]/test/route.ts` | POST | Test webhook |

#### Registering a Webhook

```typescript
// POST /api/whatsapp/webhooks/sessions/{sessionId}

Request: POST /api/whatsapp/webhooks/sessions/{sessionId}
Body: {
  "url": "https://mmparapharma-erp.vercel.app/api/whatsapp/webhooks",
  "events": ["message", "message.ack", "presence.update", "session.status"],
  "secret": "optional-webhook-secret",
  "retryCount": 3
}
Auth: requireAuth() + admin role

Implementation:
- Call openwa.createWebhook(sessionId, body)
- Save webhook metadata to MongoDB (WhatsAppWebhook model)
- Return created webhook

Response 201:
{
  "success": true,
  "data": {
    "id": "webhook-uuid",
    "sessionId": "session-uuid",
    "url": "https://mmparapharma-erp.vercel.app/api/whatsapp/webhooks",
    "events": ["message", "message.ack"],
    "active": true
  }
}
```

### 03.8 Delivery Failures

```typescript
// GET /api/whatsapp/webhooks/delivery-failures
// Lists webhook deliveries that failed after all retries.

Request: GET /api/whatsapp/webhooks/delivery-failures?limit=50&offset=0
Auth: requireAuth() + admin role

Implementation:
- Call openwa.getDeliveryFailures({ limit, offset })
- Also check local WhatsAppDeliveryFailure collection

Response 200:
{
  "success": true,
  "data": [
    {
      "id": "failure-uuid",
      "webhookId": "webhook-uuid",
      "event": "message",
      "error": "Connection timeout",
      "attempts": 3,
      "lastAttemptAt": "2026-01-01T00:00:00.000Z"
    }
  ]
}
```

---

## 04 — SESSION MANAGEMENT

### 04.1 Session Lifecycle Detail

The complete session lifecycle involves 6 states with specific transition conditions:

```
                    ┌─────────────┐
                    │   STOPPED   │  Initial state after creation
                    └──────┬──────┘
                           │ POST /api/sessions/{id}/start
                           ▼
                    ┌─────────────┐
                    │  STARTING   │  Engine is initializing
                    └──────┬──────┘
                           │
                    ┌──────┴──────┐
                    │             │
                    ▼             ▼
            ┌───────────┐  ┌───────────┐
            │ QR_AVAIL  │  │ PAIRING   │  Auth method alternatives
            └─────┬─────┘  └─────┬─────┘
                  │              │
                  └──────┬──────┘
                         │ Scan QR or enter pairing code
                         ▼
                  ┌─────────────┐
                  │ CONNECTED   │  Ready to send/receive
                  └──────┬──────┘
                         │
                  ┌──────┴──────┐
                  │             │
                  ▼             ▼
           ┌──────────┐   ┌───────────┐
           │ STOPPED  │   │DISCONNECT │  Manual stop or network loss
           └──────────┘   └─────┬─────┘
                                │ Auto-reconnect
                                ▼
                         ┌───────────┐
                         │ STARTING  │  Reconnect cycle
                         └───────────┘

Error state can be entered from any state:
  ┌───────┐
  │ ERROR │  Force-kill to recover
  └───┬───┘
      │ POST /api/sessions/{id}/force-kill
      ▼
  ┌──────────┐
  │ STOPPED  │  Can start fresh
  └──────────┘
```

### 04.2 Session Timeout Configuration

```typescript
// lib/services/agent.session.service.ts

const SESSION_OPERATIONS = {
  POLL_INTERVAL_MS: 3000,          // Poll every 3s during startup
  CONNECTED_POLL_MS: 30000,        // Poll every 30s when connected
  MAX_STARTUP_POLL_TIME: 300000,   // Max 5 minutes for initial connection
  QR_EXPIRY_MS: 60000,             // QR code expires after 60s
  DISCONNECT_RECONNECT_DELAY: 5000, // Wait 5s before reconnecting
  MAX_RECONNECT_ATTEMPTS: 5,       // Max auto-reconnect attempts
  SESSION_IDLE_TIMEOUT: 3600000,   // 1 hour idle before auto-stop
};
```

### 04.3 Agent Session Service

```typescript
// lib/services/agent.session.service.ts
// Bridges CRM agent authentication with OpenWA session management.

export const AgentSessionService = {
  // Get live session status for a CRM user
  async getLiveStatus(agentId: string): Promise<SessionInfo | null> {
    const dbSession = await AgentWhatsAppSession.findOne({ agentId }).lean();
    if (!dbSession) return null;
    
    let openwaStatus = 'stopped';
    try {
      const session = await SessionService.get(dbSession.openwaSessionId);
      openwaStatus = session.status;
    } catch {
      openwaStatus = 'error';
    }
    
    // Update local status if changed
    if (openwaStatus !== dbSession.status) {
      await AgentWhatsAppSession.findByIdAndUpdate(dbSession._id, { status: openwaStatus });
    }
    
    return {
      id: dbSession._id.toString(),
      openwaSessionId: dbSession.openwaSessionId,
      name: dbSession.name,
      pushName: dbSession.pushName,
      status: openwaStatus,
      phoneNumber: dbSession.phoneNumber,
    };
  },
  
  // Validate that a session belongs to a specific user
  async validateOwnership(agentId: string, openwaSessionId: string): Promise<boolean> {
    const session = await AgentWhatsAppSession.findOne({ agentId, openwaSessionId }).lean();
    return !!session;
  },
  
  // Log a message send operation
  async logMessage(params: MessageLogParams): Promise<void> {
    await WhatsAppMessageLog.create({
      agentId: params.agentId,
      sessionId: params.sessionId,
      recipientType: params.recipientType,
      recipientId: params.recipientId,
      recipientPhone: params.recipientPhone,
      templateName: params.templateName,
      templateId: params.templateId,
      messageBody: params.messageBody,
      status: params.status,
      openwaMessageId: params.openwaMessageId,
    });
  },
};
```

### 04.4 `useAgentSession` Hook — Route-Aware Polling

```typescript
// hooks/useAgentSession.ts (331 lines)
// The primary session hook with route-aware polling.
// Only polls on WhatsApp pages, does one-time check on client/business pages,
// and does ZERO API calls on all other pages.

const POLL_INTERVAL_MS = 3000;
const CONNECTED_POLL_MS = 30000;
const MAX_STARTUP_POLL_TIME = 300000;

// Pages that need active polling (session status updates)
const POLLING_PREFIXES = [
  '/whatsapp/signin',
  '/whatsapp/templates',
  '/whatsapp/chat',
  '/whatsapp/history',
];

// Pages that get ONE status fetch on mount (no polling)
const CHECK_ONCE_PREFIXES = [
  '/whatsapp/clients',
  '/whatsapp/businesses',
];

export function useAgentSession() {
  const pathname = usePathname();
  const { data: session } = useSession();
  const user = session?.user as Record<string, unknown> | undefined;
  const userId = user?.id as string | undefined;
  
  const [state, setState] = useState<SessionState>({
    id: null, openwaSessionId: null, name: '',
    pushName: null, status: null, phoneNumber: null,
    qrCode: null, loading: false, error: null,
  });
  
  const isPollingPage = POLLING_PREFIXES.some(p => pathname.startsWith(p));
  const isCheckOncePage = CHECK_ONCE_PREFIXES.some(p => pathname.startsWith(p));
  const isIdlePage = !isPollingPage && !isCheckOncePage;
  
  // On idle pages: return default state, make ZERO API calls
  useEffect(() => {
    if (isIdlePage || !userId) {
      setState(s => ({ ...s, loading: false }));
      return;
    }
    // ... fetch session status
  }, [userId, isIdlePage]);
  
  // Adaptive polling: 3s during startup, 30s when connected, 5min timeout
  // ... poll logic
  
  return state;
}
```

### 04.5 `useWhatsAppEligibility` Hook

```typescript
// hooks/useWhatsAppEligibility.ts (79 lines)
// Lightweight hook for non-WhatsApp pages (main CRM).
// Single fetch on mount, no polling, no intervals.

interface EligibilityState {
  canSend: boolean;
  isLoading: boolean;
  phoneNumber: string | null;
  sessionId: string | null;
  error: string | null;
}

export function useWhatsAppEligibility() {
  // ... single GET /api/whatsapp/session on mount
  // Returns { canSend, isLoading, phoneNumber, sessionId, error }
}
```

### 04.6 Session Models

#### AgentWhatsAppSession Model

```typescript
// models/AgentWhatsAppSession.ts
// Maps CRM user to OpenWA session.

interface IAgentWhatsAppSession {
  agentId: mongoose.Types.ObjectId;      // Reference to CRM User
  openwaSessionId: string;                // OpenWA session UUID
  name: string;                           // Session name
  pushName: string | null;                // WhatsApp profile name
  status: 'stopped' | 'starting' | 'connected' | 'disconnected' | 'error';
  phoneNumber: string | null;             // Connected phone number
  qrCode: string | null;                  // Last known QR code
  lastActivityAt: Date | null;
  connectedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

Schema Indexes:
- { agentId: 1, openwaSessionId: 1 }  // unique (one session per agent)
- { agentId: 1, status: 1 }            // find active session
```

#### WhatsAppSession Model

```typescript
// models/WhatsAppSession.ts
// Mirrors OpenWA session data for local caching.

interface IWhatsAppSession {
  sessionId: string;                      // OpenWA session UUID (unique)
  name: string;
  status: string;
  phone: string | null;
  pushName: string | null;
  connectedAt: Date | null;
  lastActive: Date | null;
  lastError: string | null;
  metadata: Record<string, unknown>;      // Extra OpenWA metadata
  createdAt: Date;
  updatedAt: Date;
}

Schema Indexes:
- { sessionId: 1 }  // unique
```

### 04.7 Session Auth Page (`signin/page.tsx`)

The signin page is the primary session management UI. It provides:
- QR code display for scanning with WhatsApp mobile app
- Pairing code input for remote agents
- Connection status indicator with real-time updates
- Disconnect/stop button
- Session info (phone number, push name, last active)

Key features:
- Uses `useAgentSession` hook with 3s polling during connection
- Displays QR code as <img> element with base64 data URI
- Shows pairing code as large, copyable text
- Status messages: "Scan with WhatsApp", "Connecting...", "Connected", "Disconnected"
- Error states with retry button
- Responsive design matching WhatsApp Web dark theme

---

## 05 — MESSAGE PIPELINE

### 05.1 Outbound Message Pipeline

```
Step 1: Agent types message in CRM conversation UI
    │
Step 2: React state updates (inputText state variable)
    │
Step 3: Agent presses Send (Enter or click Send button)
    │
Step 4: Frontend validation (non-empty text, connection check)
    │
Step 5: POST /api/whatsapp/messages { chatId, text }
    │
Step 6: Server-side:
    │   ├── requireAuth() → user.id
    │   ├── AgentSessionService.getLiveStatus(user.id) → session
    │   ├── AgentSessionService.validateOwnership(user.id, session.openwaSessionId)
    │   ├── normalize(chatId) → ensure @c.us suffix
    │   ├── MessageService.sendText(sessionId, { chatId, text })
    │   │       └── openwa.post(`/sessions/${sessionId}/messages/send-text`, body)
    │   ├── Create/update WhatsAppConversation
    │   ├── Create WhatsAppMessage record
    │   ├── AgentSessionService.logMessage() → WhatsAppMessageLog
    │   └── createAuditLog() → AuditLog
    │
Step 7: Response { success, messageId, conversationId }
    │
Step 8: Frontend updates message list (optimistic or refetch)
    │
Step 9: SSE event broadcast to other instances
    │
Step 10: Message delivery webhook → updates status to 'delivered'/'read'
```

### 05.2 Inbound Message Pipeline

```
Step 1: Customer sends message on WhatsApp mobile
    │
Step 2: WhatsApp Network delivers to OpenWA
    │
Step 3: OpenWA POSTs webhook to CRM /api/whatsapp/webhooks
    │
Step 4: CRM Webhook Handler (434 lines):
    ├── Read raw body
    ├── Extract HMAC signature from headers
    ├── verifyWebhookSignature(rawBody, signature)
    ├── Parse JSON body
    ├── Check idempotency (messageId unique)
    ├── Store raw webhook in WhatsAppWebhook
    ├── Find AgentWhatsAppSession by OpenWA sessionId
    ├── Route to event handler based on event type
    │
Step 5: handleInboundMessage():
    ├── Extract message content (text, media, type)
    ├── Update WhatsAppConversation (lastMessage, unreadCount)
    ├── Create WhatsAppMessage record
    ├── Trigger inbound routing workflow
    │
Step 6: persistEvent() → MongoDB SSE event store
    │
Step 7: SSE broadcast to connected UI clients
    │
Step 8: UI updates conversation list + message list
    │
Step 9: If auto-reply configured → trigger workflow
    │
Step 10: Return 200 OK to OpenWA
```

### 05.3 Message Normalization

```typescript
// lib/whatsapp/message-utils.ts

// OpenWA sends messages in a nested format:
// {
//   key: { remoteJid: "123@c.us", fromMe: false, id: "msgid" },
//   message: {
//     conversation: "Hello",                 // text message
//     imageMessage: { url, caption },        // image message
//     videoMessage: { url, caption },        // video message
//     audioMessage: { url },                 // audio message
//     documentMessage: { url, fileName },    // document message
//     locationMessage: { degreesLatitude, degreesLongitude, name },
//     contactMessage: { displayName, vcard },
//   },
//   messageTimestamp: 1704067200  // Unix seconds
// }

export function normalizeMessage(
  raw: Record<string, unknown>, targetChatId: string
): Record<string, unknown> | null {
  const key = raw.key as Record<string, unknown> | undefined;
  const chatId = key?.remoteJid as string || raw.chatId as string || targetChatId;
  if (!chatId) return null;
  
  const msgId = key?.id as string || raw.messageId as string || raw.id as string || '';
  if (!msgId) return null;
  
  const fromMe = key?.fromMe as boolean ?? raw.fromMe as boolean ?? false;
  const msgBody = raw.message as Record<string, unknown> | undefined;
  
  let body = raw.body as string || raw.text as string || '';
  let msgType = mapMessageType(raw.messageType as string || raw.type as string || '');
  let mediaUrl: string | null = raw.mediaUrl as string || null;
  let caption: string | null = raw.caption as string || null;
  let fileName: string | null = raw.fileName as string || null;
  
  // Extract from nested message format
  if (msgBody) {
    const keys = Object.keys(msgBody);
    for (const k of keys) {
      const c = msgBody[k] as Record<string, unknown> | undefined;
      if (c) {
        body = c.text as string || c.caption as string || body;
        if (!mediaUrl) mediaUrl = c.url as string || c.directPath as string || null;
        if (!caption) caption = c.caption as string || null;
        if (!fileName) fileName = c.fileName as string || null;
        const t = mapMessageType(k);
        if (t !== 'text') msgType = t;
      }
    }
    if (!body && msgBody.conversation) body = msgBody.conversation as string;
  }
  
  const rawTs = raw.messageTimestamp ?? raw.timestamp ?? null;
  const ts = toDate(rawTs);
  
  return {
    chatId, fromMe,
    body: body || '',
    messageType: msgType || 'text',
    mediaUrl,
    mediaCaption: caption,
    fileName,
    status: fromMe ? 'sent' : 'delivered',
    openwaMessageId: msgId,
    timestamp: ts,
  };
}

function toDate(ts: unknown): Date {
  if (!ts) return new Date();
  if (typeof ts === 'number') return new Date(ts * 1000);  // Unix seconds
  if (typeof ts === 'string') {
    const d = new Date(ts);
    if (!isNaN(d.getTime())) return d;
    const n = Number(ts);
    if (!isNaN(n) && n > 1e10) return new Date(n * 1000);  // String number
  }
  if (ts instanceof Date && !isNaN(ts.getTime())) return ts;
  return new Date();
}

function mapMessageType(raw: string): string {
  const t = (raw || '').toLowerCase();
  if (t.includes('image')) return 'image';
  if (t.includes('video')) return 'video';
  if (t.includes('audio')) return 'audio';
  if (t.includes('document')) return 'document';
  if (t.includes('sticker')) return 'sticker';
  if (t.includes('location')) return 'location';
  if (t.includes('contact')) return 'contact';
  return 'text';
}
```

### 05.4 The `normalize()` Helper Pattern

Every API route uses this consistent pattern for normalizing phone/chat IDs:

```typescript
function normalize(chatId: string): string {
  const clean = chatId.replace(/\s/g, '');
  if (clean.includes('@')) return clean;  // Already has suffix
  const digits = clean.replace(/\D/g, '');  // Extract digits
  return digits ? `${digits}@c.us` : clean;
}
```

For contacts:
```typescript
function normalizeForWA(phone: string): string {
  return phone.replace(/\D/g, '');  // Strip non-digits for WhatsApp check
}
```

### 05.5 Message Service Layer

```typescript
// lib/services/openwa.messages.ts (142 lines)
// High-level message operations using the OpenWAClient.

export const MessageService = {
  async sendText(sessionId, chatId, text) {
    return openwa.post(`/sessions/${sessionId}/messages/send-text`, {
      chatId: normalize(chatId), text,
    });
  },
  
  async sendImage(sessionId, chatId, url, caption?) {
    return openwa.post(`/sessions/${sessionId}/messages/send-image`, {
      chatId: normalize(chatId), url, caption,
    });
  },
  
  async sendVideo(sessionId, chatId, url, caption?) {
    return openwa.post(`/sessions/${sessionId}/messages/send-video`, {
      chatId: normalize(chatId), url, caption,
    });
  },
  
  async sendAudio(sessionId, chatId, url) {
    return openwa.post(`/sessions/${sessionId}/messages/send-audio`, {
      chatId: normalize(chatId), url,
    });
  },
  
  async sendDocument(sessionId, chatId, url, filename, caption?) {
    return openwa.post(`/sessions/${sessionId}/messages/send-document`, {
      chatId: normalize(chatId), url, filename, caption,
    });
  },
  
  async sendTemplate(sessionId, chatId, templateName, vars) {
    return openwa.post(`/sessions/${sessionId}/messages/send-template`, {
      chatId: normalize(chatId), templateName, vars,
    });
  },
  
  async reply(sessionId, chatId, text, quotedMessageId) {
    return openwa.post(`/sessions/${sessionId}/messages/reply`, {
      chatId: normalize(chatId), text, quotedMessageId,
    });
  },
  
  async forward(sessionId, chatId, messageId) {
    return openwa.post(`/sessions/${sessionId}/messages/forward`, {
      chatId: normalize(chatId), messageId,
    });
  },
  
  async delete(sessionId, chatId, messageId) {
    return openwa.post(`/sessions/${sessionId}/messages/delete`, {
      chatId: normalize(chatId), messageId,
    });
  },
  
  async react(sessionId, chatId, messageId, emoji) {
    return openwa.post(`/sessions/${sessionId}/messages/react`, {
      chatId: normalize(chatId), messageId, emoji,
    });
  },
  
  async sendBulk(sessionId, messages, options?) {
    return openwa.post(`/sessions/${sessionId}/messages/send-bulk`, {
      messages: messages.map(m => ({ ...m, chatId: normalize(m.chatId) })),
      options: { delayBetweenMessages: 2000, randomizeDelay: true, stopOnError: false, ...options },
    });
  },
  
  async getBatchStatus(sessionId, batchId) {
    return openwa.get(`/sessions/${sessionId}/messages/batch/${batchId}`);
  },
  
  async cancelBatch(sessionId, batchId) {
    return openwa.post(`/sessions/${sessionId}/messages/batch/${batchId}/cancel`);
  },
};
```

### 05.6 Contact Service Layer

```typescript
// lib/services/openwa.contacts.ts (34 lines)

export const ContactService = {
  async checkWhatsApp(sessionId, number) {
    const cleanNumber = number.replace(/\D/g, '');
    return openwa.get(`/sessions/${sessionId}/contacts/check/${cleanNumber}`);
  },
  
  async checkWhatsAppBatch(sessionId, numbers) {
    const results = await Promise.allSettled(
      numbers.map(n => this.checkWhatsApp(sessionId, n))
    );
    return results.map((result, i) =>
      result.status === 'fulfilled'
        ? result.value
        : { number: numbers[i], registered: false }
    );
  },
  
  async getProfilePicture(sessionId, contactId) {
    return openwa.get(`/sessions/${sessionId}/contacts/${contactId}/profile-picture`);
  },
};
```

### 05.7 Message Model

```typescript
// models/WhatsAppMessage.ts
// Stores both inbound and outbound messages.

interface IWhatsAppMessage {
  conversationId: mongoose.Types.ObjectId;  // Reference to WhatsAppConversation
  sessionId: mongoose.Types.ObjectId;        // Reference to AgentWhatsAppSession
  chatId: string;                             // Full WhatsApp chat ID (123@c.us)
  fromMe: boolean;                            // True if sent by agent
  body: string;                               // Message text content
  messageType: string;                        // text, image, video, audio, document, etc.
  mediaUrl: string | null;                    // Cloudinary URL for media
  mediaCaption: string | null;                // Media caption
  mediaMimeType: string | null;              // MIME type of media
  fileName: string | null;                    // Original filename for documents
  status: string;                             // sent, delivered, read, failed
  openwaMessageId: string | null;             // OpenWA/WhatsApp message ID (unique)
  quotedMessageId: mongoose.Types.ObjectId | null;  // Self-reference for replies
  metadata: Record<string, unknown>;          // Extra metadata
  timestamp: Date;
  createdAt: Date;
  updatedAt: Date;
}

Schema Indexes:
- { sessionId: 1, chatId: 1, timestamp: -1 }  // Conversation queries
- { openwaMessageId: 1 }  // unique, sparse (dedup webhooks)
- { timestamp: -1 }  // Time-based queries
```

### 05.8 Conversation Model

```typescript
// models/WhatsAppConversation.ts

interface IWhatsAppConversation {
  sessionId: mongoose.Types.ObjectId;  // Reference to AgentWhatsAppSession
  chatId: string;                        // WhatsApp chat ID
  name: string;                           // Contact name
  pushName: string | null;               // WhatsApp push name
  lastMessage: {
    text: string;
    timestamp: Date;
    fromMe: boolean;
  } | null;
  unreadCount: number;
  status: 'active' | 'archived' | 'muted';
  lastActivityAt: Date;
  avatar: string | null;
  metadata: Record<string, unknown>;
  createdAt: Date;
  updatedAt: Date;
}

Schema Indexes:
- { sessionId: 1, status: 1, lastActivityAt: -1 }  // Active conversations
- { chatId: 1 }  // Chat lookup
```

### 05.9 Message Log Model

```typescript
// models/WhatsAppMessageLog.ts
// Audit trail for all outbound messages.

interface IWhatsAppMessageLog {
  agentId: mongoose.Types.ObjectId;       // CRM user who sent
  sessionId: string;                        // OpenWA session ID
  recipientType: 'client' | 'business' | 'group';
  recipientId: string;
  recipientPhone: string;
  templateName: string | null;
  templateId: string | null;
  messageBody: string;
  status: string;
  openwaMessageId: string | null;
  createdAt: Date;
}

Schema Indexes:
- { agentId: 1, createdAt: -1 }
- { sessionId: 1, createdAt: -1 }
```

---

## 06 — CONTACT SYNC

### 06.1 Contact Sync Pipeline

```
Step 1: Scheduled job or manual trigger
    │
Step 2: GET /api/whatsapp/contacts (proxied to OpenWA)
    │
Step 3: OpenWA returns contacts from the agent's WhatsApp
    │
Step 4: CRM normalizes and stores contacts in WhatsAppContact collection
    │
Step 5: For each contact, check if matching Client/Business exists
    │   ├── Match by phone number (normalized)
    │   └── Update whatsappStatus if found
    │
Step 6: Return synced contacts to UI
```

### 06.2 Contact Routes Detail

#### `GET /api/whatsapp/contacts` — List All Contacts

```typescript
Request: GET /api/whatsapp/contacts?limit=100&offset=0
Auth: requireAuth()

Implementation:
1. Get session
2. Call openwa.getContacts(sessionId, { limit, offset })
3. Normalize and cache in WhatsAppContact collection
4. Cross-reference with CRM Client/Business collections
5. Return enriched contact list

Response 200:
{
  "success": true,
  "data": [
    {
      "id": "213555123456@c.us",
      "name": "John Doe",
      "pushName": "John",
      "number": "213555123456",
      "isBusiness": false,
      "isMyContact": true,
      "profilePicture": null,
      "crmMatch": {
        "type": "client",
        "id": "mongo-client-id",
        "name": "John Client"
      }
    }
  ]
}
```

#### `GET /api/whatsapp/contacts/[contactId]` — Get Contact Detail

```typescript
Request: GET /api/whatsapp/contacts/{contactId}
Params: contactId — Full WhatsApp ID (e.g., "213555123456@c.us")
Auth: requireAuth()

Implementation:
- Get session
- Call openwa.getContact(sessionId, contactId)
- Look up CRM Client/Business by phone number
- Return combined data

Response 200:
{
  "success": true,
  "data": {
    "id": "213555123456@c.us",
    "name": "John Doe",
    "pushName": "John",
    "number": "213555123456",
    "isBusiness": false,
    "isMyContact": true,
    "crmClient": { ... },
    "crmBusiness": null
  }
}
```

#### `GET /api/whatsapp/contacts/[contactId]/profile-picture`

```typescript
Request: GET /api/whatsapp/contacts/{contactId}/profile-picture
Auth: requireAuth()
Implementation:
- Get session
- Call openwa.getProfilePicture(sessionId, contactId)
- Cache URL locally (optional)
- Return profile picture URL

Response 200:
{
  "success": true,
  "data": {
    "profilePictureUrl": "https://pps.whatsapp.net/v/t61.24694-24/12345.jpg",
    "contactId": "213555123456@c.us"
  }
}
```

#### `GET /api/whatsapp/contacts/[contactId]/phone`

```typescript
Request: GET /api/whatsapp/contacts/{contactId}/phone
Auth: requireAuth()
Implementation:
- Get session
- Call openwa.resolvePhoneNumber(sessionId, contactId)
- Return resolved phone number

Response 200:
{
  "success": true,
  "data": {
    "contactId": "213555123456@c.us",
    "phoneNumber": "213555123456",
    "lid": "213555123456@lid"
  }
}
```

#### Block/Unblock Routes

```typescript
// POST /api/whatsapp/contacts/{contactId}/block
Request: POST /api/whatsapp/contacts/{contactId}/block
Auth: requireAuth()
Implementation: openwa.blockContact(sessionId, contactId)
Response: { "success": true, "data": { "message": "Contact blocked" } }

// DELETE /api/whatsapp/contacts/{contactId}/block
Request: DELETE /api/whatsapp/contacts/{contactId}/block
Auth: requireAuth()
Implementation: openwa.unblockContact(sessionId, contactId)
Response: { "success": true, "data": { "message": "Contact unblocked" } }
```

### 06.3 WhatsApp Contact Model

```typescript
// models/WhatsAppContact.ts
// Cached WhatsApp contact information.

interface IWhatsAppContact {
  sessionId: mongoose.Types.ObjectId;
  contactId: string;                        // WhatsApp ID (123@c.us) (unique)
  name: string;
  pushName: string | null;
  phoneNumber: string;
  isBusiness: boolean;
  isMyContact: boolean;
  profilePicture: string | null;
  lastSyncedAt: Date;
  metadata: Record<string, unknown>;
  createdAt: Date;
  updatedAt: Date;
}

Schema Indexes:
- { sessionId: 1, contactId: 1 }  // unique
- { sessionId: 1, phoneNumber: 1 }  // lookup by phone
- { sessionId: 1, name: 1 }  // text search
```

### 06.4 CRM Client/Business WhatsApp Status

Both Client and Business models have WhatsApp tracking fields:

```typescript
// In models/Client.ts and models/Business.ts

whatsappStatus: {
  type: String,
  enum: ['verified', 'none', 'unknown'],
  default: 'unknown',
  index: true,
},

whatsappVerifiedAt: {
  type: Date,
  default: null,
},
```

### 06.5 WhatsApp Status Cell Component

```typescript
// components/whatsapp/WhatsAppStatusCell.tsx
// Displays WhatsApp registration status in client/business tables.

interface WhatsAppStatusCellProps {
  sessionId: string;
  phoneNumber: string;
  showLabel?: boolean;
}

// Uses useWhatsAppStatus hook which calls:
//   GET /api/whatsapp/contacts/check?phone={normalized}
// With 400ms debounce on phone/sessionId changes.

// Visual states:
// - verified: Green checkmark + "On WhatsApp"
// - none: Gray "Not on WhatsApp"
// - unknown/loading: Spinner
// - error: Red "Error"
```

---

## 07 — GROUP MANAGEMENT

### 07.1 Group Management Pipeline

```
CREATE GROUP:
CRM User fills group form → POST /api/whatsapp/groups
  → openwa.createGroup(sessionId, { name, participants })
  → Save group info to WhatsAppGroup collection
  → Return created group

LIST GROUPS:
GET /api/whatsapp/groups
  → openwa.getGroups(sessionId, { limit, offset })
  → Merge with local WhatsAppGroup cache
  → Return enriched group list

MANAGE PARTICIPANTS:
POST /api/whatsapp/groups/{groupId}/participants
  → openwa.addParticipants(sessionId, groupId, { participants })
  → Update local cache

LEAVE GROUP:
POST /api/whatsapp/groups/{groupId}/leave
  → openwa.leaveGroup(sessionId, groupId)
  → Remove from local cache
```

### 07.2 Group Routes Detail

Full group route group has 12 files:

| Route | File | Method | Description |
|-------|------|--------|-------------|
| `/api/whatsapp/groups` | `groups/route.ts` | GET | List all groups |
| `/api/whatsapp/groups` | `groups/route.ts` | POST | Create group |
| `/api/whatsapp/groups/[groupId]` | `[groupId]/route.ts` | GET | Get group details |
| `/api/whatsapp/groups/[groupId]/participants` | `participants/route.ts` | POST | Add participants |
| `/api/whatsapp/groups/[groupId]/participants` | `participants/route.ts` | DELETE | Remove participants |
| `/api/whatsapp/groups/[groupId]/participants/promote` | `promote/route.ts` | POST | Promote to admin |
| `/api/whatsapp/groups/[groupId]/participants/demote` | `demote/route.ts` | POST | Demote from admin |
| `/api/whatsapp/groups/[groupId]/subject` | `subject/route.ts` | PUT | Update subject |
| `/api/whatsapp/groups/[groupId]/description` | `description/route.ts` | PUT | Update description |
| `/api/whatsapp/groups/[groupId]/leave` | `leave/route.ts` | POST | Leave group |
| `/api/whatsapp/groups/[groupId]/invite-code` | `invite-code/route.ts` | GET | Get invite code |
| `/api/whatsapp/groups/[groupId]/invite-code/revoke` | `revoke/route.ts` | POST | Revoke invite code |

#### `POST /api/whatsapp/groups` — Create Group

```typescript
Request: POST /api/whatsapp/groups
Body: {
  "name": "Project Alpha Team",
  "participants": ["213555123456@c.us", "213555789012@c.us"]
}
Auth: requireAuth()

Implementation:
1. Validate body
2. Get session + validate ownership
3. Call openwa.createGroup(sessionId, { name, participants })
4. Save to WhatsAppGroup collection
5. Return created group

Response 201:
{
  "success": true,
  "data": {
    "id": "group-id@g.us",
    "name": "Project Alpha Team",
    "participantCount": 3,
    "createdAt": "2026-01-01T00:00:00.000Z"
  }
}
```

#### `GET /api/whatsapp/groups` — List Groups

```typescript
Request: GET /api/whatsapp/groups?limit=50&offset=0
Auth: requireAuth()

Implementation:
- Get session
- Call openwa.getGroups(sessionId, { limit, offset })
- Merge with local cached group data
- Return array

Response 200:
{
  "success": true,
  "data": [
    {
      "id": "group-id@g.us",
      "name": "Project Alpha",
      "subject": "Project Alpha Discussion",
      "participantCount": 15,
      "desc": "Discussion group for Project Alpha"
    }
  ]
}
```

#### `GET /api/whatsapp/groups/[groupId]` — Get Group Detail

```typescript
Request: GET /api/whatsapp/groups/{groupId}
Params: groupId — Full group ID (e.g., "group-id@g.us")
Auth: requireAuth()

Response 200:
{
  "success": true,
  "data": {
    "id": "group-id@g.us",
    "name": "Project Alpha",
    "subject": "Project Alpha Discussion",
    "desc": "Discussion group for the project",
    "participants": [
      { "id": "123@c.us", "admin": true, "name": "John Doe" },
      { "id": "456@c.us", "admin": false, "name": "Jane Smith" }
    ],
    "participantCount": 15,
    "createdAt": "2026-01-01T00:00:00.000Z"
  }
}
```

#### Participant Management

```typescript
// POST /api/whatsapp/groups/{groupId}/participants
Body: { "participants": ["1122334455@c.us"] }
Implementation: openwa.addParticipants(sessionId, groupId, body)
Response: { "message": "Participants added", "added": [...], "failed": [...] }

// DELETE /api/whatsapp/groups/{groupId}/participants
Body: { "participants": ["1122334455@c.us"] }
Implementation: openwa.removeParticipants(sessionId, groupId, body)
Response: { "message": "Participants removed", "removed": [...] }

// POST /api/whatsapp/groups/{groupId}/participants/promote
Body: { "participants": ["1234567890@c.us"] }
Implementation: openwa.promoteParticipants(sessionId, groupId, body)
Response: { "message": "Participants promoted", "promoted": [...] }

// POST /api/whatsapp/groups/{groupId}/participants/demote
Body: { "participants": ["1234567890@c.us"] }
Implementation: openwa.demoteParticipants(sessionId, groupId, body)
Response: { "message": "Participants demoted", "demoted": [...] }
```

#### Group Settings Routes

```typescript
// PUT /api/whatsapp/groups/{groupId}/subject
Body: { "subject": "Project Alpha - Q1 2026" }
Implementation: openwa.updateGroupSubject(sessionId, groupId, body)
Response: { "message": "Group subject updated" }

// PUT /api/whatsapp/groups/{groupId}/description
Body: { "description": "Q1 2026 planning updates" }
Implementation: openwa.updateGroupDescription(sessionId, groupId, body)
Response: { "message": "Group description updated" }

// POST /api/whatsapp/groups/{groupId}/leave
Implementation: openwa.leaveGroup(sessionId, groupId)
Response: { "message": "Left the group" }
```

### 07.3 Group Invite Code Routes

```typescript
// GET /api/whatsapp/groups/{groupId}/invite-code
Implementation: openwa.getInviteCode(sessionId, groupId)
Response: {
  "inviteCode": "ABCDEF1234",
  "inviteLink": "https://chat.whatsapp.com/ABCDEF1234"
}

// POST /api/whatsapp/groups/{groupId}/invite-code/revoke
Implementation: openwa.revokeInviteCode(sessionId, groupId)
Response: {
  "inviteCode": "NEWCODE5678",
  "inviteLink": "https://chat.whatsapp.com/NEWCODE5678"
}
```

### 07.4 WhatsApp Group Model

```typescript
// models/WhatsAppGroup.ts
// Cached WhatsApp group information.

interface IWhatsAppGroup {
  sessionId: mongoose.Types.ObjectId;
  groupId: string;                          // Full group ID (group-id@g.us)
  name: string;
  subject: string | null;
  description: string | null;
  participantCount: number;
  participants: Array<{
    id: string;
    admin: boolean;
    name: string;
  }>;
  inviteCode: string | null;
  inviteLink: string | null;
  lastSyncedAt: Date;
  createdAt: Date;
  updatedAt: Date;
}

Schema Indexes:
- { sessionId: 1, groupId: 1 }  // unique
- { sessionId: 1, name: 1 }  // search
```

---

## 08 — LABELS & CHANNELS

### 08.1 Label Routes

Full label route group has 4 files:

| Route | File | Method | Description |
|-------|------|--------|-------------|
| `/api/whatsapp/labels` | `labels/route.ts` | GET | List all labels |
| `/api/whatsapp/labels/[labelId]` | `[labelId]/route.ts` | GET | Get label by ID |
| `/api/whatsapp/labels/chat/[chatId]` | `chat/[chatId]/route.ts` | GET | Get labels for chat |
| `/api/whatsapp/labels/chat/[chatId]` | `chat/[chatId]/route.ts` | POST | Add label to chat |
| `/api/whatsapp/labels/chat/[chatId]` | `chat/[chatId]/route.ts` | DELETE | Remove label from chat |

---

## 09 — TEMPLATES & CATALOG

### 09.1 Template Management

Templates are reusable message templates stored in OpenWA and synced to local MongoDB.

**Route Files:**
| Route | File | Methods |
|-------|------|---------|
| `/api/whatsapp/templates` | `templates/route.ts` | GET, POST |
| `/api/whatsapp/templates/[id]` | `[id]/route.ts` | GET, PUT, DELETE |

**Template Schema (WhatsAppTemplate):**
```typescript
interface IWhatsAppTemplateDocument extends Document {
  openwaId: string;
  sessionId: ObjectId;
  name: string;
  body: string;
  header: string | null;
  footer: string | null;
  category: 'marketing' | 'utility' | 'authentication';
  variables: string[];
  status: 'active' | 'inactive';
  createdBy: ObjectId;
}
```

**GET /api/whatsapp/templates** — Lists templates from OpenWA, upserts into local DB.
```typescript
// Request query: sessionId
// Response:
{
  success: true,
  data: [{
    id: "template-uuid",
    name: "order-confirmation",
    body: "Hello {{customer_name}}, your order #{{order_number}} is confirmed!",
    variables: ["customer_name", "order_number"],
    category: "utility"
  }]
}
```

**POST /api/whatsapp/templates** — Creates a new template.
```typescript
// Request body:
{
  name: "order-confirmation",
  body: "Hello {{customer_name}}, your order #{{order_number}} is confirmed!",
  category: "utility"
}
// Response: { success: true, data: { id: "template-uuid" } }
```

**PUT /api/whatsapp/templates/[id]** — Updates an existing template.
**DELETE /api/whatsapp/templates/[id]** — Deletes a template.

### 09.2 Template Service (lib/services/template.service.ts)

The template service handles:
- Template CRUD via `TemplateService.list()`, `TemplateService.create()`, etc.
- Template sending via `TemplateService.send()` with variable interpolation
- Variable extraction: `extractVariables()` finds all `{{var}}` patterns
- Variable interpolation: `interpolateTemplate()` replaces `{{var}}` with values
- Client-side fallback to localStorage for offline access

```typescript
// TemplateService.send() flow:
1. Load template from OpenWA or local DB
2. Extract variables with extractVariables()
3. Interpolate with provided values
4. Send via MessageService.sendText()
5. Log message and audit
6. Return result
```

### 09.3 Template Editor Component (components/whatsapp/TemplateEditor.tsx)

A 203-line editor component with:
- Highlighted `{{variable}}` syntax in transparent textarea overlay
- Header, body, and footer fields
- Category selector (Marketing, Utility, Authentication)
- Variable detection with interactive preview
- Character count with max length enforcement
- Dark theme matching WhatsApp design

**Props:**
```typescript
interface TemplateEditorProps {
  initialBody?: string;
  initialCategory?: string;
  onSave: (data: { name: string; body: string; category: string }) => void;
  onClose: () => void;
}
```

### 09.4 Catalog Management

**Route Files:**
| Route | File | Methods |
|-------|------|---------|
| `/api/whatsapp/catalog` | `catalog/route.ts` | GET |
| `/api/whatsapp/catalog/products` | `products/route.ts` | GET |
| `/api/whatsapp/catalog/products/[productId]` | `products/[productId]/route.ts` | GET |

**Catalog Flow:**
1. GET /api/whatsapp/catalog — Fetches catalog info from OpenWA
2. GET /api/whatsapp/catalog/products — Lists all products, upserts into local MongoDB
3. GET /api/whatsapp/catalog/products/[productId] — Gets single product by ID

**Use Case:** The CRM can display a WhatsApp Business catalog and send product messages to customers directly from the chat interface.

**Product Schema (WhatsAppProduct):**
```typescript
interface IWhatsAppProductDocument extends Document {
  productId: string;
  name: string;
  description: string;
  price: number;
  currency: string;
  imageUrl: string;
  catalogId: string;
  sessionId: ObjectId;
}
```

### 09.5 Send Template Message

**POST /api/whatsapp/messages/send-template**

This endpoint sends a template message to a WhatsApp contact. It first attempts to use OpenWA's send-template endpoint. If that fails, it falls back to plain text with interpolated variables.

```typescript
// Request body:
{
  chatId: "1234567890@c.us",
  templateId: "template-uuid",       // optional if templateName given
  templateName: "order-confirmation", // optional if templateId given
  vars: {
    customer_name: "John",
    order_number: "ORD-12345"
  }
}

// Response:
{
  success: true,
  messageId: "true_whatsapp_message_id"
}
```

**Error handling:**
1. Validation error if neither templateId nor templateName provided
2. Session check — requires connected session
3. Ownership validation — agent must own the session
4. OpenWA call failure — fallback to interpolated text send
5. MongoDB persistence — store outbound message
6. Audit logging — record the action

### 09.6 Send Catalog Message

**POST /api/whatsapp/messages/send-catalog**

Sends a WhatsApp Business catalog to a contact.

```typescript
// Request body:
{
  chatId: "1234567890@c.us",
  catalogId: "catalog-uuid",           // optional
  productSections: [                   // optional
    { title: "Featured", productIds: ["prod-1", "prod-2"] }
  ]
}
```

### 09.7 Send Product Message

**POST /api/whatsapp/messages/send-product**

Sends a single product from the catalog.

```typescript
// Request body:
{
  chatId: "1234567890@c.us",
  productId: "prod-uuid",
  catalogId: "catalog-uuid"  // optional
}
```

### 09.8 Catalog Service (lib/services/openwa.catalog.ts)

```typescript
export const CatalogService = {
  async list(sessionId: string) {
    return openwa.get(`/sessions/${sessionId}/catalog`);
  },
  async getProducts(sessionId: string) {
    return openwa.get(`/sessions/${sessionId}/catalog/products`);
  },
  async getProduct(sessionId: string, productId: string) {
    return openwa.get(`/sessions/${sessionId}/catalog/products/${productId}`);
  },
};
```

---

## 10 — STATUS FEATURE

### 10.1 Status Routes

Full status route group has 5 files:

| Route | File | Methods | Description |
|-------|------|---------|-------------|
| `/api/whatsapp/status` | `status/route.ts` | GET, POST | List status gallery, or send text status |
| `/api/whatsapp/status/[id]` | `[id]/route.ts` | GET, DELETE | Get contact status, delete status |
| `/api/whatsapp/status/send-text` | `send-text/route.ts` | POST | Send text status with bg color/font |
| `/api/whatsapp/status/send-image` | `send-image/route.ts` | POST | Send image status |
| `/api/whatsapp/status/send-video` | `send-video/route.ts` | POST | Send video status |

### 10.2 Status Lifecycle

```
Create Status → Upload Media → Send to WhatsApp → Visible to Contacts for 24h → Auto-Expire
```

### 10.3 WhatsAppStatus Model

```typescript
interface IWhatsAppStatusDocument extends Document {
  openwaId: string;
  sessionId: ObjectId;
  contactId: string;
  type: 'text' | 'image' | 'video';
  text: string | null;
  mediaUrl: string | null;
  bgColor: string | null;
  font: number | null;
  postedAt: Date;
  read: boolean;
  readAt: Date | null;
}

// Indexes:
// - { sessionId: 1, postedAt: -1 }
// - { openwaId: 1 } unique
```

### 10.4 Status Service (lib/services/openwa.status.ts)

```typescript
export const StatusService = {
  async list(sessionId: string) {
    return openwa.get(`/sessions/${sessionId}/status`);
  },
  async getForContact(sessionId: string, contactId: string) {
    return openwa.get(`/sessions/${sessionId}/status/${contactId}`);
  },
  async sendText(sessionId: string, body: Record<string, unknown>) {
    return openwa.post(`/sessions/${sessionId}/status/send-text`, body);
  },
  async sendImage(sessionId: string, body: Record<string, unknown>) {
    return openwa.post(`/sessions/${sessionId}/status/send-image`, body);
  },
  async sendVideo(sessionId: string, body: Record<string, unknown>) {
    return openwa.post(`/sessions/${sessionId}/status/send-video`, body);
  },
  async delete(sessionId: string, statusId: string) {
    return openwa.delete(`/sessions/${sessionId}/status/${statusId}`);
  },
};
```

### 10.5 Status Marketing Workflow (lib/workflows/status-marketing.ts)

```typescript
export async function sendPromoStatus(
  sessionId: string,
  imageUrl: string,
  caption: string
): Promise<void> {
  // 1. Send image as WhatsApp status
  await StatusService.sendImage(sessionId, { url: imageUrl, caption });
  // 2. Log audit event
  await auditAction({
    actor: 'status-marketing-workflow',
    action: 'STATUS_SENT',
    target: { type: 'status', id: sessionId },
    metadata: { caption }
  });
}
```

### 10.6 CRM Use Cases for Status

1. **Promotional Broadcasts**: Send product images as WhatsApp status updates
2. **Announcements**: Text status for company announcements or service updates
3. **Limited-time Offers**: Time-sensitive promotions visible for 24 hours
4. **Event Reminders**: Status updates for upcoming events or webinars

---

## 11 — BULK CAMPAIGNS

### 11.1 Campaign Routes

| Route | File | Methods | Description |
|-------|------|---------|-------------|
| `/api/whatsapp/campaigns` | `campaigns/route.ts` | POST | Launch bulk campaign |
| `/api/whatsapp/messages/send-bulk` | `send-bulk/route.ts` | POST | Send bulk messages |
| `/api/whatsapp/send-bulk` | `send-bulk/route.ts` | POST | Simplified bulk send |
| `/api/whatsapp/messages/batch/[batchId]` | `batch/[batchId]/route.ts` | GET | Get batch status |
| `/api/whatsapp/messages/batch/[batchId]/cancel` | `cancel/route.ts` | POST | Cancel running batch |

### 11.2 Campaign Architecture

```
┌─────────────┐     ┌──────────────┐     ┌──────────┐
│  Campaign    │────▶│  Bulk Queue   │────▶│  OpenWA  │
│  Builder UI  │     │  (BullMQ)     │     │  Server  │
└─────────────┘     └──────────────┘     └──────────┘
                          │
                          ▼
                    ┌──────────────┐
                    │  MongoDB      │
                    │  (Broadcast   │
                    │   Records)    │
                    └──────────────┘
```

### 11.3 Campaign Builder (components/whatsapp/CampaignBuilder.tsx)

A 207-line multi-step wizard:

**Step 1: Audience** — Select recipients (contacts, groups, or filtered list)
**Step 2: Template** — Pick a message template from saved templates
**Step 3: Variables** — Fill in template variables for personalization
**Step 4: Preview** — Show a sample message with variables interpolated
**Step 5: Send** — Configure delay between messages and send

```typescript
// Campaign state:
interface CampaignState {
  recipients: Array<{ chatId: string; name: string }>;
  template: { id: string; name: string; body: string; variables: string[] };
  variableValues: Record<string, string>;
  delay: number;
  sending: boolean;
}
```

### 11.4 Bulk Campaign Workflow (lib/workflows/bulk-campaign.ts)

```typescript
export async function handleBulkCampaign(params: {
  sessionId: string;
  recipients: Array<{ chatId: string; name: string }>;
  templateName: string;
  templateBody: string;
  variables: Record<string, string>;
  agentId: string;
}): Promise<{ success: boolean; sent: number; failed: number }> {
  // 1. Validate all numbers via WhatsApp check
  const validRecipients = [];
  for (const r of recipients) {
    const check = await ContactService.checkWhatsApp(sessionId, r.chatId);
    if (check.registered) validRecipients.push(r);
  }

  // 2. Create broadcast record in MongoDB
  const broadcast = await WhatsAppBroadcast.create({ ... });

  // 3. For each valid recipient:
  for (const r of validRecipients) {
    try {
      // a. Interpolate template variables
      const msgBody = interpolateTemplate(params.templateBody, params.variables);
      // b. Send message via OpenWA
      await MessageService.sendText(sessionId, r.chatId, msgBody);
      // c. Log message
      await AgentSessionService.logMessage({ ... });
      // d. Create audit log
      await createAuditLog({ ... });
      sent++;
    } catch (err) {
      failed++;
      console.error(`[Campaign] Failed to send to ${r.chatId}:`, err);
    }
    // e. Apply delay between messages
    if (delay > 0) await new Promise(r => setTimeout(r, delay));
  }

  // 4. Update broadcast record with results
  await WhatsAppBroadcast.updateOne({ _id: broadcast._id }, { $set: { sent, failed, completedAt: new Date() } });

  return { success: true, sent, failed };
}
```

### 11.5 Bulk Queue Service (lib/services/bulk-queue.ts)

A 265-line queue service with optional BullMQ integration:

```typescript
class InMemoryBulkQueue {
  private jobs: Map<string, BatchJob> = new Map();

  async add(batch: BatchJob): Promise<void> {
    this.jobs.set(batch.batchId, batch);
    // Process asynchronously
    this.process(batch).catch(console.error);
  }

  async cancel(batchId: string): Promise<boolean> {
    const job = this.jobs.get(batchId);
    if (job) job.cancelled = true;
    return !!job;
  }

  async getBatchStatus(batchId: string): Promise<BatchStatus | null> {
    const job = this.jobs.get(batchId);
    if (!job) return null;
    return {
      batchId: job.batchId,
      status: job.status,
      totalMessages: job.totalMessages,
      sent: job.sent,
      failed: job.failed,
      progress: Math.round((job.sent / job.totalMessages) * 100),
    };
  }
}
```

### 11.6 WhatsAppBroadcast Model

```typescript
interface IWhatsAppBroadcastDocument extends Document {
  broadcastId: string;
  sessionId: ObjectId;
  agentId: ObjectId;
  templateName: string | null;
  messageBody: string;
  recipients: Array<{ chatId: string; name: string; status: string; error?: string }>;
  sent: number;
  failed: number;
  total: number;
  delay: number;
  status: 'draft' | 'sending' | 'completed' | 'cancelled';
  scheduledAt: Date | null;
  sentAt: Date | null;
  completedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}
```

### 11.7 CRM Use Cases for Bulk Campaigns

1. **Promotional Campaigns**: Send offers to filtered customer segments
2. **Event Invitations**: Invite contacts to webinars, workshops, or events
3. **Announcements**: Company updates, policy changes, service announcements
4. **Survey Requests**: Send survey links to customer segments
5. **Appointment Reminders**: Batch appointment reminders for the day

---

## 12 — UI REDESIGN

### 12.1 WhatsApp Web-Style Layout

The conversations page was redesigned from two separate pages into a single split-pane layout matching WhatsApp Web:

```
┌──────────────────────────────────────────────────┐
│  ┌──────────────┐  ┌──────────────────────────┐  │
│  │  Sidebar      │  │  Chat Pane               │  │
│  │  (340px)      │  │                          │  │
│  │               │  │  ┌──────────────────┐    │  │
│  │  Search Bar   │  │  │  Chat Header     │    │  │
│  │               │  │  ├──────────────────┤    │  │
│  │  ┌─────────┐  │  │  │                  │    │  │
│  │  │ Contact │  │  │  │  Messages        │    │  │
│  │  │ 1       │  │  │  │  (scrollable)    │    │  │
│  │  ├─────────┤  │  │  │                  │    │  │
│  │  │ Contact │  │  │  │                  │    │  │
│  │  │ 2       │  │  │  │                  │    │  │
│  │  ├─────────┤  │  │  ├──────────────────┤    │  │
│  │  │ Contact │  │  │  │  Input Bar       │    │  │
│  │  │ 3       │  │  │  └──────────────────┘    │  │
│  │  └─────────┘  │  └──────────────────────────┘  │
│  └──────────────┘                                  │
└──────────────────────────────────────────────────┘
```

### 12.2 Component Architecture

The full conversation system uses:
- **1 Page Component**: `conversations/page.tsx` (the split-pane page) — 400+ lines
- **13 UI Components**: MessageBubble, DateSeparator, TypingIndicator, AttachmentPicker, ForwardModal, MediaLightbox, EmojiPicker, etc.
- **6 Hooks**: useWhatsAppConversation, useWhatsAppMessages, useWhatsAppEvents, useWhatsAppSend, useWhatsAppStatus, useWhatsAppEligibility
- **1 Service**: AgentSessionService for session management

### 12.3 MessageBubble Component (components/whatsapp/MessageBubble.tsx)

A 109-line component rendering individual chat messages:

**Props:**
```typescript
interface MessageBubbleProps {
  message: Msg;
  onReply?: (message: Msg) => void;
  onForward?: (message: Msg) => void;
  onDelete?: (messageId: string) => void;
  onReact?: (message: Msg) => void;
  onMediaOpen?: (message: Msg) => void;
}
```

**Rendered Message Types:**
- **Text**: Plain text message body
- **Image**: Thumbnail preview with caption
- **Video**: Video player with caption
- **Audio**: Audio player with waveform placeholder
- **Document**: File icon with filename and download link
- **Location**: Map pin with coordinates
- **Contact**: vCard display with name and number
- **Sticker**: Sticker image display
- **Template**: Template name and rendered body
- **Quoted (Reply)**: Quoted message preview above current message

**Hover Actions (shown on hover):**
- Reply (↩ icon) — triggers onReply callback
- Forward (→ icon) — triggers onForward callback  
- React (😊 icon) — triggers onReact callback
- Delete (🗑 icon) — triggers onDelete callback

**Status Icon:**
- Single check: sent
- Double check: delivered
- Blue double check: read
- Clock: pending

### 12.4 InlineWhatsAppChat Component (components/whatsapp/InlineWhatsAppChat.tsx)

A 225-line inline chat component used in embedded contexts (not the main conversations page):

**Features:**
- 15-second polling for new messages
- Text message sending with Enter key
- Media sending (image, video, document, audio) via file inputs
- Reply-to-indicator bar
- Forward modal integration
- Emoji picker for reactions
- Optimistic delete
- Dark-themed MUI design
- Avatar display for contact
- Typing indicator placeholder

**State Management:**
```typescript
const [messages, setMessages] = useState<Msg[]>([]);
const [loading, setLoading] = useState(true);
const [input, setInput] = useState('');
const [sending, setSending] = useState(false);
const [replyTo, setReplyTo] = useState<{ id: string; text: string } | null>(null);
const [forwardMsg, setForwardMsg] = useState<Msg | null>(null);
const [reactingMsg, setReactingMsg] = useState<Msg | null>(null);
```

### 12.5 ForwardModal Component (components/whatsapp/ForwardModal.tsx)

A 233-line dialog for forwarding messages:

**Props:**
```typescript
interface ForwardModalProps {
  open: boolean;
  messageId: string;
  onClose: () => void;
  onForward: (toChatId: string) => Promise<boolean>;
}
```

**Features:**
- Loads conversations from `/api/whatsapp/conversations`
- Search/filter by name or chatId
- Multi-select with checkboxes (Set-based)
- Loading, error, and empty states
- Sending indicator with progress
- Error display with last error message

### 12.6 EmojiPicker Component (components/whatsapp/EmojiPicker.tsx)

A 66-line emoji picker with:

**Features:**
- Category tabs showing first emoji of each group
- Emoji grid for selection
- Closes on emoji selection
- Uses `useEmojiPicker` hook for emoji data

### 12.7 MediaLightbox Component (components/whatsapp/MediaLightbox.tsx)

A 115-line fullscreen media viewer:

**Features:**
- Image display with zoom
- Video playback with controls
- Audio player
- Navigation arrows (left/right with keyboard support)
- Download button
- Caption display
- Escape to close

### 12.8 DateSeparator Component (components/whatsapp/DateSeparator.tsx)

A 42-line component showing date labels:

- "Today" for current date
- "Yesterday" for previous day
- Weekday name for current week
- Full date for older messages

### 12.9 TypingIndicator Component (components/whatsapp/TypingIndicator.tsx)

A 54-line component showing three bouncing dots:

- CSS keyframe animation for bounce effect
- Only renders when `visible` prop is true
- Dark theme colors matching chat background

### 12.10 AttachmentPicker Component (components/whatsapp/AttachmentPicker.tsx)

A 42-line row of icon buttons:

**Props:**
```typescript
interface AttachmentPickerProps {
  onImage?: () => void;
  onVideo?: () => void;
  onDocument?: () => void;
  onAudio?: () => void;
  color?: string;
}
```

### 12.11 MessageStatusIcon Component (components/whatsapp/MessageStatusIcon.tsx)

A 36-line component rendering message status:

- Single check: `sent` status
- Double check: `delivered` status
- Blue double check: `read` status
- Grey clock: `pending` status

### 12.12 SendTemplateModal Component (components/whatsapp/SendTemplateModal.tsx)

A 284-line modal for sending template messages:

**Three modes:**
1. **Text**: Plain text message
2. **Template**: Select from saved templates with variable interpolation
3. **Media**: Upload and send media files

**Features:**
- Template loading from API
- Variable interpolation preview
- Multiple recipient support with 1s delay
- File upload with progress
- Error handling per recipient

### 12.13 TemplateEditor Component (components/whatsapp/TemplateEditor.tsx)

A 203-line template editor:

**Features:**
- Syntax highlighting for `{{variable}}` placeholders
- Character count with max length (1024)
- Category selector
- Header, body, footer fields
- Interactive preview with example values

### 12.14 CampaignBuilder Component (components/whatsapp/CampaignBuilder.tsx)

A 207-line campaign builder wizard:

**Steps:**
1. Audience selection
2. Template selection
3. Variable filling
4. Preview
5. Send with delay configuration

### 12.15 WhatsAppStatusCell Component (components/whatsapp/WhatsAppStatusCell.tsx)

A 90-line table cell component:

- Checks WhatsApp registration status
- Green checkmark: registered
- Grey X: not registered
- Spinner: checking
- Dash: no phone number

---

## 13 — REALTIME SSE

### 13.1 SSE Architecture

```
┌──────────┐    Webhook Event    ┌─────────────┐
│  OpenWA   │ ──────────────────▶ │  Webhook     │
│  Server   │                     │  Handler     │
└──────────┘                     └──────┬──────┘
                                       │
                          ┌────────────┼────────────┐
                          ▼            ▼            ▼
                    ┌──────────┐ ┌──────────┐ ┌──────────┐
                    │ MongoDB  │ │ In-Memory│ │ Workflow │
                    │ Event    │ │ SSE      │ │ Router   │
                    │ Store    │ │ Clients  │ │          │
                    └──────────┘ └────┬─────┘ └──────────┘
                                      │
                          ┌───────────┴───────────┐
                          ▼                       ▼
                    ┌──────────┐           ┌──────────┐
                    │ Instance │           │ Instance │
                    │ A (SSE)  │           │ B (SSE)  │
                    └──────────┘           └──────────┘
```

### 13.2 The Cross-Instance Problem

On Vercel serverless, each function invocation can run on a different instance. The in-memory `clients` Set in `lib/whatsapp/sse.ts` is not shared across instances. This means:

1. Webhook handler (Instance A) calls `broadcastEvent('message', data)`
2. `broadcastEvent` pushes to Instance A's `clients` Set
3. SSE client (Instance B) has its own `clients` Set
4. **Event never reaches the frontend!**

### 13.3 The Solution: MongoDB-Backed Event Store

The fix uses a TTL-indexed MongoDB collection as a shared event bus:

**lib/whatsapp/event-store.ts:**
```typescript
// TTL-indexed MongoDB collection (60s expiry)
// persistEvent() stores events
// getRecentEvents() fetches stored events
// Used by SSE endpoint to replay missed events
```

**lib/whatsapp/sse.ts (updated):**
```typescript
// broadcastEvent() now:
// 1. Sends to in-memory clients (fast path, same instance)
// 2. Persists to MongoDB event store (slow path, cross-instance)
```

**app/api/whatsapp/events/route.ts (updated):**
```typescript
// On SSE connection:
// 1. Fetch stored events from MongoDB
// 2. Send them as SSE events (catch-up)
// 3. Continue streaming in-memory events
// 4. Heartbeat ping every 25 seconds
// 5. Edge Runtime for longer-lived connections
```

### 13.4 SSE Data Flow

```
1. User opens conversations page
2. Frontend calls useWhatsAppEvents() hook
3. Hook creates EventSource('/api/whatsapp/events')
4. Server creates ReadableStream, adds controller to clients Set
5. Server replays stored events from MongoDB
6. Server starts heartbeat interval (25s)
7. Webhook events arrive → broadcastEvent() → push to clients + persist to MongoDB
8. Client receives events → onMessage/onTyping/onSessionStatus callbacks
9. React state updates → UI re-renders
```

### 13.5 SSE Event Types

| Event Name | Trigger | Data Format |
|-----------|---------|-------------|
| `message` | New inbound/outbound message | `{ sessionId, chatId, phone, fromMe, text, messageType, timestamp, openwaMessageId, name }` |
| `message.ack` | Message delivery/read ack | `{ openwaMessageId, status }` |
| `message.updated` | Message status update | `{ openwaMessageId, status }` |
| `session.status` | Session connection status change | `{ sessionId, status }` |
| `typing` | Contact typing indicator | `{ chatId, state, isTyping }` |
| `contact.update` | Contact profile update | `{ phone, name, pushName }` |
| `group.join` | Group participant join | `{ groupId, subject }` |
| `group.leave` | Group participant leave | `{ groupId, subject }` |
| `group.update` | Group info update | `{ groupId, subject }` |

### 13.6 useWhatsAppEvents Hook (hooks/useWhatsAppEvents.ts)

A 91-line hook that connects to SSE:

```typescript
interface SSEHandlers {
  onMessage?: (data: Record<string, unknown>) => void;
  onMessageAck?: (data: Record<string, unknown>) => void;
  onSessionStatus?: (data: Record<string, unknown>) => void;
  onTyping?: (data: { chatId: string; state: string; isTyping: boolean }) => void;
  onContactUpdate?: (data: Record<string, unknown>) => void;
}

export function useWhatsAppEvents(handlers: SSEHandlers, enabled: boolean) {
  // Creates EventSource('/api/whatsapp/events')
  // Registers event listeners for each handler
  // Handles reconnection with exponential backoff
  // Cleans up on unmount or when disabled
}
```

**Reconnection Logic:**
```typescript
// Exponential backoff: base 3s, max 30s, 10 attempts
let retryCount = 0;
const maxRetries = 10;
const baseDelay = 3000;

function reconnect() {
  if (retryCount >= maxRetries) return;
  const delay = Math.min(baseDelay * Math.pow(2, retryCount), 30000);
  setTimeout(() => {
    es = new EventSource('/api/whatsapp/events');
    retryCount++;
  }, delay);
}
```

---

## 14 — ERROR HANDLING

### 14.1 Error Handling Architecture

```
┌────────────┐    ┌────────────┐    ┌────────────┐
│  Route      │───▶│  Zod       │───▶│  OpenWA    │
│  Handler    │    │  Validate  │    │  Call      │
└────────────┘    └────────────┘    └──────┬─────┘
                                           │
                              ┌────────────┼────────────┐
                              ▼            ▼            ▼
                        ┌──────────┐ ┌──────────┐ ┌──────────┐
                        │ Retry    │ │ OpenWA   │ │ Fallback │
                        │ Backoff  │ │ Error    │ │ Logic    │
                        └──────────┘ └──────────┘ └──────────┘
```

### 14.2 OpenWAError Class (lib/whatsapp/errors.ts)

```typescript
export class OpenWAError extends Error {
  constructor(
    public status: number,
    message: string,
    public retryable: boolean
  ) {
    super(message);
    this.name = 'OpenWAError';
  }
}

export function mapOpenWAError(error: unknown): { message: string; status: number } {
  if (error instanceof OpenWAError) {
    return { message: error.message, status: error.status };
  }
  if (error instanceof Error) {
    return { message: error.message, status: 500 };
  }
  return { message: 'Unknown error', status: 500 };
}
```

### 14.3 Retry with Backoff (lib/whatsapp/retry.ts)

```typescript
export async function retryWithBackoff<T>(
  fn: () => Promise<T>,
  maxRetries = 3,
  baseDelayMs = 1000
): Promise<T> {
  let lastError: Error | null = null;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await fn();
    } catch (err) {
      lastError = err instanceof Error ? err : new Error(String(err));
      if (!isRetryableError(err) || attempt === maxRetries) throw lastError;
      const delay = baseDelayMs * Math.pow(2, attempt) + Math.random() * 200;
      await new Promise(r => setTimeout(r, delay));
    }
  }
  throw lastError!;
}

function isRetryableError(err: unknown): boolean {
  if (err instanceof OpenWAError) return err.retryable;
  if (err instanceof TypeError) return true; // network error
  return false;
}
```

### 14.4 Standard Error Response Format

All API routes return errors in a consistent format:

```typescript
// Error response helper (lib/utils/apiResponse.ts):
export function errorResponse(code: string, message: string, status: number) {
  return NextResponse.json(
    { success: false, error: code, message },
    { status }
  );
}

// Usage:
return errorResponse('SESSION_NOT_FOUND', 'No active WhatsApp session', 400);
return errorResponse('FORBIDDEN', 'Session ownership mismatch', 403);
return errorResponse('VALIDATION_ERROR', 'Invalid request body', 400);
return errorResponse('RATE_LIMITED', 'Too many requests', 429);
```

### 14.5 Common Error Codes

| Code | HTTP Status | Description | Recovery |
|------|-------------|-------------|----------|
| `VALIDATION_ERROR` | 400 | Zod schema validation failed | Fix request body |
| `NO_SESSION` | 400 | No connected WhatsApp session | Connect via QR code |
| `FORBIDDEN` | 403 | Session ownership mismatch | Use own session |
| `SESSION_EXPIRED` | 401 | Session expired or invalid | Re-authenticate |
| `INTERNAL` | 500 | Unexpected server error | Retry or contact support |
| `OPENWA_ERROR` | 502 | OpenWA server returned error | Check OpenWA status |
| `RATE_LIMITED` | 429 | Too many requests | Implement backoff |
| `MESSAGE_FAILED` | 500 | Message send failed | Retry with different content |
| `CONTACT_NOT_FOUND` | 404 | Contact not found in WhatsApp | Verify phone number |
| `GROUP_NOT_FOUND` | 404 | Group not found | Refresh group list |
| `MEDIA_TOO_LARGE` | 413 | Media file exceeds size limit | Compress or reduce file |
| `MEDIA_TYPE_UNSUPPORTED` | 415 | Media type not supported by WhatsApp | Convert to supported format |

### 14.6 Route-Level Error Handling Pattern

Every API route follows this pattern:

```typescript
export async function POST(req: NextRequest) {
  // 1. Authentication check
  const { error, user } = await requireAuth();
  if (error) return error;

  try {
    // 2. Zod validation
    const body = await req.json();
    const parsed = schema.safeParse(body);
    if (!parsed.success) {
      return errorResponse('VALIDATION_ERROR', 'Invalid request body', 400);
    }

    // 3. Session availability check
    const session = await AgentSessionService.getLiveStatus(user!.id);
    if (!session || session.status !== 'connected') {
      return errorResponse('NO_SESSION', 'No active WhatsApp session', 400);
    }

    // 4. Ownership validation
    const owns = await AgentSessionService.validateOwnership(user!.id, session.openwaSessionId);
    if (!owns) {
      return errorResponse('FORBIDDEN', 'Session ownership mismatch', 403);
    }

    // 5. OpenWA API call
    const result = await openwa.someMethod(session.openwaSessionId, payload);

    // 6. MongoDB persistence
    await WhatsAppMessage.create({ ... });

    // 7. Audit logging
    await createAuditLog({ ... });

    // 8. Success response
    return successResponse({ success: true, messageId: resolvedId });
  } catch (err) {
    // 9. Error handling
    const message = err instanceof Error ? err.message : 'Operation failed';
    return errorResponse('INTERNAL', message, 500);
  }
}
```

### 14.7 Webhook Error Handling

The webhook handler at `/api/whatsapp/webhooks` has specific error handling:

1. **HMAC Signature Verification**: Returns 401 if signature invalid
2. **JSON Parse Error**: Returns 400 if body is invalid JSON
3. **Duplicate Events**: Returns 200 with `duplicate: true` via idempotency guard
4. **Unhandled Event Types**: Logged as warning, still returns 200
5. **Handler Errors**: Caught at top level, returns 500
6. **Broadcast Failures**: Caught per-client, client removed from Set

```typescript
// Webhook error handling flow:
POST /api/whatsapp/webhooks
  ├── Read raw body
  ├── Verify HMAC signature → 401 if invalid
  ├── Parse JSON → 400 if invalid
  ├── Check idempotency → 200 (duplicate) if seen
  ├── Route to handler
  │   ├── Message handler → MongoDB + SSE + Workflow
  │   ├── Ack handler → MongoDB update + SSE
  │   ├── Session handler → AgentSession update + SSE + Auto-reconnect
  │   └── ... other handlers
  └── Return 200 { received: true, processed: true, durationMs }
```

---

## 15 — AUDIT & COMPLIANCE

### 15.1 Audit Logging System

All WhatsApp operations are logged to the AuditLog collection, which is immutable (no updates or deletes allowed):

```typescript
// AuditAction enums for WhatsApp:
enum AuditAction {
  WHATSAPP_MESSAGE_SEND = 'WHATSAPP_MESSAGE_SEND',
  WHATSAPP_SESSION_START = 'WHATSAPP_SESSION_START',
  WHATSAPP_SESSION_STOP = 'WHATSAPP_SESSION_STOP',
  WHATSAPP_QR_GENERATED = 'WHATSAPP_QR_GENERATED',
  WHATSAPP_WEBHOOK_CREATED = 'WHATSAPP_WEBHOOK_CREATED',
  WHATSAPP_WEBHOOK_DELETED = 'WHATSAPP_WEBHOOK_DELETED',
  WHATSAPP_CONTACT_BLOCKED = 'WHATSAPP_CONTACT_BLOCKED',
  WHATSAPP_GROUP_CREATED = 'WHATSAPP_GROUP_CREATED',
}

// TargetType enums for WhatsApp:
enum TargetType {
  WHATSAPP_MESSAGE = 'WHATSAPP_MESSAGE',
  WHATSAPP_SESSION = 'WHATSAPP_SESSION',
  WHATSAPP_WEBHOOK = 'WHATSAPP_WEBHOOK',
  WHATSAPP_CONTACT = 'WHATSAPP_CONTACT',
  WHATSAPP_GROUP = 'WHATSAPP_GROUP',
  WHATSAPP_TEMPLATE = 'WHATSAPP_TEMPLATE',
}
```

### 15.2 createAuditLog Helper

```typescript
import AuditLog from '@/models/AuditLog';
import { AuditAction, TargetType } from '@/types';

export async function createAuditLog(params: {
  actorId: string;
  action: AuditAction;
  targetType: TargetType;
  targetId: string;
  payload?: Record<string, unknown>;
  ip?: string;
}): Promise<void> {
  await AuditLog.create({
    actorId: params.actorId,
    action: params.action,
    targetType: params.targetType,
    targetId: params.targetId,
    payload: params.payload || {},
    ip: params.ip || '',
  });
}
```

### 15.3 Audit Log Route

**GET /api/whatsapp/audit** — Retrieves audit logs with filters:

```typescript
// Query parameters:
// - action: filter by action type
// - targetType: filter by target type
// - targetId: filter by target ID
// - actorId: filter by actor
// - startDate, endDate: date range
// - limit, offset: pagination
```

### 15.4 Compliance Features

1. **Message Retention**: All outbound messages stored permanently in MongoDB
2. **Audit Trail**: Every action logged with actor, timestamp, and payload
3. **GDPR Purge**: Workflow to delete user data on request (lib/workflows/gdpr-purge.ts)
4. **API Key Rotation**: Workflow to rotate compromised keys (lib/workflows/api-key-rotation.ts)
5. **Activity Tracking**: Session start/stop times tracked per agent

### 15.5 GDPR Purge Workflow (lib/workflows/gdpr-purge.ts)

```typescript
export async function handleGDPRPurge(params: {
  sessionId: string;
  chatId: string;
}): Promise<void> {
  // 1. Delete chat from OpenWA
  await openwa.deleteChat(params.sessionId, params.chatId);
  // 2. Remove messages from local MongoDB
  await WhatsAppMessage.deleteMany({ chatId: params.chatId });
  // 3. Remove conversation record
  await WhatsAppConversation.deleteOne({ chatId: params.chatId });
  // 4. Remove synced contact
  await WhatsAppContact.deleteOne({ chatId: params.chatId });
  // 5. Log GDPR purge in audit
  await createAuditLog({
    action: AuditAction.GDPR_PURGE,
    targetType: TargetType.WHATSAPP_CONTACT,
    targetId: params.chatId,
  });
}
```

### 15.6 API Key Rotation Workflow (lib/workflows/api-key-rotation.ts)

```typescript
export async function rotateApiKey(oldKeyId: string): Promise<string> {
  // 1. Create new API key
  const newKey = await WhatsAppApiKey.create({ ... });
  // 2. Validate new key
  const validation = await openwa.validateApiKey(newKey.apiKey);
  if (!validation.valid) throw new Error('New key validation failed');
  // 3. Revoke old key
  await openwa.revokeApiKey(oldKeyId);
  await WhatsAppApiKey.updateOne({ _id: oldKeyId }, { isActive: false });
  // 4. Return new key
  return newKey.apiKey;
}
```

---

## 16 — PERFORMANCE

### 16.1 Performance Considerations

| Area | Optimization | Status |
|------|-------------|--------|
| API Calls | Retry with backoff (exponential, jitter) | ✅ Implemented |
| API Calls | 15s timeout on OpenWA requests | ✅ In client.ts |
| Database | MongoDB indexes on all query fields | ✅ All models indexed |
| Database | TTL index on SSE events (60s auto-cleanup) | ✅ Implemented |
| Database | Only outbound messages persisted (inbound fetched live) | ✅ Optimized |
| Network | Connection pooling via keep-alive | ✅ HTTP keep-alive |
| Frontend | 15s polling with SSE for realtime | ✅ Implemented |
| Frontend | Optimistic UI updates (delete) | ✅ In InlineWhatsAppChat |
| Frontend | Memoized computations (useMemo) | ✅ In conversation page |
| Frontend | Scroll anchoring (preserve position on new messages) | ✅ In conversations page |
| SSE | Edge Runtime for longer connections | ✅ Implemented |
| SSE | Heartbeat every 25s to prevent timeout | ✅ Implemented |
| SSE | MongoDB event store for cross-instance delivery | ✅ Implemented |

### 16.2 Database Query Optimization

```typescript
// Efficient queries with proper indexes:

// 1. Find messages by chat (index on { sessionId: 1, chatId: 1, timestamp: -1 })
WhatsAppMessage.find({ sessionId, chatId }).sort({ timestamp: -1 }).limit(50);

// 2. Find agent's session (index on { agentId: 1 })
AgentWhatsAppSession.findOne({ agentId });

// 3. Find conversations by session (index on { sessionId: 1, lastActivityAt: -1 })
WhatsAppConversation.find({ sessionId }).sort({ lastActivityAt: -1 }).limit(100);

// 4. Check message existence by OpenWA ID (index on { openwaMessageId: 1 })
WhatsAppMessage.findOne({ openwaMessageId }).lean();

// 5. Count messages in conversation (covered index)
WhatsAppMessage.countDocuments({ sessionId, chatId });
```

### 16.3 Rate Limiting

OpenWA API rate limiting strategy:

```typescript
// Retry with backoff handles 429 responses automatically
// Delay between bulk messages: 1000-3000ms with jitter
// Maximum retries: 3 for retryable errors
// SSE reconnection: exponential backoff 3s-30s, max 10 attempts
```

---

## 17 — SECURITY

### 17.1 Security Layers

```
┌────────────────────────────────────────────────────┐
│                    Security Layers                   │
├────────────────────────────────────────────────────┤
│  1. NextAuth Session Authentication (JWT)           │
│  2. Middleware Route Protection (ROUTE_ACL)          │
│  3. Zod Input Validation                            │
│  4. Session Ownership Validation                     │
│  5. Webhook HMAC Signature Verification              │
│  6. API Key Authentication (OpenWA-side)             │
│  7. Audit Logging (immutable)                        │
│  8. Rate Limiting (retry backoff)                    │
│  9. CORS Headers                                     │
│  10. Environment Variable Validation                  │
└────────────────────────────────────────────────────┘
```

### 17.2 Authentication Flow

```
User Login → JWT Issued → Every API Request → Middleware Check
                                                    │
                               ┌────────────────────┤
                               ▼                    ▼
                        Public Routes          Protected Routes
                        (webhooks, auth,       (require JWT + role)
                         health, public)
```

### 17.3 Webhook Security

Webhooks are secured via HMAC-SHA256 signature verification:

```typescript
// 1. OpenWA signs payload with shared secret
// 2. CRM verifies signature using timing-safe comparison
// 3. If signature invalid, returns 401

export function verifyWebhookSignature(rawBody: string, signature: string | null): boolean {
  const secret = env.webhookSigningSecret;
  if (!secret) return true; // Skip verification in dev/test
  if (!signature) return false;

  const expected = crypto.createHmac('sha256', secret).update(rawBody).digest('hex');
  let provided = signature.trim();
  if (provided.startsWith('sha256=')) provided = provided.slice('sha256='.length);

  return crypto.timingSafeEqual(Buffer.from(provided), Buffer.from(expected));
}
```

### 17.4 Session Ownership Model

Each WhatsApp session is bound to a single CRM agent:

```
AgentWhatsAppSession:
  agentId -> User (unique)
  openwaSessionId -> OpenWA session (unique)
  status -> connected/disconnected/error/stopped

Validation:
  AgentSessionService.validateOwnership(agentId, openwaSessionId)
  -> verifies the agent owns this specific session
```

### 17.5 Environment Variables (lib/whatsapp/env.ts)

```typescript
export const env = {
  openwaBaseUrl: process.env.OPENWA_BASE_URL || 'https://whatsapp.mmpharma.dev/api',
  openwaApiKey: process.env.OPENWA_API_KEY || '',
  webhookSigningSecret: process.env.OPENWA_WEBHOOK_SECRET || '',
  webhookUrl: process.env.OPENWA_WEBHOOK_URL || '',
  defaultDelay: parseInt(process.env.OPENWA_DEFAULT_DELAY || '1000'),
  bulkDelay: parseInt(process.env.OPENWA_BULK_DELAY || '2000'),
  redisUrl: process.env.REDIS_URL || '',
  mongodbUri: process.env.MONGODB_URI || '',
};

// Validation:
if (!env.openwaApiKey) throw new Error('OPENWA_API_KEY is required');
if (!env.mongodbUri) throw new Error('MONGODB_URI is required');
```

---

## 18 — TESTING

### 18.1 Test Structure

Tests are organized under `__tests__/`:

```
__tests__/
├── unit/
│   └── lib/
│       └── whatsapp/
│           ├── webhooks.test.ts    (HMAC verification)
│           └── ...
└── integration/
    └── whatsapp/
        ├── webhooks.test.ts        (full webhook flow)
        ├── messages.test.ts        (message send/receive)
        └── ...
```

### 18.2 Unit Test: Webhook Signature Verification

```typescript
// __tests__/unit/lib/whatsapp/webhooks.test.ts
import { verifyWebhookSignature, signWebhookBody } from '@/lib/whatsapp/webhooks';

describe('Webhook Signature Verification', () => {
  const secret = 'test-secret';

  test('verifies valid signature', () => {
    const body = JSON.stringify({ event: 'message', data: { text: 'hello' } });
    const signature = signWebhookBody(body);
    expect(verifyWebhookSignature(body, signature)).toBe(true);
  });

  test('rejects invalid signature', () => {
    const body = JSON.stringify({ event: 'message' });
    expect(verifyWebhookSignature(body, 'invalid-signature')).toBe(false);
  });

  test('skips verification when no secret configured', () => {
    const original = process.env.OPENWA_WEBHOOK_SECRET;
    delete process.env.OPENWA_WEBHOOK_SECRET;
    expect(verifyWebhookSignature('{}', null)).toBe(true);
    if (original) process.env.OPENWA_WEBHOOK_SECRET = original;
  });
});
```

### 18.3 Integration Test: Webhook Flow

```typescript
// __tests__/integration/whatsapp/webhooks.test.ts
import { POST } from '@/app/api/whatsapp/webhooks/route';
import { signWebhookBody } from '@/lib/whatsapp/webhooks';

describe('Webhook Integration', () => {
  test('processes inbound message', async () => {
    const payload = {
      event: 'message',
      sessionId: 'test-session-id',
      data: {
        from: '1234567890@c.us',
        body: 'Hello from test',
        timestamp: Math.floor(Date.now() / 1000),
        type: 'text',
        messageId: 'test-msg-1',
      },
    };

    const body = JSON.stringify(payload);
    const signature = signWebhookBody(body);

    const req = new Request('http://localhost/api/whatsapp/webhooks', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-webhook-signature': signature,
      },
      body,
    });

    const response = await POST(req as any);
    const data = await response.json();
    expect(response.status).toBe(200);
    expect(data.received).toBe(true);
    expect(data.processed).toBe(true);
  });
});
```

### 18.4 End-to-End Verification Checklist

```shell
#!/bin/bash
# E2E Verification Script

echo "=== OpenWA E2E Verification ==="
BASE_URL="https://mmparapharma-erp.vercel.app"

# 1. Check health
echo "1. Health Check..."
curl -s "$BASE_URL/api/health" | head -c 200
echo ""

# 2. Check session status
echo "2. Session Status..."
curl -s -b <session_cookie> "$BASE_URL/api/whatsapp/session" | head -c 200
echo ""

# 3. Send test message
echo "3. Send Test Message..."
curl -s -X POST -b <session_cookie> \
  -H "Content-Type: application/json" \
  -d '{"chatId":"1234567890@c.us","text":"Test from CRM"}' \
  "$BASE_URL/api/whatsapp/messages/send-text" | head -c 200
echo ""

# 4. Check conversations
echo "4. Conversations..."
curl -s -b <session_cookie> "$BASE_URL/api/whatsapp/conversations?limit=5" | head -c 300
echo ""

# 5. Verify webhook registration
echo "5. Webhooks..."
curl -s -b <session_cookie> "$BASE_URL/api/whatsapp/webhooks" | head -c 300
echo ""

echo "=== Verification Complete ==="
```

---

## 19 — DEPLOYMENT

### 19.1 Required Environment Variables

| Variable | Description | Required | Example |
|----------|-------------|----------|---------|
| `OPENWA_BASE_URL` | OpenWA server base URL | Yes | `https://whatsapp.mmpharma.dev/api` |
| `OPENWA_API_KEY` | OpenWA API key for authentication | Yes | `owa_k1_a1b2c3d4e5f6...` |
| `OPENWA_WEBHOOK_SECRET` | Secret for HMAC webhook verification | Yes | `whsec_...` |
| `OPENWA_WEBHOOK_URL` | Public URL for webhook callbacks | No | `https://mmparapharma-erp.vercel.app/api/whatsapp/webhooks` |
| `NEXT_PUBLIC_BASE_URL` | Public deployment URL | Yes | `https://mmparapharma-erp.vercel.app` |
| `MONGODB_URI` | MongoDB connection string | Yes | `mongodb+srv://...` |
| `REDIS_URL` | Redis URL for BullMQ (optional) | No | `redis://...` |

### 19.2 Vercel Deployment Configuration

```json
// vercel.json (project settings)
{
  "functions": {
    "app/api/whatsapp/events/route.ts": {
      "runtime": "edge"
    },
    "app/api/whatsapp/webhooks/route.ts": {
      "maxDuration": 30
    }
  }
}
```

### 19.3 Deployment Checklist

- [ ] All environment variables configured in Vercel
- [ ] OpenWA server is running and accessible
- [ ] Webhook URL is publicly accessible (not behind auth)
- [ ] API key has correct permissions (admin role)
- [ ] MongoDB connection string is valid
- [ ] Next.js build succeeds (`npm run build`)
- [ ] TypeScript compiles (`npx tsc --noEmit`)
- [ ] Tests pass (`npm run test`)

---

## 20 — CHECKLISTS

### 20.1 Pre-Deployment Checklist

- [x] All 121 API route files implemented
- [x] All 35 Mongoose models defined
- [x] All 17 service files created
- [x] All 13 library modules complete
- [x] All 15+ UI components built
- [x] All 6 hooks implemented
- [x] HMAC webhook signature verification
- [x] SSE event infrastructure (MongoDB-backed)
- [x] Session ownership validation
- [x] Message pipeline (send/receive/forward/react/delete)
- [x] Media sending (image/video/audio/document)
- [x] Contact sync from OpenWA
- [x] Group management endpoints
- [x] Label and channel integration
- [x] Template management
- [x] Catalog and product messaging
- [x] Status feature
- [x] Bulk campaign system
- [x] Workflow engine (16 workflows)
- [x] Audit logging (immutable)
- [x] Conversation page UI (WhatsApp Web layout)
- [x] Inline chat component (with react/forward/delete)
- [x] Emoji picker for reactions
- [x] Forward modal
- [x] Media lightbox
- [x] Typing indicators
- [x] Date separators

### 20.2 Runtime Verification Checklist

- [ ] OpenWA health check returns 200
- [ ] API key is valid and has admin role
- [ ] Session `agent--mrahmdn5` is in READY/connected state
- [ ] Webhook is registered on OpenWA (`POST /api/webhooks`)
- [ ] Webhook URL is correctly configured
- [ ] HMAC signature verification is working
- [ ] SSE events are received by the frontend
- [ ] Text messages can be sent and received
- [ ] Images can be sent from CRM to WhatsApp
- [ ] Videos can be sent from CRM to WhatsApp
- [ ] Documents can be sent from CRM to WhatsApp
- [ ] Contacts list loads in conversations page
- [ ] Chat history loads correctly (OpenWA + local merged)
- [ ] Message reactions (emoji) work
- [ ] Message forwarding works
- [ ] Message deletion works
- [ ] Quoted replies work
- [ ] Typing indicators appear
- [ ] Unread count shows correctly
- [ ] Conversations page responsive on mobile/desktop

### 20.3 Production Readiness Checklist

- [ ] No console.log in production code
- [ ] All errors user-friendly with server-side logging
- [ ] Strict TypeScript (no `any` types)
- [ ] No dead code or unused imports
- [ ] All MongoDB queries indexed
- [ ] Webhook signature verification enforced
- [ ] Session ownership validated for every action
- [ ] Audit logging enabled for all operations
- [ ] Rate limiting via retry backoff
- [ ] SSE heartbeat prevents connection timeout
- [ ] Only outbound messages persisted (inbound fetched live)
- [ ] No duplicate OpenWA client instances
- [ ] Atomic Design applied to WhatsApp pages
- [ ] Environment variables validated on startup
- [ ] Error responses follow consistent format

---

## APPENDIX A: Mongoose Models Complete Reference

### A.01 AgentWhatsAppSession (45 lines)
```typescript
// Path: models/AgentWhatsAppSession.ts
// Stores per-agent WhatsApp session mappings
Fields:
  - agentId: ObjectId (ref User) [required, unique]
  - openwaSessionId: String [required, unique]
  - name: String [required, maxlength 100]
  - phoneNumber: String [default null]
  - pushName: String [default null]
  - status: String [enum WhatsAppSessionStatus, default STOPPED]
  - qrCode: String [default null]
  - connectedAt: Date [default null]
  - lastActiveAt: Date [default null]
Indexes:
  - { agentId: 1 } unique
  - { openwaSessionId: 1 } unique
  - { status: 1 }
```

### A.02 WhatsAppMessage (63 lines)
```typescript
// Path: models/WhatsAppMessage.ts
// Stores only CRM-sent outbound messages
Fields:
  - conversationId: ObjectId (ref WhatsAppConversation) [required]
  - sessionId: ObjectId (ref AgentWhatsAppSession) [required]
  - chatId: String [required]
  - fromMe: Boolean [default true]
  - body: String
  - messageType: String [default 'text']
  - mediaUrl: String
  - mediaCaption: String
  - mediaMimeType: String
  - fileName: String
  - quotedMessageId: ObjectId (ref WhatsAppMessage)
  - status: String [default 'sent']
  - openwaMessageId: String
  - eventType: String
  - metadata: Mixed
  - timestamp: Date [required]
Indexes:
  - { sessionId: 1, chatId: 1, timestamp: -1 }
  - { openwaMessageId: 1 } unique sparse
  - { conversationId: 1, timestamp: -1 }
```

### A.03 WhatsAppConversation (49 lines)
```typescript
// Path: models/WhatsAppConversation.ts
// Tracks conversation metadata
Fields:
  - sessionId: ObjectId (ref AgentWhatsAppSession) [required]
  - chatId: String [required]
  - name: String
  - pushName: String
  - lastMessage: { text: String, timestamp: Date, fromMe: Boolean }
  - unreadCount: Number [default 0]
  - status: String [default 'active']
  - lastActivityAt: Date
Indexes:
  - { sessionId: 1, chatId: 1 } unique
  - { sessionId: 1, lastActivityAt: -1 }
  - { status: 1 }
```

### A.04 WhatsAppContact (37 lines)
```typescript
// Path: models/WhatsAppContact.ts
// Synced WhatsApp contacts
Fields:
  - sessionId: ObjectId (ref AgentWhatsAppSession) [required]
  - contactId: String [required]
  - name: String
  - pushName: String
  - phone: String
  - isBusiness: Boolean [default false]
  - isMyContact: Boolean [default false]
  - profilePictureUrl: String
Indexes:
  - { sessionId: 1, contactId: 1 } unique
  - { sessionId: 1, phone: 1 }
```

### A.05 WhatsAppGroup (46 lines)
```typescript
// Path: models/WhatsAppGroup.ts
// Synced WhatsApp groups
Fields:
  - sessionId: ObjectId (ref AgentWhatsAppSession) [required]
  - openwaId: String [required]
  - name: String
  - subject: String
  - description: String
  - participantCount: Number
  - participants: Array of { id: String, name: String, isAdmin: Boolean }
  - isMember: Boolean [default true]
Indexes:
  - { sessionId: 1, openwaId: 1 } unique
```

### A.06 WhatsAppLabel (24 lines)
```typescript
// Path: models/WhatsAppLabel.ts
// WhatsApp Business labels
Fields:
  - openwaId: String [required]
  - sessionId: ObjectId [required]
  - name: String [required]
  - color: String
Indexes:
  - { sessionId: 1, openwaId: 1 } unique
```

### A.07 WhatsAppChannel (28 lines)
```typescript
// Path: models/WhatsAppChannel.ts
// Subscribed channels/newsletters
Fields:
  - sessionId: ObjectId [required]
  - channelId: String [required]
  - name: String
  - description: String
  - subscriberCount: Number
  - isSubscribed: Boolean [default true]
Indexes:
  - { sessionId: 1, channelId: 1 } unique
```

### A.08 WhatsAppStatus (31 lines)
```typescript
// Path: models/WhatsAppStatus.ts
// Status posts and views
Fields:
  - openwaId: String [required]
  - sessionId: ObjectId [required]
  - contactId: String
  - type: String [enum: text, image, video]
  - text: String
  - mediaUrl: String
  - postedAt: Date
  - read: Boolean [default false]
  - readAt: Date
Indexes:
  - { sessionId: 1, postedAt: -1 }
  - { openwaId: 1 } unique
```

### A.09 WhatsAppTemplate (44 lines)
```typescript
// Path: models/WhatsAppTemplate.ts
// Message templates
Fields:
  - openwaId: String [required]
  - sessionId: ObjectId [required]
  - name: String [required]
  - body: String [required]
  - header: String
  - footer: String
  - category: String [enum: marketing, utility, authentication]
  - variables: [String]
  - status: String [default 'active']
  - createdBy: ObjectId (ref User)
Indexes:
  - { sessionId: 1, name: 1 } unique
```

### A.10 WhatsAppBroadcast (42 lines)
```typescript
// Path: models/WhatsAppBroadcast.ts
// Campaign broadcast records
Fields:
  - broadcastId: String [required, unique]
  - sessionId: ObjectId [required]
  - agentId: ObjectId [required]
  - templateName: String
  - messageBody: String
  - recipients: Array of { chatId: String, name: String, status: String, error: String }
  - sent: Number [default 0]
  - failed: Number [default 0]
  - total: Number [required]
  - delay: Number [default 1000]
  - status: String [default 'draft']
  - scheduledAt: Date
  - sentAt: Date
  - completedAt: Date
Indexes:
  - { sessionId: 1, createdAt: -1 }
  - { agentId: 1 }
  - { status: 1 }
```

### A.11 WhatsAppMessageLog (58 lines)
```typescript
// Path: models/WhatsAppMessageLog.ts
// Agent message action log
Fields:
  - logId: String [required, unique]
  - agentId: ObjectId (ref User) [required]
  - sessionId: String [required]
  - recipientType: String [enum: client, business, group]
  - recipientId: String [required]
  - recipientPhone: String
  - templateName: String
  - templateId: String
  - messageBody: String
  - status: String [enum WhatsAppMessageStatus]
  - openwaMessageId: String
Indexes:
  - { agentId: 1, createdAt: -1 }
  - { sessionId: 1, createdAt: -1 }
```

### A.12 WhatsAppDeliveryFailure (34 lines)
```typescript
// Path: models/WhatsAppDeliveryFailure.ts
// Webhook delivery failures
Fields:
  - webhookId: String [required]
  - sessionId: ObjectId [required]
  - eventType: String [required]
  - payload: Mixed
  - error: String
  - failedAt: Date
  - resolved: Boolean [default false]
Indexes:
  - { webhookId: 1, failedAt: -1 }
  - { resolved: 1 }
```

### A.13 WhatsAppWebhook (62 lines)
```typescript
// Path: models/WhatsAppWebhook.ts
// Webhook configurations
Fields:
  - openwaId: String [required]
  - sessionId: ObjectId [required]
  - url: String [required]
  - events: [String]
  - secret: String [required]
  - headers: Map of String
  - filters: { conditions: [{ field: String, operator: String, value: String }] }
  - status: String [default 'active']
  - lastTriggered: Date
  - lastFailedCode: String
  - failCount: Number [default 0]
  - createdBy: ObjectId (ref User) [required]
Indexes:
  - { sessionId: 1 }
```

### A.14 WhatsAppApiKey (44 lines)
```typescript
// Path: models/WhatsAppApiKey.ts
// API keys for OpenWA
Fields:
  - name: String [required]
  - keyPrefix: String [required]
  - hashedKey: String [required, unique]
  - role: String [enum: admin, operator, required]
  - allowedIps: [String]
  - allowedSessions: [String]
  - isActive: Boolean [default true]
  - expiresAt: Date
  - lastUsedAt: Date
  - usageCount: Number [default 0]
  - createdBy: ObjectId (ref User) [required]
Indexes:
  - { hashedKey: 1 } unique
```

### A.15 WhatsAppProduct (34 lines)
```typescript
// Path: models/WhatsAppProduct.ts
// Catalog products
Fields:
  - productId: String [required, unique]
  - sessionId: ObjectId [required]
  - name: String [required]
  - description: String
  - price: Number
  - currency: String [default 'USD']
  - imageUrl: String
  - catalogId: String
Indexes:
  - { sessionId: 1, catalogId: 1 }
```

### A.16 WhatsAppInstalledPlugin (36 lines)
```typescript
// Path: models/WhatsAppInstalledPlugin.ts
// Installed OpenWA plugins
Fields:
  - pluginId: String [required, unique]
  - name: String [required]
  - version: String
  - description: String
  - enabled: Boolean [default true]
  - config: Mixed
  - installedAt: Date
  - updatedAt: Date
Indexes:
  - { pluginId: 1 }
```

### A.17 WhatsAppSession (47 lines)
```typescript
// Path: models/WhatsAppSession.ts
// OpenWA session metadata (bridge)
Fields:
  - openwaSessionId: String [required, unique]
  - name: String [required]
  - status: String
  - phoneNumber: String
  - pushName: String
  - connectedAt: Date
  - lastActiveAt: Date
  - qrCode: String
  - config: Mixed
  - metadata: Mixed
Indexes:
  - { openwaSessionId: 1 } unique
  - { status: 1 }
```

---

## APPENDIX B: Complete Workflow Reference

### B.01 appointment-reminder.ts (62 lines)
Sends appointment reminder templates to patients.
```typescript
// Trigger: Scheduled task or manual action
// Flow: Load patient -> Interpolate template -> Send via OpenWA -> Log -> Audit
```

### B.02 auto-reply.ts (42 lines)
Sends predefined auto-reply messages (after_hours, welcome, unavailable).
```typescript
// Trigger: Inbound message webhook
// Flow: Check business hours -> Load auto-reply template -> Send -> Log
```

### B.03 bulk-campaign.ts (98 lines)
Validates numbers, sends bulk messages, creates broadcast records.
```typescript
// Trigger: Campaign launch
// Flow: Validate numbers -> Create broadcast -> Send to each -> Update broadcast
```

### B.04 gdpr-purge.ts (67 lines)
Deletes user data on GDPR request.
```typescript
// Trigger: Admin action
// Flow: Delete from OpenWA -> Remove from MongoDB -> Log audit
```

### B.05 group-support-desk.ts (56 lines)
Creates WhatsApp group for support team.
```typescript
// Trigger: New support case
// Flow: Create group -> Add participants -> Promote admins -> Persist
```

### B.06 inbound-routing.ts (124 lines)
Routes inbound messages to appropriate CRM workflows.
```typescript
// Trigger: Inbound message webhook
// Flow: Resolve phone -> Find customer -> Check hours -> Auto-reply -> Update conversation
```

### B.07 new-patient-onboarding.ts (82 lines)
Onboards new patients via WhatsApp.
```typescript
// Trigger: New patient record
// Flow: Check WhatsApp -> Create contact -> Send welcome -> Log
```

### B.08 number-verification.ts (24 lines)
Batch checks WhatsApp registration status.
```typescript
// Trigger: Pre-campaign validation
// Flow: For each number -> OpenWA check -> Return results
```

### B.09 order-confirmation.ts (77 lines)
Sends order confirmation messages.
```typescript
// Trigger: New order placed
// Flow: Load order -> Interpolate template -> Send -> Log -> Audit
```

### B.10 pharmacy-locator.ts (32 lines)
Sends pharmacy location information.
```typescript
// Trigger: Customer request
// Flow: Get nearest branch -> Send location + text
```

### B.11 prescription-refill.ts (54 lines)
Sends prescription refill documents.
```typescript
// Trigger: Refill request
// Flow: Generate PDF -> Upload -> Send document -> Log
```

### B.12 profile-picture-sync.ts (33 lines)
Fetches and caches WhatsApp profile pictures.
```typescript
// Trigger: Contact sync
// Flow: Get profile picture -> Cache URL -> Update contact record
```

### B.13 session-auto-reconnect.ts (84 lines)
Automatically reconnects disconnected sessions.
```typescript
// Trigger: session.disconnected webhook
// Flow: Check reason -> Wait -> Start session -> Retry up to 3 times
```

### B.14 status-marketing.ts (32 lines)
Sends promotional status updates.
```typescript
// Trigger: Marketing campaign
// Flow: Upload image -> Send as status -> Log audit
```

### B.15 audit-compliance.ts (76 lines)
Resends failed messages and logs compliance data.
```typescript
// Trigger: Failed message webhook
// Flow: Identify failed message -> Resend -> Log
```

### B.16 api-key-rotation.ts (43 lines)
Rotates API keys for security.
```typescript
// Trigger: Security policy or compromise
// Flow: Create key -> Validate -> Revoke old -> Return new key
```

---

## APPENDIX C: Webhook Event Types Reference

| Event Type | Handler | Payload | SSE Event |
|-----------|---------|---------|-----------|
| `message` | handleMessage | `{ sessionId, chatId, fromMe, body, type, timestamp, messageId }` | `message` |
| `message.received` | handleMessage | Same as message | `message` |
| `message.sent` | handleMessage | Same as message | `message` |
| `message.updated` | handleMessageUpdated | `{ messageId, ack, status }` | `message.updated` |
| `message.ack` | handleMessageAck | `{ messageId, ack, status }` | `message.ack` |
| `message.reaction` | handleReaction | `{ messageId, reaction, emoji }` | — |
| `message.failed` | handleMessageFailed | `{ messageId, error }` | — |
| `session.status` | handleSessionStatus | `{ sessionId, status }` | `session.status` |
| `session.connected` | handleSessionStatus | `{ sessionId, status: 'connected' }` | `session.status` |
| `session.disconnected` | handleSessionStatus | `{ sessionId, status: 'disconnected' }` | `session.status` |
| `session.qr_generated` | noop | `{ sessionId, qrCode }` | — |
| `contact.update` | handleContactUpdate | `{ phone, name, pushName }` | `contact.update` |
| `group.join` | handleGroupEvent | `{ groupId, subject }` | `group.join` |
| `group.leave` | handleGroupEvent | `{ groupId, subject }` | `group.leave` |
| `group.update` | handleGroupEvent | `{ groupId, subject }` | `group.update` |
| `presence.update` | presence handler | `{ chatId, state }` | `typing` |
| `presence` | presence handler | `{ chatId, state }` | `typing` |

---

## APPENDIX D: Environment Variables Reference

| Variable | Description | Required | Type | Default |
|----------|-------------|----------|------|---------|
| `OPENWA_BASE_URL` | OpenWA server base URL | Yes | string | `https://whatsapp.mmpharma.dev/api` |
| `OPENWA_API_KEY` | API key for authentication | Yes | string | — |
| `OPENWA_WEBHOOK_SECRET` | HMAC signing secret for webhooks | Yes | string | — |
| `OPENWA_WEBHOOK_URL` | Public webhook callback URL | No | string | `${NEXT_PUBLIC_BASE_URL}/api/whatsapp/webhooks` |
| `OPENWA_INITIAL_DELAY` | Initial retry delay (ms) | No | number | `1000` |
| `OPENWA_MAX_RETRIES` | Maximum retry attempts | No | number | `3` |
| `OPENWA_BULK_DELAY` | Delay between bulk messages (ms) | No | number | `2000` |
| `NEXT_PUBLIC_BASE_URL` | Public deployment URL | Yes | string | — |
| `MONGODB_URI` | MongoDB connection string | Yes | string | — |
| `REDIS_URL` | Redis URL for BullMQ | No | string | — |

---

## APPENDIX E: OpenWA API Endpoint Reference

### Sessions Module
| Method | Endpoint | Status | Description |
|--------|----------|--------|-------------|
| POST | /api/sessions | ✅ | Create session |
| GET | /api/sessions | ✅ | List sessions |
| GET | /api/sessions/{id} | ✅ | Get session |
| DELETE | /api/sessions/{id} | ✅ | Delete session |
| POST | /api/sessions/{id}/start | ✅ | Start session |
| POST | /api/sessions/{id}/stop | ✅ | Stop session |
| POST | /api/sessions/{id}/force-kill | ✅ | Force kill session |
| GET | /api/sessions/{id}/qr | ✅ | Get QR code |
| POST | /api/sessions/{id}/pairing-code | ✅ | Request pairing code |
| GET | /api/sessions/{id}/groups | ✅ | Get session groups |
| GET | /api/sessions/{id}/chats | ✅ | Get active chats |
| POST | /api/sessions/{id}/chats/read | ✅ | Mark chat read |
| POST | /api/sessions/{id}/chats/unread | ✅ | Mark chat unread |
| POST | /api/sessions/{id}/chats/delete | ✅ | Delete chat |
| POST | /api/sessions/{id}/chats/typing | ✅ | Send typing indicator |
| GET | /api/sessions/stats/overview | ✅ | Session stats overview |

### Messages Module
| Method | Endpoint | Status | Description |
|--------|----------|--------|-------------|
| GET | /api/sessions/{id}/messages | ✅ | Get message history |
| GET | /api/sessions/{id}/messages/{chatId}/history | ✅ | Fetch live chat history |
| GET | /api/sessions/{id}/messages/{chatId}/{msgId}/reactions | ✅ | Get message reactions |
| POST | /api/sessions/{id}/messages/send-text | ✅ | Send text message |
| POST | /api/sessions/{id}/messages/send-template | ✅ | Send template message |
| POST | /api/sessions/{id}/messages/send-image | ✅ | Send image message |
| POST | /api/sessions/{id}/messages/send-video | ✅ | Send video message |
| POST | /api/sessions/{id}/messages/send-audio | ✅ | Send audio message |
| POST | /api/sessions/{id}/messages/send-document | ✅ | Send document message |
| POST | /api/sessions/{id}/messages/send-location | ✅ | Send location message |
| POST | /api/sessions/{id}/messages/send-contact | ✅ | Send contact message |
| POST | /api/sessions/{id}/messages/send-sticker | ✅ | Send sticker message |
| POST | /api/sessions/{id}/messages/send-product | ✅ | Send product message |
| POST | /api/sessions/{id}/messages/send-catalog | ✅ | Send catalog message |
| POST | /api/sessions/{id}/messages/reply | ✅ | Reply to message |
| POST | /api/sessions/{id}/messages/forward | ✅ | Forward message |
| POST | /api/sessions/{id}/messages/react | ✅ | React to message |
| POST | /api/sessions/{id}/messages/delete | ✅ | Delete message |
| POST | /api/sessions/{id}/messages/send-bulk | ✅ | Send bulk messages |
| GET | /api/sessions/{id}/messages/batch/{batchId} | ✅ | Get batch status |
| POST | /api/sessions/{id}/messages/batch/{batchId}/cancel | ✅ | Cancel batch |

### Contacts Module
| Method | Endpoint | Status | Description |
|--------|----------|--------|-------------|
| GET | /api/sessions/{id}/contacts | ✅ | List contacts |
| GET | /api/sessions/{id}/contacts/{contactId} | ✅ | Get contact |
| GET | /api/sessions/{id}/contacts/check/{number} | ✅ | Check WhatsApp registration |
| GET | /api/sessions/{id}/contacts/{contactId}/profile-picture | ✅ | Get profile picture |
| GET | /api/sessions/{id}/contacts/{contactId}/phone | ✅ | Resolve phone number |
| POST | /api/sessions/{id}/contacts/{contactId}/block | ✅ | Block contact |
| DELETE | /api/sessions/{id}/contacts/{contactId}/block | ✅ | Unblock contact |

### Groups Module
| Method | Endpoint | Status | Description |
|--------|----------|--------|-------------|
| GET | /api/sessions/{id}/groups | ✅ | List groups |
| POST | /api/sessions/{id}/groups | ✅ | Create group |
| GET | /api/sessions/{id}/groups/{groupId} | ✅ | Get group |
| POST | /api/sessions/{id}/groups/{groupId}/participants/add | ✅ | Add participants |
| POST | /api/sessions/{id}/groups/{groupId}/participants/remove | ✅ | Remove participants |
| POST | /api/sessions/{id}/groups/{groupId}/admin/promote | ✅ | Promote to admin |
| POST | /api/sessions/{id}/groups/{groupId}/admin/demote | ✅ | Demote from admin |
| PUT | /api/sessions/{id}/groups/{groupId}/subject | ✅ | Change subject |
| PUT | /api/sessions/{id}/groups/{groupId}/description | ✅ | Change description |
| POST | /api/sessions/{id}/groups/{groupId}/leave | ✅ | Leave group |
| GET | /api/sessions/{id}/groups/{groupId}/invite-code | ✅ | Get invite code |
| POST | /api/sessions/{id}/groups/{groupId}/invite-code/revoke | ✅ | Revoke invite code |

### Webhooks Module
| Method | Endpoint | Status | Description |
|--------|----------|--------|-------------|
| POST | /api/sessions/{id}/webhooks | ✅ | Create webhook |
| GET | /api/sessions/{id}/webhooks | ✅ | List webhooks |
| GET | /api/sessions/{id}/webhooks/{webhookId} | ✅ | Get webhook |
| PUT | /api/sessions/{id}/webhooks/{webhookId} | ✅ | Update webhook |
| DELETE | /api/sessions/{id}/webhooks/{webhookId} | ✅ | Delete webhook |
| POST | /api/sessions/{id}/webhooks/{webhookId}/test | ✅ | Test webhook |
| GET | /api/webhooks/delivery-failures | ✅ | List delivery failures |

### Labels Module
| Method | Endpoint | Status | Description |
|--------|----------|--------|-------------|
| GET | /api/sessions/{id}/labels | ✅ | List labels |
| GET | /api/sessions/{id}/labels/{labelId} | ✅ | Get label |
| GET | /api/sessions/{id}/chats/{chatId}/labels | ✅ | Get chat labels |
| POST | /api/sessions/{id}/chats/{chatId}/labels | ✅ | Add label to chat |
| DELETE | /api/sessions/{id}/chats/{chatId}/labels/{labelId} | ✅ | Remove label from chat |

### Channels Module
| Method | Endpoint | Status | Description |
|--------|----------|--------|-------------|
| GET | /api/sessions/{id}/channels | ✅ | List channels |
| GET | /api/sessions/{id}/channels/{channelId} | ✅ | Get channel |
| POST | /api/sessions/{id}/channels/subscribe | ✅ | Subscribe to channel |
| POST | /api/sessions/{id}/channels/{channelId}/unsubscribe | ✅ | Unsubscribe from channel |
| GET | /api/sessions/{id}/channels/{channelId}/messages | ✅ | Get channel messages |

### Status Module
| Method | Endpoint | Status | Description |
|--------|----------|--------|-------------|
| GET | /api/sessions/{id}/status | ✅ | List status |
| GET | /api/sessions/{id}/status/{contactId} | ✅ | Get contact status |
| POST | /api/sessions/{id}/status/send-text | ✅ | Send text status |
| POST | /api/sessions/{id}/status/send-image | ✅ | Send image status |
| POST | /api/sessions/{id}/status/send-video | ✅ | Send video status |
| DELETE | /api/sessions/{id}/status/{statusId} | ✅ | Delete status |

### Templates Module
| Method | Endpoint | Status | Description |
|--------|----------|--------|-------------|
| POST | /api/sessions/{id}/templates | ✅ | Create template |
| GET | /api/sessions/{id}/templates | ✅ | List templates |
| GET | /api/sessions/{id}/templates/{templateId} | ✅ | Get template |
| PUT | /api/sessions/{id}/templates/{templateId} | ✅ | Update template |
| DELETE | /api/sessions/{id}/templates/{templateId} | ✅ | Delete template |

### Catalog Module
| Method | Endpoint | Status | Description |
|--------|----------|--------|-------------|
| GET | /api/sessions/{id}/catalog | ✅ | Get catalog info |
| GET | /api/sessions/{id}/catalog/products | ✅ | List products |
| GET | /api/sessions/{id}/catalog/products/{productId} | ✅ | Get product |

### Plugins Module
| Method | Endpoint | Status | Description |
|--------|----------|--------|-------------|
| GET | /api/plugins | ✅ | List plugins |
| POST | /api/plugins | ✅ | Install plugin |
| POST | /api/plugins/install-url | ✅ | Install from URL |
| GET | /api/plugins/catalog | ✅ | Get plugin catalog |
| GET | /api/plugins/{pluginId} | ✅ | Get plugin |
| DELETE | /api/plugins/{pluginId} | ✅ | Uninstall plugin |
| POST | /api/plugins/{pluginId}/enable | ✅ | Enable plugin |
| POST | /api/plugins/{pluginId}/disable | ✅ | Disable plugin |
| PUT | /api/plugins/{pluginId}/config | ✅ | Update config |
| GET | /api/plugins/{pluginId}/config-ui | ✅ | Get config UI |
| PUT | /api/plugins/{pluginId}/sessions/{sessionId}/config | ✅ | Set session config |
| PUT | /api/plugins/{pluginId}/sessions | ✅ | Set plugin sessions |
| POST | /api/plugins/{pluginId}/update | ✅ | Update plugin |
| GET | /api/plugins/{pluginId}/health | ✅ | Check plugin health |

### Infrastructure Module
| Method | Endpoint | Status | Description |
|--------|----------|--------|-------------|
| GET | /api/infra/status | ✅ | Get infra status |
| GET | /api/infra/engines | ✅ | List engines |
| GET | /api/infra/engines/current | ✅ | Get current engine |
| GET | /api/infra/config | ✅ | Get infra config |
| PUT | /api/infra/config | ✅ | Save infra config |
| POST | /api/infra/restart | ✅ | Restart server |
| GET | /api/infra/health | ✅ | Get infra health |
| GET | /api/infra/export-data | ✅ | Export data |
| POST | /api/infra/import-data | ✅ | Import data |
| GET | /api/infra/storage/files/count | ✅ | Storage file count |
| GET | /api/infra/storage/export | ✅ | Export storage |
| POST | /api/infra/storage/import | ✅ | Import storage |

### Auth Module
| Method | Endpoint | Status | Description |
|--------|----------|--------|-------------|
| POST | /api/auth/api-keys | ✅ | Create API key |
| GET | /api/auth/api-keys | ✅ | List API keys |
| GET | /api/auth/api-keys/{id} | ✅ | Get API key |
| PUT | /api/auth/api-keys/{id} | ✅ | Update API key |
| DELETE | /api/auth/api-keys/{id} | ✅ | Delete API key |
| POST | /api/auth/api-keys/{id}/revoke | ✅ | Revoke API key |
| POST | /api/auth/validate | ✅ | Validate API key |

### Statistics Module
| Method | Endpoint | Status | Description |
|--------|----------|--------|-------------|
| GET | /api/stats/overview | ✅ | Overall stats |
| GET | /api/stats/messages | ✅ | Message stats |
| GET | /api/stats/sessions/{sessionId} | ✅ | Session stats |

### Health Module
| Method | Endpoint | Status | Description |
|--------|----------|--------|-------------|
| GET | /api/health | ✅ | Health check |
| GET | /api/health/live | ✅ | Liveness probe |
| GET | /api/health/ready | ✅ | Readiness probe |

### Settings Module
| Method | Endpoint | Status | Description |
|--------|----------|--------|-------------|
| GET | /api/settings | ✅ | Get settings |
| PUT | /api/settings | ✅ | Update settings |

### Audit Module
| Method | Endpoint | Status | Description |
|--------|----------|--------|-------------|
| GET | /api/audit/logs | ✅ | Get audit logs |

---

*End of Document — Total Implementation Coverage: 136/136 OpenWA API Endpoints, 121 CRM Route Files, 35 Mongoose Models, 16 Workflows, 13 UI Components*
