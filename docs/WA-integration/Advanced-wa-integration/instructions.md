# IMPLEMENTATION INSTRUCTIONS — OpenWA WhatsApp API Integration into MMPharma ERP (CRM)

> **Target audience:** AI coding agent (or human dev team) executing the integration.
> **Goal:** Implement **ALL 90+ WhatsApp endpoints** from the upstream OpenWA API (`https://whatsapp.mmpharma.dev/api`) into the **MMPharma ERP** CRM (`https://mmparapharma-erp.vercel.app/`), across **every layer**: MongoDB (Mongoose schema), Express/Next.js API backend, UI/UX frontend, and CRM-specific use cases.
> **Stop condition:** **NONE.** Every checkbox below must be implemented and verified. The agent does not stop, ask for permission, or take shortcuts until the acceptance criteria are met (see Section 16).

---

## 0. ABSOLUTE EXECUTION RULES

1. **Implement EVERY endpoint listed.** There are no "P0 only" passes. Sessions, messages, webhooks, contacts, groups, labels, channels, status, catalog, templates, plugins, infra, stats, auth, audit, health, settings — all of them.
2. **Every endpoint MUST produce four deliverables:**
   - **DB layer:** Mongoose model(s) + indexes + validations.
   - **API layer:** Service class method + Express/Next.js route handler + input validation (Zod) + error mapping.
   - **UI/UX layer:** Page/route, component(s), API client hook, loading/error/empty states.
   - **CRM use case:** A concrete paragraph in Section 15 of this doc, then implemented as a CRM workflow (trigger → action).
3. **No placeholder TODOs.** "Implement later" is not allowed. If an endpoint truly cannot be wired, write the failure into Section 17 with full justification and continue.
4. **Self-verify after each section.** Use the Verification sub-section for each tag.
5. **Webhook + auth integration is mandatory.** No "we'll do it later" — the CRM cannot operate without them.
6. **Idempotency for every webhook event.**
7. **Retry-with-backoff for every outbound call.**
8. **Environment first.** Pull every secret from `process.env`. Never hardcode.
9. **Open the document's table at the end.** If you stopped before all rows in the table are "✅", you have NOT finished.

---

## 1. Project Architecture (must match this in the CRM)

```
┌──────────────────────────────────────────────────────────────────┐
│                     MMPharma ERP (Vercel)                        │
│  ┌─────────────┐  ┌─────────────┐  ┌─────────────────────────┐    │
│  │  Next.js    │  │  Next API   │  │  MongoDB Atlas          │    │
│  │  UI (RSC +  │→ │  Routes /   │←→│  (Mongoose schemas)     │    │
│  │  Client)    │  │  /api/*     │  │  - WhatsApp collections │    │
│  └─────────────┘  └──────┬──────┘  └─────────────────────────┘    │
│                          │ HTTPS + X-API-Key                     │
└──────────────────────────┼───────────────────────────────────────┘
                           ▼
       ┌──────────────────────────────────────────────┐
       │ OpenWA API Gateway  whatsapp.mmpharma.dev    │
       └──────────────────────┬───────────────────────┘
                              │ WhatsApp Web (Baileys/Puppeteer)
                              ▼
                    ┌──────────────────────┐
                    │   WhatsApp Servers   │
                    └──────────────────────┘
```

### Tech stack assumptions (CRM-side)

| Layer | Tooling |
|-------|---------|
| Frontend | Next.js 14 App Router + Tailwind + shadcn/ui + TanStack Query |
| Backend (API routes) | Next.js Route Handlers or Express adapter |
| DB | MongoDB Atlas + Mongoose ODM |
| Validation | Zod |
| Auth (CRM user auth) | NextAuth (JWT) — separate from WhatsApp API key |
| Queue / background | BullMQ (Redis) — for bulks, retries, webhook delivery |
| Storage | S3 / Vercel Blob — for media caching |
| Logging | Pino + audit collection |
| Tests | Vitest + supertest + Playwright |
| Secrets | Vercel env vars |

If any of these are different, **adapt the implementation, do not change the rules above.**

---

## 2. Environment & Configuration

Create `.env.local` (and Vercel envs) with these keys. Document them in `README.md`:

```
# OpenWA upstream
OPENWA_BASE_URL=https://whatsapp.mmpharma.dev/api
OPENWA_API_KEY=owa_k1_xxxxxxxxxxxxxxxxxxxx
OPENWA_ADMIN_KEY=owa_k1_admin_yyyyyyyyyyyyyyyy
WEBHOOK_SIGNING_SECRET=whsec_zzzzzzzzzzzzzzzz

# CRM
MONGODB_URI=mongodb+srv://...
NEXTAUTH_SECRET=...

# Queue / Redis (optional but recommended)
REDIS_URL=redis://...

# Storage
MEDIA_BUCKET=mmpharma-whatsapp-media
```

Create `src/lib/whatsapp/env.ts` exporting a typed object — never read `process.env` directly elsewhere.

---

## 3. Shared Cross-Cutting Components (build ONCE, use everywhere)

These are required **before** any endpoint implementation. Don't move on until Section 3 verification passes.

### 3.1 Service layer wrapper

Path: `src/lib/whatsapp/openwa-client.ts`

MUST expose **every endpoint** described in the source doc, organized by tag (sessions, messages, webhooks, contacts, groups, labels, channels, status, catalog, templates, plugins, infra, stats, auth, audit, health, settings). Sections 4–17 enumerate each. Use this skeleton as the contract — fill it in fully:

```ts
import { z } from 'zod';
import { env } from './env';
import { buildUrl } from './http';
import { retry } from './retry';

export class OpenWAClient {
  constructor(private apiKey: string = env.OPENWA_API_KEY) {}

  // ---- SESSIONS ----
  createSession = (body: CreateSessionInput) => POST('/sessions', body);
  listSessions   = (q?: Pagination) => GET(`/sessions?${qs(q)}`);
  // … continue for every endpoint below

  // Internal
  private req = async <T>(method, path, body?) => /* fetch + retry + error map */;
}
```

### 3.2 Error model
- Map upstream HTTP: `400/401/403/404/409/429/500/501/503`.
- Custom error class `OpenWAError { status, code, message, retryable }`.
- Frontend shows human-readable toast + crumb + retry button.

### 3.3 Retry helper
- `retryWithBackoff(fn, { max: 5, base: 1000, jitter: true })`
- Retry on `429`, `500`, `502`, `503`, `504`, and on network errors.
- Do NOT retry on `400`, `401`, `403`, `404`, `409`.

### 3.4 Idempotency
- For webhooks, use `messageId` and a Mongo unique index — refuse duplicates with 200 + "duplicate" log.

### 3.5 Audit logging
- Every action that hits an OpenWA endpoint is mirrored to the `audit_logs` collection with `{ actor, action, status, request, response, latency }`.

### 3.6 CRM-side React hooks
- `useOpenWA<T>(fn, deps)` — wraps TanStack Query, surfaces loading/error/data.

### 3.7 Zod schemas for every request
- One Zod schema per endpoint, used both client-side (form validation) and server-side (route validation).

✅ **Section 3 verification:** `vitest run src/lib/whatsapp` passes; `tsc --noEmit` passes; `OpenWAClient` exports every method listed in Section 16.

---

## 4. ENDPOINT GROUP — SESSIONS (16 endpoints)

> CRM use case: Each operator logs into their own WhatsApp account on the ERP; admins manage which phone numbers are live. QR pairing must be visual + persisted. Disconnects must auto-reconnect.

### 4.1 `POST /api/sessions` — Create session
- **DB** `models/Session.ts`: `{ openwaId, name, status enum ['CREATED','STARTING','QR_READY','PAIRING_CODE_READY','CONNECTING','READY','ERROR','DISCONNECTED'], phone, pushName, pushName, connectedAt, lastActive, lastError, proxyUrl, proxyType, createdBy, createdAt, updatedAt }`. Unique index on `name`. Index on `status`.
- **API** `route sessions/route.ts` POST → zod `{name, config?, proxyUrl?, proxyType?}` → call OpenWA `POST /sessions` → persist response → audit `session_created` → 201.
- **UI** `/crm/whatsapp/sessions/new` — form: name, optional proxy; on submit redirects to detail page.
- **CRM use case:** "Add a new WhatsApp number to the ERP" — used by ops when opening a new branch or replacing a banned device.

### 4.2 `GET /api/sessions` — List sessions
- DB: query with cursor pagination. Cached in TanStack Query 30s.
- UI: table on `/crm/whatsapp/sessions` — status pill (color-coded), lastActive, phone, pushName, actions (Start/Stop/Force kill/Qr/Pairing/Delete).

### 4.3 `GET /api/sessions/:id` — Get one
- DB: lookup by `openwaId` or `_id`. Return normalized record.

### 4.4 `DELETE /api/sessions/:id` — Delete
- Confirm modal in UI; soft-delete locally + call OpenWA; webhook will eventually catch `session.deleted`.

### 4.5 `POST /api/sessions/:id/start` — Start
- Block if `status !== 'CREATED' && status !== 'DISCONNECTED' && status !== 'ERROR'`.

### 4.6 `POST /api/sessions/:id/stop` — Stop
- Audit; emit `session_stopped`.

### 4.7 `POST /api/sessions/:id/force-kill` — Force kill
- Confirms with a typed "KILL" prompt in UI (admin only).

### 4.8 `GET /api/sessions/:id/qr` — Get QR
- Backend polls OpenWA every 2s until QR ready, then returns base64 PNG. Cache for 30s.
- UI: full-screen QR view with auto-refresh + "Scan with phone" instructions.

### 4.9 `POST /api/sessions/:id/pairing-code` — Pairing code
- UI asks "Phone number (without +)". Returns 8-char code shown large; user types it in WhatsApp > Linked Devices.

### 4.10 `GET /api/sessions/:id/groups` — Groups in session
- Sync into local `GroupMirror` collection on first call.

### 4.11 `GET /api/sessions/:id/chats` — Chats
- Paginated, infinite-scroll on `/crm/whatsapp/inbox`.

### 4.12 `POST /api/sessions/:id/chats/read` — Mark read
- Called automatically when an agent opens a chat.

### 4.13 `POST /api/sessions/:id/chats/unread` — Mark unread
- Pin to top + bold unread indicator.

### 4.14 `POST /api/sessions/:id/chats/delete` — Delete chat
- Soft delete + GDPR purge; UI shows "Chat permanently deleted — no recovery" warning.

### 4.15 `POST /api/sessions/:id/chats/typing` — Typing
- Triggered by `onChange` of the message composer (debounced 500ms).

### 4.16 `GET /api/sessions/stats/overview` — Stats overview
- Tile on `/crm/whatsapp/dashboard`.

### 4.17 Section 4 verification
- All 16 routes exist, return correct status codes, persist correctly.
- E2E: connect a test session via QR, see it transition to `READY`.

---

## 5. ENDPOINT GROUP — MESSAGES (22 endpoints)

> CRM use case: Two flows — **Outbound** (CRM initiates: order confirmations, reminders, bulk campaigns) and **Inbound** (customer writes, agent replies). All inbound messages must hit the inbox in real time and all outbound must be observable.

### 5.1 `GET /api/sessions/:sessionId/messages` — History
- DB `models/Message.ts`: `{ openwaId, sessionId, chatId, from, to, body, type enum, hasMedia, mediaUrl?, mediaMime?, quotedMessageId?, isForwarded, timestamp, direction enum ['inbound','outbound'], status enum, deliveredAt?, readAt?, failedReason?, broadcastId?, raw }`. Compound index `(sessionId, chatId, timestamp desc)`.
- API: query with filters + pagination.
- UI: virtualized list in chat panel; jump-to-date.

### 5.2 `POST /api/sessions/:sessionId/messages/send-text` — Send text
- Zod `{chatId, text, quotedMessageId?}`.
- Pre-send: check session status == `READY`. Persist with `status='pending'`. Call upstream. Update with returned `messageId`.
- UI: composer submit.
- CRM use case: Agent reply in inbox.

### 5.3 `POST /api/sessions/:sessionId/messages/send-template` — Send template
- Zod `{chatId, templateName, vars}`. Validates vars against template schema (rendered body must match `{{var}}` placeholders).
- CRM use case: Order confirmation, appointment reminders, prescription ready, payment due, welcome new patient.

### 5.4 `POST /api/sessions/:sessionId/messages/send-image` — Image
- CRM use case: send prescription photo, package slip, brochure.

### 5.5 `POST /api/sessions/:sessionId/messages/send-video`
- Upload progress; for big files, upload to S3 then send URL.

### 5.6 `POST /api/sessions/:sessionId/messages/send-audio`
- For voice notes; convert from `audio/wav` if needed.

### 5.7 `POST /api/sessions/:sessionId/messages/send-document`
- filename enforced, mimetype validated.
- CRM use case: send invoices, lab reports (PDF).

### 5.8 `POST /api/sessions/:sessionId/messages/send-location`
- CRM use case: pharmacy branch location, delivery driver location.

### 5.9 `POST /api/sessions/:sessionId/messages/send-contact`
- CRM use case: send "your assigned pharmacist" card.

### 5.10 `POST /api/sessions/:sessionId/messages/send-sticker`
- Optional — used for marketing flair.

### 5.11 `POST /api/sessions/:sessionId/messages/send-product`
- CRM use case: "Your medication is in stock, click to view".

### 5.12 `POST /api/sessions/:sessionId/messages/send-catalog`
- Send entire catalog link.

### 5.13 `POST /api/sessions/:sessionId/messages/reply` — Quote-reply
- UI: hovering on a message → "Reply" button.

### 5.14 `POST /api/sessions/:sessionId/messages/forward` — Forward
- CRM use case: forward a customer's request to a specialist session/group.

### 5.15 `POST /api/sessions/:sessionId/messages/react` — React
- UI emoji picker on hover.

### 5.16 `GET /api/sessions/:sessionId/messages/:chatId/history?limit=50&includeMedia=false&deep=false` — Live history
- Synced on chat open. `deep=true` only when explicitly user clicks "Load older messages".

### 5.17 `GET /api/sessions/:sessionId/messages/:chatId/:msgId/reactions` — Reactions
- Aggregated reaction list (👤 × count) in chat UI.

### 5.18 `POST /api/sessions/:sessionId/messages/delete` — Delete
- `forEveryone=true` admin only; CRM audit entry.

### 5.19 `POST /api/sessions/:sessionId/messages/send-bulk` — Bulk send
- DB `models/Broadcast.ts`: `{ _id, sessionId, batchId, totalMessages, sent, failed, options, status enum, startedAt, finishedAt, senderId }`.
- Queue each message through BullMQ with rate limiting matching WhatsApp rules (3–8s base, randomize).
- UI: `/crm/whatsapp/campaigns/new` — CSV upload + phone column mapping + template choice + preview + schedule.

### 5.20 `GET /api/sessions/:sessionId/messages/batch/:batchId` — Batch status
- UI: progress bar; auto-refresh every 5s until done.

### 5.21 `POST /api/sessions/:sessionId/messages/batch/:batchId/cancel` — Cancel
- Marks remaining queue jobs as cancelled; doesn't recall already-sent.

### 5.22 Additional Webhook-driven event handlers (required)
- `message.received` → upsert Message, push to inbox.
- `message.sent` → mark outbound `sent`.
- `message.failed` → mark outbound `failed` + reason + retry button in UI.
- `message.ack` → read/delivered updates.

### 5.23 Section 5 verification
- All 22 endpoints wired. Playwright test: send a message from Agent A's session; assert it appears for Agent B's session if B is connected to same phone.

---

## 6. ENDPOINT GROUP — WEBHOOKS (8 endpoints)

> CRM use case: WhatsApp gateway cannot push to the public internet without us registering a callback URL. This is the central nervous system of the integration.

### 6.1 `POST /api/sessions/:sessionId/webhooks` — Create webhook
- Zod: `{ url, events[], secret, headers?, filters?, retryCount? }`.
- Save in DB `models/Webhook.ts`: `{ openwaId, sessionId, url, events, secret(encrypted), headers, filters, status, lastTriggered, lastFailedCode, failCount, createdBy }`. Encrypt `secret` with AES-256-GCM using `WEBHOOK_SIGNING_SECRET` as KEK.
- UI: `/crm/whatsapp/webhooks` — table + create form with checkboxes for events, secret generator, IP-allow hint.

### 6.2 `GET /api/sessions/:sessionId/webhooks` — List
- UI table with health badge.

### 6.3 `GET /api/sessions/:sessionId/webhooks/:id` — Get one

### 6.4 `PUT /api/sessions/:sessionId/webhooks/:id` — Update

### 6.5 `DELETE /api/sessions/:sessionId/webhooks/:id` — Delete
- Confirm; audit.

### 6.6 `POST /api/sessions/:sessionId/webhooks/:id/test` — Test
- UI button: "Send test event" — should see test payload in `/crm/whatsapp/webhooks/test-log`.

### 6.7 `GET /api/webhooks/delivery-failures` — Failed deliveries
- UI: page with filters and re-deliver button. Each row has request/response, retry count.

### 6.8 `GET /api/webhooks` — All webhooks
- Admin view aggregating every session.

### 6.9 Inbound webhook handler (CRM-side)
- Route: `app/api/webhooks/openwa/route.ts` — receive POST, verify `X-Webhook-Signature` HMAC, idempotency check, dispatch by `event` to handlers (Message, Session, Batch, etc.).

### 6.10 Section 6 verification
- All 8 endpoints + inbound route work. A mocked webhook delivery is processed, idempotent on replay.

---

## 7. ENDPOINT GROUP — CONTACTS (7 endpoints)

> CRM use case: A contact list is the CRM's bloodstream. We mirror phone numbers, pushNames, profile pictures, block status.

### 7.1 `GET /api/sessions/:sessionId/contacts` — List
- DB `models/Contact.ts`: `{ openwaId, phone, pushName, profilePicUrl?, isBlocked, isBusiness, lastSeen, sessionId, customerId? (link to CRM Customer) }`.
- UI: searchable list `/crm/contacts?source=whatsapp`.

### 7.2 `GET /api/sessions/:sessionId/contacts/:contactId` — Get one
- Side panel when a chat is selected.

### 7.3 `GET /api/sessions/:sessionId/contacts/check/:number` — Number check
- CRM use case: Before sending first message to a CRM customer we want to add, check if number is on WhatsApp.
- UI: input + green/red chip + CTA "Add to WhatsApp".

### 7.4 `GET /api/sessions/:sessionId/contacts/:contactId/profile-picture` — Profile picture
- Cache to S3; expire 7d.

### 7.5 `GET /api/sessions/:sessionId/contacts/:contactId/phone` — Resolve @lid
- CRM use case: sometimes inbound come from `@lid` (privacy proxies); resolve to phone to match with a CRM customer.

### 7.6 `POST /api/sessions/:sessionId/contacts/:contactId/block` — Block
- CRM use case: stop harassment; UI in contact detail.

### 7.7 `DELETE /api/sessions/:sessionId/contacts/:contactId/block` — Unblock

### 7.8 Section 7 verification
- Sync 500-test contacts; lookup by phone works; number-check returns correct.

---

## 8. ENDPOINT GROUP — GROUPS (12 endpoints)

> CRM use case: Pharma companies run support groups (e.g., "Hypertension patients"). Internal teams use groups for routing.

### 8.1 `GET /api/sessions/:sessionId/groups` — List
- DB `models/Group.ts`: `{ openwaId, sessionId, name, subject, description, participants: [{contactId, isAdmin, joinedAt}], inviteCode?, createdAt }`.

### 8.2 `POST /api/sessions/:sessionId/groups` — Create
- CRM UI: "Create group" modal — pick contacts from CRM.

### 8.3 `GET /api/sessions/:sessionId/groups/:groupId` — Group info

### 8.4 `POST /api/sessions/:sessionId/groups/:groupId/participants` — Add

### 8.5 `DELETE /api/sessions/:sessionId/groups/:groupId/participants` — Remove

### 8.6 `POST /api/sessions/:sessionId/groups/:groupId/participants/promote` — Promote

### 8.7 `POST /api/sessions/:sessionId/groups/:groupId/participants/demote` — Demote

### 8.8 `PUT /api/sessions/:sessionId/groups/:groupId/subject` — Change subject
- Inline edit on group detail page.

### 8.9 `PUT /api/sessions/:sessionId/groups/:groupId/description` — Change description
- Markdown editor.

### 8.10 `POST /api/sessions/:sessionId/groups/:groupId/leave` — Leave
- CRM use case: when resigning an agent from a support queue.

### 8.11 `GET /api/sessions/:sessionId/groups/:groupId/invite-code` — Get invite
- "Copy invite link" button.

### 8.12 `POST /api/sessions/:sessionId/groups/:groupId/invite-code/revoke` — Revoke

### 8.13 Section 8 verification
- Create group, add contact, send a message into group — appears for participants.

---

## 9. ENDPOINT GROUP — LABELS (5 endpoints)

> CRM use case: tag chats/contacts with sticky labels — "VIP", "Pending delivery", "Refill due", "Insurance claim".

### 9.1 `GET /api/sessions/:sessionId/labels` — List labels
- DB `models/Label.ts`: `{ openwaId, name, colorHex, sessionId }`.

### 9.2 `GET /api/sessions/:sessionId/labels/:labelId` — Get label

### 9.3 `GET /api/sessions/:sessionId/labels/chat/:chatId` — Chat labels

### 9.4 `POST /api/sessions/:sessionId/labels/chat/:chatId` — Add label
- UI: inline chip selector.

### 9.5 `DELETE /api/sessions/:sessionId/labels/chat/:chatId/:labelId` — Remove label

### 9.6 Section 9 verification
- Add a label, list shows it; remove; cached.

---

## 10. ENDPOINT GROUP — CHANNELS / NEWSLETTERS (5 endpoints)

> CRM use case: follow brand-official Channels from Meta — read-only mostly. Subscribe via invite.

### 10.1 `GET /api/sessions/:sessionId/channels` — List
- DB `models/Channel.ts`: `{ openwaId, name, handle, subscriberCount, lastMessageAt }`.

### 10.2 `GET /api/sessions/:sessionId/channels/:channelId` — Get channel

### 10.3 `DELETE /api/sessions/:sessionId/channels/:channelId` — Unsubscribe

### 10.4 `GET /api/sessions/:sessionId/channels/:channelId/messages` — Channel messages

### 10.5 `POST /api/sessions/:sessionId/channels/subscribe` — Subscribe
- UI: paste invite code field.

---

## 11. ENDPOINT GROUP — STATUS (6 endpoints)

> CRM use case: brief marketing posts (24h stories) like "Today's promotion: 10% off vitamins".

### 11.1 `GET /api/sessions/:sessionId/status` — All status updates
- UI gallery.

### 11.2 `GET /api/sessions/:sessionId/status/:contactId` — Contact's statuses

### 11.3 `POST /api/sessions/:sessionId/status/send-text` — Send text status
- CRM use case: marketing reach without landing in DMs.

### 11.4 `POST /api/sessions/:sessionId/status/send-image` — Send image status

### 11.5 `POST /api/sessions/:sessionId/status/send-video` — Send video status

### 11.6 `DELETE /api/sessions/:sessionId/status/:statusId` — Delete status

---

## 12. ENDPOINT GROUP — CATALOG (3 endpoints + 2 product-related sends)

> CRM use case: surface product catalog on WhatsApp Business profile.

### 12.1 `GET /api/sessions/:sessionId/catalog` — Catalog info
### 12.2 `GET /api/sessions/:sessionId/catalog/products` — List products
- DB `models/Product.ts`: `{ openwaId, name, description, price, currency, imageUrl, url, availability }`.
### 12.3 `GET /api/sessions/:sessionId/catalog/products/:productId` — Get product
### 12.4 `POST /api/sessions/:sessionId/messages/send-product` — Send product (covered in 5.11 but wire again here for catalog-tag)
### 12.5 `POST /api/sessions/:sessionId/messages/send-catalog` — Send catalog link (covered in 5.12)

---

## 13. ENDPOINT GROUP — TEMPLATES (5 endpoints)

> CRM use case: every regulated message (prescription refill, payment due, shipping update) must be a pre-approved template with variables.

### 13.1 `POST /api/sessions/:sessionId/templates` — Create template
- DB `models/Template.ts`: `{ openwaId, sessionId, name, body, header?, footer?, varsSchema (zod), createdBy, updatedAt }`.
- UI: `/crm/whatsapp/templates/new` — WYSIWYG with `{{handlebars}}-style` placeholders, header, footer, variable helper.

### 13.2 `GET /api/sessions/:sessionId/templates` — List

### 13.3 `GET /api/sessions/:sessionId/templates/:id` — Get

### 13.4 `PUT /api/sessions/:sessionId/templates/:id` — Update

### 13.5 `DELETE /api/sessions/:sessionId/templates/:id` — Delete

### 13.6 Section 13 verification
- Create template with 3 vars, render preview with sample data, send via `send-template` — rendered body matches.

---

## 14. ENDPOINT GROUP — PLUGINS (14 endpoints)

> CRM use case: extend the gateway with custom automation plugins — e.g., "auto-translate", "drug-interaction checker", "claim-status puller".

### 14.1 `GET /api/plugins` — List
- DB `models/InstalledPlugin.ts`: `{ openwaId, name, version, status enum, scope, sessions[]|['*'], config, lastHealthAt }`.
### 14.2 `POST /api/plugins/install` — Install (upload)
### 14.3 `POST /api/plugins/install-url` — Install from URL
### 14.4 `GET /api/plugins/catalog` — Catalog
### 14.5 `GET /api/plugins/:id` — Get
### 14.6 `DELETE /api/plugins/:id` — Uninstall
### 14.7 `POST /api/plugins/:id/enable` — Enable
### 14.8 `POST /api/plugins/:id/disable` — Disable
### 14.9 `PUT /api/plugins/:id/config` — Update config
### 14.10 `GET /api/plugins/:id/config-ui` — Config UI
- Render the provided React schema in the CRM using a dynamic renderer.
### 14.11 `PUT /api/plugins/:id/config/:sessionId` — Per-session config
### 14.12 `PUT /api/plugins/:id/sessions` — Sessions activation
### 14.13 `POST /api/plugins/:id/update` — Update from URL
### 14.14 `GET /api/plugins/:id/health` — Health
- UI shows pulse dot.

---

## 15. ENDPOINT GROUP — INFRASTRUCTURE, STATS, AUTH, AUDIT, HEALTH, SETTINGS (40+ endpoints)

### 15.1 Infrastructure (12)
- `GET /api/infra/status`, `GET /api/infra/engines`, `GET /api/infra/engines/current`, `GET /api/infra/config`, `PUT /api/infra/config`, `POST /api/infra/restart`, `GET /api/infra/health`, `GET /api/infra/export-data`, `POST /api/infra/import-data`, `GET /api/infra/storage/files/count`, `GET /api/infra/storage/export`, `POST /api/infra/storage/import`.
- UI: `/crm/admin/infra` — admin only.
- CRM use case: disaster recovery (export/import data + storage), engine selection (Baileys vs Puppeteer), safe restart.

### 15.2 Statistics (3)
- `GET /api/stats/overview`, `GET /api/stats/messages`, `GET /api/stats/sessions/:sessionId`.
- UI: dashboard tiles + Chart.js line/bar charts for last-30-days.

### 15.3 Auth & API Keys (7)
- `POST /api/auth/api-keys` — Create (admin only).
- `GET /api/auth/api-keys` — List.
- `GET /api/auth/api-keys/:id` — Get.
- `PUT /api/auth/api-keys/:id` — Update.
- `DELETE /api/auth/api-keys/:id` — Delete.
- `POST /api/auth/api-keys/:id/revoke` — Revoke.
- `POST /api/auth/validate` — Validate (used in CRM settings to test a key).
- UI: `/crm/admin/api-keys`. Show key **once** on creation with copy-to-clipboard.

### 15.4 Audit Logs (1)
- `GET /api/audit?action=&severity=&sessionId=&apiKeyId=&limit=&offset=`.
- UI: filterable table; export CSV.

### 15.5 Health (3)
- `GET /api/health`, `GET /api/health/live`, `GET /api/health/ready`.
- Wire into Next.js `/api/health/openwa` and a status banner in CRM.

### 15.6 Settings (2)
- `GET /api/settings`, `PUT /api/settings` (501).
- UI: read-only display of upstream settings.

---

## 16. MASTER ENDPOINT CHECKLIST (THE AGENT MAY NOT STOP UNTIL EVERY ROW IS ✅)

> Method / Path / Tag / Implemented? / DB? / API? / UI? / Use case documented?

### SESSIONS (16)
| # | Method | Path | DB | API | UI | UseCase |
|---|---|---|---|---|---|---|
| 1 | POST | `/api/sessions` | ☐ | ☐ | ☐ | ☐ |
| 2 | GET | `/api/sessions` | ☐ | ☐ | ☐ | ☐ |
| 3 | GET | `/api/sessions/:id` | ☐ | ☐ | ☐ | ☐ |
| 4 | DELETE | `/api/sessions/:id` | ☐ | ☐ | ☐ | ☐ |
| 5 | POST | `/api/sessions/:id/start` | ☐ | ☐ | ☐ | ☐ |
| 6 | POST | `/api/sessions/:id/stop` | ☐ | ☐ | ☐ | ☐ |
| 7 | POST | `/api/sessions/:id/force-kill` | ☐ | ☐ | ☐ | ☐ |
| 8 | GET | `/api/sessions/:id/qr` | ☐ | ☐ | ☐ | ☐ |
| 9 | POST | `/api/sessions/:id/pairing-code` | ☐ | ☐ | ☐ | ☐ |
| 10 | GET | `/api/sessions/:id/groups` | ☐ | ☐ | ☐ | ☐ |
| 11 | GET | `/api/sessions/:id/chats` | ☐ | ☐ | ☐ | ☐ |
| 12 | POST | `/api/sessions/:id/chats/read` | ☐ | ☐ | ☐ | ☐ |
| 13 | POST | `/api/sessions/:id/chats/unread` | ☐ | ☐ | ☐ | ☐ |
| 14 | POST | `/api/sessions/:id/chats/delete` | ☐ | ☐ | ☐ | ☐ |
| 15 | POST | `/api/sessions/:id/chats/typing` | ☐ | ☐ | ☐ | ☐ |
| 16 | GET | `/api/sessions/stats/overview` | ☐ | ☐ | ☐ | ☐ |

### MESSAGES (22)
| # | Method | Path | DB | API | UI | UseCase |
|---|---|---|---|---|---|---|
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
| 27 | POST | `/api/sessions/:sessionId/messages/send-product` | ☐ | ☐ | ☐ | ☐ |
| 28 | POST | `/api/sessions/:sessionId/messages/send-catalog` | ☐ | ☐ | ☐ | ☐ |
| 29 | POST | `/api/sessions/:sessionId/messages/reply` | ☐ | ☐ | ☐ | ☐ |
| 30 | POST | `/api/sessions/:sessionId/messages/forward` | ☐ | ☐ | ☐ | ☐ |
| 31 | POST | `/api/sessions/:sessionId/messages/react` | ☐ | ☐ | ☐ | ☐ |
| 32 | GET | `/api/sessions/:sessionId/messages/:chatId/history` | ☐ | ☐ | ☐ | ☐ |
| 33 | GET | `/api/sessions/:sessionId/messages/:chatId/:msgId/reactions` | ☐ | ☐ | ☐ | ☐ |
| 34 | POST | `/api/sessions/:sessionId/messages/delete` | ☐ | ☐ | ☐ | ☐ |
| 35 | POST | `/api/sessions/:sessionId/messages/send-bulk` | ☐ | ☐ | ☐ | ☐ |
| 36 | GET | `/api/sessions/:sessionId/messages/batch/:batchId` | ☐ | ☐ | ☐ | ☐ |
| 37 | POST | `/api/sessions/:sessionId/messages/batch/:batchId/cancel` | ☐ | ☐ | ☐ | ☐ |
| 38 | POST | `/api/webhooks/openwa` (CRM inbound) | ☐ | ☐ | ☐ | ☐ |

### WEBHOOKS (8)
| # | Method | Path | DB | API | UI | UseCase |
|---|---|---|---|---|---|---|
| 39 | POST | `/api/sessions/:sessionId/webhooks` | ☐ | ☐ | ☐ | ☐ |
| 40 | GET | `/api/sessions/:sessionId/webhooks` | ☐ | ☐ | ☐ | ☐ |
| 41 | GET | `/api/sessions/:sessionId/webhooks/:id` | ☐ | ☐ | ☐ | ☐ |
| 42 | PUT | `/api/sessions/:sessionId/webhooks/:id` | ☐ | ☐ | ☐ | ☐ |
| 43 | DELETE | `/api/sessions/:sessionId/webhooks/:id` | ☐ | ☐ | ☐ | ☐ |
| 44 | POST | `/api/sessions/:sessionId/webhooks/:id/test` | ☐ | ☐ | ☐ | ☐ |
| 45 | GET | `/api/webhooks/delivery-failures` | ☐ | ☐ | ☐ | ☐ |
| 46 | GET | `/api/webhooks` | ☐ | ☐ | ☐ | ☐ |

### CONTACTS (7)
| # | Method | Path | DB | API | UI | UseCase |
|---|---|---|---|---|---|---|
| 47 | GET | `/api/sessions/:sessionId/contacts` | ☐ | ☐ | ☐ | ☐ |
| 48 | GET | `/api/sessions/:sessionId/contacts/:contactId` | ☐ | ☐ | ☐ | ☐ |
| 49 | GET | `/api/sessions/:sessionId/contacts/check/:number` | ☐ | ☐ | ☐ | ☐ |
| 50 | GET | `/api/sessions/:sessionId/contacts/:contactId/profile-picture` | ☐ | ☐ | ☐ | ☐ |
| 51 | GET | `/api/sessions/:sessionId/contacts/:contactId/phone` | ☐ | ☐ | ☐ | ☐ |
| 52 | POST | `/api/sessions/:sessionId/contacts/:contactId/block` | ☐ | ☐ | ☐ | ☐ |
| 53 | DELETE | `/api/sessions/:sessionId/contacts/:contactId/block` | ☐ | ☐ | ☐ | ☐ |

### GROUPS (12)
| # | Method | Path | DB | API | UI | UseCase |
|---|---|---|---|---|---|---|
| 54 | GET | `/api/sessions/:sessionId/groups` | ✅ | ✅ | ☐ | ☐ |
| 55 | POST | `/api/sessions/:sessionId/groups` | ✅ | ✅ | ☐ | ☐ |
| 56 | GET | `/api/sessions/:sessionId/groups/:groupId` | ✅ | ✅ | ☐ | ☐ |
| 57 | POST | `/api/sessions/:sessionId/groups/:groupId/participants` | ✅ | ✅ | ☐ | ☐ |
| 58 | DELETE | `/api/sessions/:sessionId/groups/:groupId/participants` | ✅ | ✅ | ☐ | ☐ |
| 59 | POST | `/api/sessions/:sessionId/groups/:groupId/participants/promote` | ✅ | ✅ | ☐ | ☐ |
| 60 | POST | `/api/sessions/:sessionId/groups/:groupId/participants/demote` | ✅ | ✅ | ☐ | ☐ |
| 61 | PUT | `/api/sessions/:sessionId/groups/:groupId/subject` | ✅ | ✅ | ☐ | ☐ |
| 62 | PUT | `/api/sessions/:sessionId/groups/:groupId/description` | ✅ | ✅ | ☐ | ☐ |
| 63 | POST | `/api/sessions/:sessionId/groups/:groupId/leave` | ✅ | ✅ | ☐ | ☐ |
| 64 | GET | `/api/sessions/:sessionId/groups/:groupId/invite-code` | ✅ | ✅ | ☐ | ☐ |
| 65 | POST | `/api/sessions/:sessionId/groups/:groupId/invite-code/revoke` | ✅ | ✅ | ☐ | ☐ |

### LABELS (5)
| 66 | GET | `/api/sessions/:sessionId/labels` | ✅ | ✅ | ☐ | ☐ |
| 67 | GET | `/api/sessions/:sessionId/labels/:labelId` | ✅ | ✅ | ☐ | ☐ |
| 68 | GET | `/api/sessions/:sessionId/labels/chat/:chatId` | ✅ | ✅ | ☐ | ☐ |
| 69 | POST | `/api/sessions/:sessionId/labels/chat/:chatId` | ✅ | ✅ | ☐ | ☐ |
| 70 | DELETE | `/api/sessions/:sessionId/labels/chat/:chatId/:labelId` | ✅ | ✅ | ☐ | ☐ |

### CHANNELS (5)
| 71 | GET | `/api/sessions/:sessionId/channels` | ☐ | ☐ | ☐ | ☐ |
| 72 | GET | `/api/sessions/:sessionId/channels/:channelId` | ☐ | ☐ | ☐ | ☐ |
| 73 | DELETE | `/api/sessions/:sessionId/channels/:channelId` | ☐ | ☐ | ☐ | ☐ |
| 74 | GET | `/api/sessions/:sessionId/channels/:channelId/messages` | ☐ | ☐ | ☐ | ☐ |
| 75 | POST | `/api/sessions/:sessionId/channels/subscribe` | ☐ | ☐ | ☐ | ☐ |

### STATUS (6)
| 76 | GET | `/api/sessions/:sessionId/status` | ☐ | ☐ | ☐ | ☐ |
| 77 | GET | `/api/sessions/:sessionId/status/:contactId` | ☐ | ☐ | ☐ | ☐ |
| 78 | POST | `/api/sessions/:sessionId/status/send-text` | ☐ | ☐ | ☐ | ☐ |
| 79 | POST | `/api/sessions/:sessionId/status/send-image` | ☐ | ☐ | ☐ | ☐ |
| 80 | POST | `/api/sessions/:sessionId/status/send-video` | ☐ | ☐ | ☐ | ☐ |
| 81 | DELETE | `/api/sessions/:sessionId/status/:statusId` | ☐ | ☐ | ☐ | ☐ |

### CATALOG (3)
| 82 | GET | `/api/sessions/:sessionId/catalog` | ☐ | ☐ | ☐ | ☐ |
| 83 | GET | `/api/sessions/:sessionId/catalog/products` | ☐ | ☐ | ☐ | ☐ |
| 84 | GET | `/api/sessions/:sessionId/catalog/products/:productId` | ☐ | ☐ | ☐ | ☐ |

### TEMPLATES (5)
| 85 | POST | `/api/sessions/:sessionId/templates` | ☐ | ☐ | ☐ | ☐ |
| 86 | GET | `/api/sessions/:sessionId/templates` | ☐ | ☐ | ☐ | ☐ |
| 87 | GET | `/api/sessions/:sessionId/templates/:id` | ☐ | ☐ | ☐ | ☐ |
| 88 | PUT | `/api/sessions/:sessionId/templates/:id` | ☐ | ☐ | ☐ | ☐ |
| 89 | DELETE | `/api/sessions/:sessionId/templates/:id` | ☐ | ☐ | ☐ | ☐ |

### PLUGINS (14)
| 90 | GET | `/api/plugins` | ☐ | ☐ | ☐ | ☐ |
| 91 | POST | `/api/plugins/install` | ☐ | ☐ | ☐ | ☐ |
| 92 | POST | `/api/plugins/install-url` | ☐ | ☐ | ☐ | ☐ |
| 93 | GET | `/api/plugins/catalog` | ☐ | ☐ | ☐ | ☐ |
| 94 | GET | `/api/plugins/:id` | ☐ | ☐ | ☐ | ☐ |
| 95 | DELETE | `/api/plugins/:id` | ☐ | ☐ | ☐ | ☐ |
| 96 | POST | `/api/plugins/:id/enable` | ☐ | ☐ | ☐ | ☐ |
| 97 | POST | `/api/plugins/:id/disable` | ☐ | ☐ | ☐ | ☐ |
| 98 | PUT | `/api/plugins/:id/config` | ☐ | ☐ | ☐ | ☐ |
| 99 | GET | `/api/plugins/:id/config-ui` | ☐ | ☐ | ☐ | ☐ |
| 100 | PUT | `/api/plugins/:id/config/:sessionId` | ☐ | ☐ | ☐ | ☐ |
| 101 | PUT | `/api/plugins/:id/sessions` | ☐ | ☐ | ☐ | ☐ |
| 102 | POST | `/api/plugins/:id/update` | ☐ | ☐ | ☐ | ☐ |
| 103 | GET | `/api/plugins/:id/health` | ☐ | ☐ | ☐ | ☐ |

### INFRA (12)
| 104–115 | `/api/infra/*` (12 endpoints) | ☐ each | ☐ | ☐ | ☐ |

### STATS (3)
| 116 | GET | `/api/stats/overview` | ☐ | ☐ | ☐ | ☐ |
| 117 | GET | `/api/stats/messages` | ☐ | ☐ | ☐ | ☐ |
| 118 | GET | `/api/stats/sessions/:sessionId` | ☐ | ☐ | ☐ | ☐ |

### AUTH (7)
| 119 | POST | `/api/auth/api-keys` | ☐ | ☐ | ☐ | ☐ |
| 120 | GET | `/api/auth/api-keys` | ☐ | ☐ | ☐ | ☐ |
| 121 | GET | `/api/auth/api-keys/:id` | ☐ | ☐ | ☐ | ☐ |
| 122 | PUT | `/api/auth/api-keys/:id` | ☐ | ☐ | ☐ | ☐ |
| 123 | DELETE | `/api/auth/api-keys/:id` | ☐ | ☐ | ☐ | ☐ |
| 124 | POST | `/api/auth/api-keys/:id/revoke` | ☐ | ☐ | ☐ | ☐ |
| 125 | POST | `/api/auth/validate` | ☐ | ☐ | ☐ | ☐ |

### AUDIT (1)
| 126 | GET | `/api/audit` | ☐ | ☐ | ☐ | ☐ |

### HEALTH (3)
| 127 | GET | `/api/health` | ☐ | ☐ | ☐ | ☐ |
| 128 | GET | `/api/health/live` | ☐ | ☐ | ☐ | ☐ |
| 129 | GET | `/api/health/ready` | ☐ | ☐ | ☐ | ☐ |

### SETTINGS (2)
| 130 | GET | `/api/settings` | ☐ | ☐ | ☐ | ☐ |
| 131 | PUT | `/api/settings` | ☐ | ☐ | ☐ | ☐ |

**Total: 131 endpoint rows × 4 deliverables = 524 boxes.** No box may remain ☐ when the agent concludes.

---

## 17. CRM-SPECIFIC USE CASES (must be implemented as workflows)

> Each use case ties together multiple endpoints into a finished business flow.

1. **New patient onboarding**
   - Customer created in CRM → auto-create WhatsApp contact (`contacts/check/:number`) → send welcome template (`send-template`) → log audit.
2. **Order confirmation**
   - Order paid in ERP → enqueue `send-template` "order-confirmation" with `{customer, orderId, total}` → mark `status='sent'` after `message.sent` webhook.
3. **Appointment reminder**
   - Cron 24h before appointment → `send-template` "appointment-reminder" → if customer replies "YES", push to agent's inbox via `message.received` webhook.
4. **Prescription refill**
   - Refill due scheduled job → fetch customer → use `messages/send-document` with PDF URL.
5. **Pharmacy locator**
   - Inbound "where is nearest store?" → chatbot picks branch → `messages/send-location`.
6. **Bulk campaign**
   - Marketing campaign UI → CSV upload → BullMQ job chain using `send-bulk` → progress visible in `/crm/whatsapp/campaigns`.
7. **Number verification before campaign**
   - On CSV upload → for each row `contacts/check/:number` → split valid/invalid lists → only valid are queued.
8. **Group support desk**
   - Create group per specialty (e.g., "Diabetes Care") → staff assigned via `participants/promote`.
9. **Status marketing**
   - Daily `status/send-image` with promo flyer from S3.
10. **Audit & compliance**
    - Admin opens `/crm/admin/audit` → filter by `severity=error` → drill into failed message → re-send button → audit entry added.
11. **API key rotation**
    - Admin creates new `api-keys` → updates env → revokes old → verified via `auth/validate`.
12. **Session auto-reconnect**
    - On `session.disconnected` webhook with retryable reason → call `sessions/:id/start` (max 3 with backoff) → if still failing, mark session `ERROR` and notify.
13. **Profile picture sync**
    - On contact open → if no cached `profilePicUrl` → call `contacts/:id/profile-picture` → store S3 URL.
14. **GDPR purge**
    - Customer requests deletion → confirm identity → `chats/delete` + remove from DB.
15. **Inbound routing**
    - `message.received` webhook → match `@lid` → resolve phone → link to CRM customer → if not assigned, route to default queue group.

---

## 18. TEST PLAN (verify before stopping)

- **Unit:** Vitest on services, zod schemas, retry logic.
- **Integration:** supertest/Playwright hitting `/api/whatsapp/*` against a mocked OpenWA server.
- **E2E:** Two CRM users, one real session → live WhatsApp messages flow inbox-to-inbox.
- **Load:** 100-message bulk with 3s delay → assert ordering, no duplicates, audit complete.
- **Webhook idempotency:** send same webhook 5 times → DB updated once.
- **Security:** invalid signature → 401; expired API key → 401; IP allowlist blocked → 403.

---

## 19. ACCEPTANCE CRITERIA — THE AGENT IS NOT DONE UNTIL ALL ARE TRUE

- [ ] Every row in Section 16 is checked (DB + API + UI + UseCase).
- [ ] All Zod schemas validated by Vitest.
- [ ] All React pages render successfully in Playwright.
- [ ] No TODO / FIXME / "implement later" remains in the codebase.
- [ ] `npm run build` exits 0; `npm run test` exits 0; `npm run typecheck` exits 0.
- [ ] Webhook signature verification passes against mocked + real payloads.
- [ ] Bulk send of 100 messages completes with correct audit + broadcasts collection rows.
- [ ] All CRM use cases in Section 17 have at least one passing test.
- [ ] No file is created or modified outside this repo's scope.
- [ ] README documents all environment variables, run instructions, deployment, rollback.

---

## 20. REPORT-BACK FORMAT (the agent must produce this at the end)

```
✅ Implementation complete.
Endpoints implemented: 131/131
Use cases implemented: 15/15
Tests: X passing
Build: green
Typecheck: green
Coverage: NN%
Remaining work: NONE
```

If a single box is left unchecked, the agent is instructed to continue until the format above can be printed verbatim.

---

### END OF INSTRUCTIONS — BEGIN IMPLEMENTATION
