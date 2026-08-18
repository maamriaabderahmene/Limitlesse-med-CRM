# OpenWA WhatsApp CRM Integration — Full Implementation Pipeline

> **Project:** MMPharma ERP WhatsApp Module
> **Target System:** https://mmparapharma-erp.vercel.app/
> **OpenWA Gateway:** https://whatsapp.mmpharma.dev/api
> **API Version:** 0.7.12
> **Total Endpoints:** 131
> **CRM Use Cases:** 15
> **Prompt Stages:** 14

---

## Table of Contents

1. [Architecture Overview](#1-architecture-overview)
2. [Tech Stack](#2-tech-stack)
3. [Project Structure](#3-project-structure)
4. [Environment Variables](#4-environment-variables)
5. [Implementation Phases](#5-implementation-phases)
6. [Endpoint Inventory](#6-endpoint-inventory)
7. [CRM Use Cases](#7-crm-use-cases)
8. [Acceptance Criteria](#8-acceptance-criteria)
9. [Security Requirements](#9-security-requirements)
10. [How to Use the Prompts](#10-how-to-use-the-prompts)

---

## 1. Architecture Overview

```
+--------------------------------------------------------------+
|                     MMPharma ERP (Vercel)                     |
|  +-----------+  +-----------+  +---------------------------+ |
|  | Next.js   |  | Next API  |  |  MongoDB Atlas            | |
|  | UI (RSC + |->| Routes    |<->|  (Mongoose schemas)      | |
|  | Client)   |  | /api/*    |  |  - WhatsApp collections   | |
|  +-----------+  +-----+-----+  +---------------------------+ |
|                        | HTTPS + X-API-Key                   |
+------------------------|--------------------------------------+
                         |
         +---------------|---------------+
         |  OpenWA API Gateway           |
         |  whatsapp.mmpharma.dev        |
         +---------------+---------------+
                         |
              +----------+----------+
              |  WhatsApp Servers   |
              +---------------------+
```

### Data Flow

| Direction | Flow | Purpose |
|-----------|------|---------|
| **Outbound** | CRM -> OpenWA API | Send messages, manage sessions, check numbers |
| **Inbound** | OpenWA Webhook -> CRM | Receive messages, delivery receipts, presence |
| **Verification** | CRM -> OpenWA -> WhatsApp | Check if phone is on WhatsApp |

### Key Design Principles

1. **Per-Agent Session Isolation** — Each CRM agent has exactly one WhatsApp session. Agents can only access their own session.
2. **Server-Side API Key** — The OpenWA API key (`X-API-Key`) never leaves the server. All frontend calls go through CRM API routes.
3. **Webhook-Driven Real-Time** — Inbound messages arrive via webhooks, not polling.
4. **Idempotency** — Every webhook event is deduplicated using `messageId` + MongoDB unique index.
5. **Retry with Backoff** — All outbound calls to OpenWA use exponential backoff (retry on 429/5xx, NOT on 4xx).

---

## 2. Tech Stack

| Layer | Technology |
|-------|------------|
| Frontend | Next.js 14 App Router + Tailwind CSS + shadcn/ui + TanStack Query |
| Backend | Next.js Route Handlers (API routes) |
| Database | MongoDB Atlas + Mongoose ODM |
| Validation | Zod (client + server) |
| Auth | NextAuth (JWT) for CRM users — separate from WhatsApp API key |
| Queue | BullMQ + Redis for bulk sends, retries, webhook delivery |
| Storage | Cloudinary (media uploads), S3/Vercel Blob (media caching) |
| Logging | Pino + MongoDB audit collection |
| Testing | Vitest + supertest + Playwright |
| Secrets | Vercel environment variables |

---

## 3. Project Structure

```
/mnt/agents/output/app/
|-- src/
|   |-- app/
|   |   |-- (dashboard)/
|   |   |   |-- whatsapp/
|   |   |   |   |-- signin/page.tsx          # Session management
|   |   |   |   |-- templates/page.tsx        # Template CRUD
|   |   |   |   |-- clients/page.tsx          # WhatsApp clients table
|   |   |   |   |-- businesses/page.tsx       # WhatsApp businesses table
|   |   |   |   |-- conversations/page.tsx    # Chat list
|   |   |   |   |-- conversations/[chatId]/   # Chat detail
|   |   |   |-- clients/[id]/page.tsx         # Client detail (with inline chat)
|   |   |   |-- businesses/[id]/page.tsx      # Business detail (with inline chat)
|   |   |-- api/
|   |   |   |-- whatsapp/
|   |   |   |   |-- session/route.ts          # Agent session proxy
|   |   |   |   |-- session/start/route.ts
|   |   |   |   |-- session/pause/route.ts
|   |   |   |   |-- send/route.ts
|   |   |   |   |-- send-bulk/route.ts
|   |   |   |   |-- messages/route.ts
|   |   |   |   |-- messages/[chatId]/
|   |   |   |   |-- conversations/route.ts
|   |   |   |   |-- templates/route.ts
|   |   |   |   |-- webhooks/inbound/route.ts # Webhook receiver
|   |   |   |   |-- campaigns/route.ts
|   |   |   |-- upload/route.ts               # Cloudinary upload proxy
|   |-- components/
|   |   |-- layout/Sidebar.tsx                # WhatsApp sidebar section
|   |   |-- whatsapp/
|   |   |   |-- SessionControlPanel.tsx
|   |   |   |-- QRCodeDisplay.tsx
|   |   |   |-- MessageBubble.tsx
|   |   |   |-- DateSeparator.tsx
|   |   |   |-- TypingIndicator.tsx
|   |   |   |-- AttachmentPicker.tsx
|   |   |   |-- MessageStatusIcon.tsx
|   |   |   |-- InlineWhatsAppChat.tsx
|   |   |   |-- WhatsAppStatusCell.tsx
|   |   |   |-- SendTemplateModal.tsx
|   |   |   |-- ConversationList.tsx
|   |   |   |-- ChatHeader.tsx
|   |   |   |-- MessageComposer.tsx
|   |   |   |-- TemplateEditor.tsx
|   |   |   |-- CampaignBuilder.tsx
|   |-- hooks/
|   |   |-- useAgentSession.ts               # Route-aware session polling
|   |   |-- useWhatsAppEligibility.ts        # Lightweight eligibility check
|   |   |-- useWhatsAppMessages.ts           # Message fetching + sending
|   |   |-- useWhatsAppConversation.ts       # Chat history + real-time
|   |   |-- useWhatsAppStatus.ts             # Phone registration check
|   |   |-- useUpload.ts                     # Cloudinary upload
|   |   |-- useTemplates.ts                  # Template CRUD
|   |   |-- useCampaigns.ts                  # Campaign management
|   |-- lib/
|   |   |-- whatsapp/
|   |   |   |-- env.ts                       # Typed environment config
|   |   |   |-- client.ts                    # OpenWAClient class
|   |   |   |-- error.ts                     # OpenWAError + error mapping
|   |   |   |-- retry.ts                     # retryWithBackoff helper
|   |   |   |-- sse.ts                       # Server-Sent Events helper
|   |   |   |-- types.ts                     # Shared TypeScript types
|   |   |-- services/
|   |   |   |-- openwa.client.ts             # HTTP client for OpenWA
|   |   |   |-- openwa.sessions.ts           # Session service
|   |   |   |-- openwa.messages.ts           # Messages service
|   |   |   |-- openwa.contacts.ts           # Contacts service
|   |   |   |-- openwa.templates.ts          # Templates service
|   |   |   |-- openwa.webhooks.ts           # Webhooks service
|   |   |   |-- agent.session.service.ts     # Agent session bridge
|   |   |   |-- upload.service.ts            # Cloudinary upload service
|   |   |-- validators/
|   |   |   |-- session.ts                   # Zod schemas
|   |   |   |-- message.ts
|   |   |   |-- contact.ts
|   |   |   |-- template.ts
|   |   |   |-- webhook.ts
|   |   |   |-- campaign.ts
|   |   |-- utils/
|   |   |   |-- phone.ts                     # Phone normalization
|   |   |   |-- template.ts                  # Template interpolation
|   |   |   |-- idempotency.ts               # Webhook dedup
|   |   |   |-- format.ts                    # Currency/date formatting
|   |-- models/
|   |   |-- AgentWhatsAppSession.ts          # Per-agent session (MongoDB)
|   |   |-- WhatsAppMessage.ts               # Message storage
|   |   |-- WhatsAppConversation.ts          # Conversation threads
|   |   |-- WhatsAppTemplate.ts              # Local template cache
|   |   |-- WhatsAppWebhook.ts               # Webhook configuration
|   |   |-- WhatsAppContact.ts               # Contact mirror
|   |   |-- WhatsAppGroup.ts                 # Group mirror
|   |   |-- WhatsAppLabel.ts                 # Label mirror
|   |   |-- WhatsAppChannel.ts               # Channel mirror
|   |   |-- WhatsAppStatus.ts                # Status updates
|   |   |-- WhatsAppProduct.ts               # Catalog products
|   |   |-- WhatsAppBroadcast.ts             # Bulk campaign tracking
|   |   |-- WhatsAppInstalledPlugin.ts       # Plugin tracking
|   |   |-- WhatsAppApiKey.ts                # API key management
|   |   |-- WhatsAppDeliveryFailure.ts       # Failed webhook tracking
|   |   |-- ContactNote.ts                   # Client contact notes
|   |   |-- Product.ts                       # CRM products (POS)
|   |   |-- Client.ts                        # Extended with purchases
|   |-- types/
|   |   |-- index.ts                         # Global TypeScript types
|   |-- config/
|   |   |-- openwa.ts                        # OpenWA configuration
```

---

## 4. Environment Variables

Create `.env.local` (and Vercel env vars):

```env
# === OpenWA Upstream ===
OPENWA_BASE_URL=https://whatsapp.mmpharma.dev/api
OPENWA_API_KEY=owa_k1_xxxxxxxxxxxxxxxxxxxx
OPENWA_ADMIN_KEY=owa_k1_admin_yyyyyyyyyyyyyyyy
WEBHOOK_SIGNING_SECRET=whsec_zzzzzzzzzzzzzzzz

# === CRM ===
MONGODB_URI=mongodb+srv://...
NEXTAUTH_SECRET=...
NEXTAUTH_URL=https://mmparapharma-erp.vercel.app

# === Queue / Redis ===
REDIS_URL=redis://...

# === Storage ===
CLOUDINARY_CLOUD_NAME=...
CLOUDINARY_API_KEY=...
CLOUDINARY_API_SECRET=...
MEDIA_BUCKET=mmpharma-whatsapp-media

# === App ===
NODE_ENV=production
```

---

## 5. Implementation Phases

| Phase | Prompt File | Module | Endpoints | Description |
|-------|-------------|--------|-----------|-------------|
| **1** | `prompt01.md` | Foundation | Cross-cutting | OpenWA client, error handling, retry, idempotency, audit, Zod schemas, React hooks |
| **2** | `prompt02.md` | Sessions | 16 | Session CRUD, QR code, pairing code, chat ops |
| **3** | `prompt03.md` | Messages Core | 15 | Text, template, image, video, audio, document, location, contact, sticker, reply, forward, react |
| **4** | `prompt04.md` | Messages Bulk + Webhooks | 15 | Bulk send, batch status, cancel, live history, reactions, delete + 8 webhook endpoints |
| **5** | `prompt05.md` | Contacts + Groups | 19 | Contact sync, number check, profile pic, block/unblock + group CRUD, participants, invites |
| **6** | `prompt06.md` | Labels + Channels + Status + Catalog | 19 | Label management, channel subscribe/read, status stories, product catalog |
| **7** | `prompt07.md` | Templates + Plugins | 19 | Template CRUD with variables, plugin install/enable/config/health |
| **8** | `prompt08.md` | Infra + Stats + Auth + Audit + Health + Settings | 27 | Engine config, data export/import, stats, API keys, audit logs, health probes |
| **9** | `prompt09.md` | CRM Frontend: Sidebar + SignIn + Templates | UI | WhatsApp sidebar section, session management page, template CRUD page |
| **10** | `prompt10.md` | CRM Frontend: Clients + Businesses + Status + Send | UI | WhatsApp clients/businesses tables, status column, send template modal |
| **11** | `prompt11.md` | CRM Frontend: Conversations + Inline Chat | UI | Chat list, chat detail with bubbles, inline widget for client/business pages |
| **12** | `prompt12.md` | CRM Use Cases | 15 workflows | Order confirmation, appointments, campaigns, auto-reply, inbound routing |
| **13** | `prompt13.md` | Webhook Inbound + Real-Time | 1 handler | Webhook receiver, HMAC verification, event dispatch, SSE to frontend |
| **14** | `prompt14.md` | Testing + Deployment | Verification | Unit tests, integration tests, E2E tests, acceptance criteria |

---

## 6. Endpoint Inventory

### SESSIONS (16 endpoints)
| # | Method | Path |
|---|--------|------|
| 1 | POST | `/api/sessions` |
| 2 | GET | `/api/sessions` |
| 3 | GET | `/api/sessions/:id` |
| 4 | DELETE | `/api/sessions/:id` |
| 5 | POST | `/api/sessions/:id/start` |
| 6 | POST | `/api/sessions/:id/stop` |
| 7 | POST | `/api/sessions/:id/force-kill` |
| 8 | GET | `/api/sessions/:id/qr` |
| 9 | POST | `/api/sessions/:id/pairing-code` |
| 10 | GET | `/api/sessions/:id/groups` |
| 11 | GET | `/api/sessions/:id/chats` |
| 12 | POST | `/api/sessions/:id/chats/read` |
| 13 | POST | `/api/sessions/:id/chats/unread` |
| 14 | POST | `/api/sessions/:id/chats/delete` |
| 15 | POST | `/api/sessions/:id/chats/typing` |
| 16 | GET | `/api/sessions/stats/overview` |

### MESSAGES (22 endpoints)
| # | Method | Path |
|---|--------|------|
| 17 | GET | `/api/sessions/:sessionId/messages` |
| 18 | POST | `/api/sessions/:sessionId/messages/send-text` |
| 19 | POST | `/api/sessions/:sessionId/messages/send-template` |
| 20 | POST | `/api/sessions/:sessionId/messages/send-image` |
| 21 | POST | `/api/sessions/:sessionId/messages/send-video` |
| 22 | POST | `/api/sessions/:sessionId/messages/send-audio` |
| 23 | POST | `/api/sessions/:sessionId/messages/send-document` |
| 24 | POST | `/api/sessions/:sessionId/messages/send-location` |
| 25 | POST | `/api/sessions/:sessionId/messages/send-contact` |
| 26 | POST | `/api/sessions/:sessionId/messages/send-sticker` |
| 27 | POST | `/api/sessions/:sessionId/messages/send-product` |
| 28 | POST | `/api/sessions/:sessionId/messages/send-catalog` |
| 29 | POST | `/api/sessions/:sessionId/messages/reply` |
| 30 | POST | `/api/sessions/:sessionId/messages/forward` |
| 31 | POST | `/api/sessions/:sessionId/messages/react` |
| 32 | GET | `/api/sessions/:sessionId/messages/:chatId/history` |
| 33 | GET | `/api/sessions/:sessionId/messages/:chatId/:msgId/reactions` |
| 34 | POST | `/api/sessions/:sessionId/messages/delete` |
| 35 | POST | `/api/sessions/:sessionId/messages/send-bulk` |
| 36 | GET | `/api/sessions/:sessionId/messages/batch/:batchId` |
| 37 | POST | `/api/sessions/:sessionId/messages/batch/:batchId/cancel` |
| 38 | POST | `/api/webhooks/openwa` (CRM inbound handler) |

### WEBHOOKS (8 endpoints)
| # | Method | Path |
|---|--------|------|
| 39 | POST | `/api/sessions/:sessionId/webhooks` |
| 40 | GET | `/api/sessions/:sessionId/webhooks` |
| 41 | GET | `/api/sessions/:sessionId/webhooks/:id` |
| 42 | PUT | `/api/sessions/:sessionId/webhooks/:id` |
| 43 | DELETE | `/api/sessions/:sessionId/webhooks/:id` |
| 44 | POST | `/api/sessions/:sessionId/webhooks/:id/test` |
| 45 | GET | `/api/webhooks/delivery-failures` |
| 46 | GET | `/api/webhooks` |

### CONTACTS (7 endpoints)
| # | Method | Path |
|---|--------|------|
| 47 | GET | `/api/sessions/:sessionId/contacts` |
| 48 | GET | `/api/sessions/:sessionId/contacts/:contactId` |
| 49 | GET | `/api/sessions/:sessionId/contacts/check/:number` |
| 50 | GET | `/api/sessions/:sessionId/contacts/:contactId/profile-picture` |
| 51 | GET | `/api/sessions/:sessionId/contacts/:contactId/phone` |
| 52 | POST | `/api/sessions/:sessionId/contacts/:contactId/block` |
| 53 | DELETE | `/api/sessions/:sessionId/contacts/:contactId/block` |

### GROUPS (12 endpoints)
| # | Method | Path |
|---|--------|------|
| 54 | GET | `/api/sessions/:sessionId/groups` |
| 55 | POST | `/api/sessions/:sessionId/groups` |
| 56 | GET | `/api/sessions/:sessionId/groups/:groupId` |
| 57 | POST | `/api/sessions/:sessionId/groups/:groupId/participants` |
| 58 | DELETE | `/api/sessions/:sessionId/groups/:groupId/participants` |
| 59 | POST | `/api/sessions/:sessionId/groups/:groupId/participants/promote` |
| 60 | POST | `/api/sessions/:sessionId/groups/:groupId/participants/demote` |
| 61 | PUT | `/api/sessions/:sessionId/groups/:groupId/subject` |
| 62 | PUT | `/api/sessions/:sessionId/groups/:groupId/description` |
| 63 | POST | `/api/sessions/:sessionId/groups/:groupId/leave` |
| 64 | GET | `/api/sessions/:sessionId/groups/:groupId/invite-code` |
| 65 | POST | `/api/sessions/:sessionId/groups/:groupId/invite-code/revoke` |

### LABELS (5 endpoints)
| # | Method | Path |
|---|--------|------|
| 66 | GET | `/api/sessions/:sessionId/labels` |
| 67 | GET | `/api/sessions/:sessionId/labels/:labelId` |
| 68 | GET | `/api/sessions/:sessionId/labels/chat/:chatId` |
| 69 | POST | `/api/sessions/:sessionId/labels/chat/:chatId` |
| 70 | DELETE | `/api/sessions/:sessionId/labels/chat/:chatId/:labelId` |

### CHANNELS (5 endpoints)
| # | Method | Path |
|---|--------|------|
| 71 | GET | `/api/sessions/:sessionId/channels` |
| 72 | GET | `/api/sessions/:sessionId/channels/:channelId` |
| 73 | DELETE | `/api/sessions/:sessionId/channels/:channelId` |
| 74 | GET | `/api/sessions/:sessionId/channels/:channelId/messages` |
| 75 | POST | `/api/sessions/:sessionId/channels/subscribe` |

### STATUS (6 endpoints)
| # | Method | Path |
|---|--------|------|
| 76 | GET | `/api/sessions/:sessionId/status` |
| 77 | GET | `/api/sessions/:sessionId/status/:contactId` |
| 78 | POST | `/api/sessions/:sessionId/status/send-text` |
| 79 | POST | `/api/sessions/:sessionId/status/send-image` |
| 80 | POST | `/api/sessions/:sessionId/status/send-video` |
| 81 | DELETE | `/api/sessions/:sessionId/status/:statusId` |

### CATALOG (3 endpoints)
| # | Method | Path |
|---|--------|------|
| 82 | GET | `/api/sessions/:sessionId/catalog` |
| 83 | GET | `/api/sessions/:sessionId/catalog/products` |
| 84 | GET | `/api/sessions/:sessionId/catalog/products/:productId` |

### TEMPLATES (5 endpoints)
| # | Method | Path |
|---|--------|------|
| 85 | POST | `/api/sessions/:sessionId/templates` |
| 86 | GET | `/api/sessions/:sessionId/templates` |
| 87 | GET | `/api/sessions/:sessionId/templates/:id` |
| 88 | PUT | `/api/sessions/:sessionId/templates/:id` |
| 89 | DELETE | `/api/sessions/:sessionId/templates/:id` |

### PLUGINS (14 endpoints)
| # | Method | Path |
|---|--------|------|
| 90 | GET | `/api/plugins` |
| 91 | POST | `/api/plugins/install` |
| 92 | POST | `/api/plugins/install-url` |
| 93 | GET | `/api/plugins/catalog` |
| 94 | GET | `/api/plugins/:id` |
| 95 | DELETE | `/api/plugins/:id` |
| 96 | POST | `/api/plugins/:id/enable` |
| 97 | POST | `/api/plugins/:id/disable` |
| 98 | PUT | `/api/plugins/:id/config` |
| 99 | GET | `/api/plugins/:id/config-ui` |
| 100 | PUT | `/api/plugins/:id/config/:sessionId` |
| 101 | PUT | `/api/plugins/:id/sessions` |
| 102 | POST | `/api/plugins/:id/update` |
| 103 | GET | `/api/plugins/:id/health` |

### INFRASTRUCTURE (12 endpoints)
| # | Method | Path |
|---|--------|------|
| 104 | GET | `/api/infra/status` |
| 105 | GET | `/api/infra/engines` |
| 106 | GET | `/api/infra/engines/current` |
| 107 | GET | `/api/infra/config` |
| 108 | PUT | `/api/infra/config` |
| 109 | POST | `/api/infra/restart` |
| 110 | GET | `/api/infra/health` |
| 111 | GET | `/api/infra/export-data` |
| 112 | POST | `/api/infra/import-data` |
| 113 | GET | `/api/infra/storage/files/count` |
| 114 | GET | `/api/infra/storage/export` |
| 115 | POST | `/api/infra/storage/import` |

### STATISTICS (3 endpoints)
| # | Method | Path |
|---|--------|------|
| 116 | GET | `/api/stats/overview` |
| 117 | GET | `/api/stats/messages` |
| 118 | GET | `/api/stats/sessions/:sessionId` |

### AUTH & API KEYS (7 endpoints)
| # | Method | Path |
|---|--------|------|
| 119 | POST | `/api/auth/api-keys` |
| 120 | GET | `/api/auth/api-keys` |
| 121 | GET | `/api/auth/api-keys/:id` |
| 122 | PUT | `/api/auth/api-keys/:id` |
| 123 | DELETE | `/api/auth/api-keys/:id` |
| 124 | POST | `/api/auth/api-keys/:id/revoke` |
| 125 | POST | `/api/auth/validate` |

### AUDIT (1 endpoint)
| # | Method | Path |
|---|--------|------|
| 126 | GET | `/api/audit` |

### HEALTH (3 endpoints)
| # | Method | Path |
|---|--------|------|
| 127 | GET | `/api/health` |
| 128 | GET | `/api/health/live` |
| 129 | GET | `/api/health/ready` |

### SETTINGS (2 endpoints)
| # | Method | Path |
|---|--------|------|
| 130 | GET | `/api/settings` |
| 131 | PUT | `/api/settings` |

---

## 7. CRM Use Cases

| # | Use Case | Endpoints Used |
|---|----------|---------------|
| 1 | **New Patient Onboarding** | `contacts/check`, `send-template`, audit log |
| 2 | **Order Confirmation** | `send-template`, webhook `message.sent` |
| 3 | **Appointment Reminder** | `send-template`, webhook `message.received` |
| 4 | **Prescription Refill** | `send-document` with PDF |
| 5 | **Pharmacy Locator** | `send-location` |
| 6 | **Bulk Campaign** | `send-bulk`, BullMQ job chain |
| 7 | **Number Verification** | `contacts/check` batch, split valid/invalid |
| 8 | **Group Support Desk** | `groups/create`, `participants/promote` |
| 9 | **Status Marketing** | `status/send-image` with promo flyer |
| 10 | **Audit & Compliance** | `audit` filter, re-send button |
| 11 | **API Key Rotation** | `auth/api-keys`, `auth/validate` |
| 12 | **Session Auto-Reconnect** | Webhook `session.disconnected` -> `sessions/start` |
| 13 | **Profile Picture Sync** | `contacts/profile-picture`, S3 cache |
| 14 | **GDPR Purge** | `chats/delete`, DB removal |
| 15 | **Inbound Routing** | Webhook `message.received`, resolve `@lid`, route queue |

---

## 8. Acceptance Criteria

- [ ] Every row in the endpoint checklist (131 rows) is implemented with DB + API + UI + use case
- [ ] All Zod schemas validated by Vitest
- [ ] All React pages render successfully in Playwright
- [ ] No TODO / FIXME / "implement later" remains in the codebase
- [ ] `npm run build` exits 0; `npm run test` exits 0; `npm run typecheck` exits 0
- [ ] Webhook signature verification passes against mocked + real payloads
- [ ] Bulk send of 100 messages completes with correct audit + broadcast collection rows
- [ ] All 15 CRM use cases have at least one passing test
- [ ] Every action that hits OpenWA is mirrored to the `audit_logs` collection

---

## 9. Security Requirements

1. **API Key Storage** — OpenWA API key in env vars only, never exposed to frontend
2. **Agent Isolation** — Each agent can ONLY access their own session
3. **Webhook Verification** — HMAC-SHA256 signature verification on every inbound webhook
4. **Rate Limiting** — Min 2s delay between bulk messages, BullMQ rate limiting
5. **Phone Sanitization** — Strip non-numeric characters before API calls
6. **QR Code Security** — Only shown to authenticated session owner
7. **Session Cleanup** — Delete OpenWA session when agent is deactivated
8. **HTTPS Only** — All production communication uses HTTPS
9. **Audit Logging** — Every WhatsApp send logged: who, what, to whom, when
10. **Data Retention** — Configurable message retention policies

---

## 10. How to Use the Prompts

1. **Read `prompt01.md` first** — It establishes the cross-cutting infrastructure that ALL other prompts depend on.
2. **Execute prompts in order** — Each prompt builds on previous ones. Do not skip.
3. **Self-verify after each prompt** — Use the verification section at the end of each prompt.
4. **Run the full checklist** — After all 14 prompts, run `prompt14.md` to verify everything.
5. **Report format** — After completion, print the report-back format from Section 20 of `instructions.md`.

### Prompt Dependencies

```
prompt01 (Foundation)
    |
    +-- prompt02 (Sessions)
    |       |
    |       +-- prompt09 (SignIn page)
    |
    +-- prompt03 (Messages Core)
    |       |
    |       +-- prompt04 (Bulk + Webhooks)
    |       |       |
    |       |       +-- prompt13 (Webhook Inbound)
    |       |
    |       +-- prompt11 (Conversations UI)
    |
    +-- prompt05 (Contacts + Groups)
    |       |
    |       +-- prompt10 (Clients/Businesses pages)
    |
    +-- prompt06 (Labels + Channels + Status + Catalog)
    +-- prompt07 (Templates + Plugins)
    |       |
    |       +-- prompt09 (Templates page)
    |
    +-- prompt08 (Infra + Stats + Auth + Audit + Health + Settings)
    |
    +-- prompt12 (CRM Use Cases) -- depends on ALL above
    |
    +-- prompt14 (Testing + Deployment) -- depends on ALL above
```

---

## Reference Files

| File | Content |
|------|---------|
| `instructions.md` | Master implementation spec with 131-endpoint checklist |
| `whatsapp-api-documentation.md` | Complete OpenWA API reference v0.7.12 |
| `01-openwa-crm-integration-guide.md` | Architecture, auth, session lifecycle |
| `02-sidebar-tabs-guide.md` | 4 sidebar tabs definition |
| `03-per-agent-session-guide.md` | Per-agent session model |
| `04-whatsapp-status-column-guide.md` | Status column integration |
| `05-ai-configuration-prompt.md` | AI configuration prompt |
| `01-problem-overview.md` - `09-end-to-end-checklist.md` | Problem diagnosis and step-by-step fixes |
| `111.md` - `555.md` | Session transcripts showing implementation patterns |
| `sessions.md` - `plugins.md` | Per-module API documentation |

---

*End of Pipeline README. Proceed to `prompt01.md` to begin implementation.*
