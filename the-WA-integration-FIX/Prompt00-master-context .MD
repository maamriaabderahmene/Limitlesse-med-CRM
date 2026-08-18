# prompt01 — Codebase Audit: Map All WhatsApp-Related Files

## Goal
Before touching anything, understand exactly what exists. Map every file that touches WhatsApp: API calls to OpenWA, state management, UI components, webhook handling, and type definitions.

## Instructions

### Step 1 — Find all WhatsApp-related files

Run these searches across the codebase and list every file with its path:

```bash
# Find files with openwa / whatsapp in the name
find . -type f \( -name "*.ts" -o -name "*.tsx" \) | xargs grep -l "whatsapp\|openwa\|OPENWA\|WHATSAPP" 2>/dev/null | grep -v node_modules | grep -v .next

# Find files that call the OpenWA API
grep -r "whatsapp.mmpharma.dev\|/api/sessions\|send-text\|send-image\|send-video\|send-audio\|send-document\|send-sticker" --include="*.ts" --include="*.tsx" -l | grep -v node_modules

# Find webhook route handlers
find . -path "*/api/webhook*" -o -path "*/webhook*" | grep -v node_modules | grep -v .next

# Find Zustand stores touching WhatsApp
grep -r "useWhatsApp\|whatsappStore\|chatStore\|messageStore\|sessionStore" --include="*.ts" --include="*.tsx" -l | grep -v node_modules
```

### Step 2 — For each file found, read it completely and document

For every file, write a brief summary:
- **Path**: `src/...`
- **Purpose**: What it does
- **Problems spotted**: Any bugs, incorrect API calls, wrong field names, missing webhook handling, wrong response parsing

### Step 3 — Audit checklist (answer each question)

**API call layer:**
- [ ] Is `X-API-Key` header used everywhere (never `?apiKey=` in URL)?
- [ ] Are responses read without envelope (`response.id` not `response.data.id`)?
- [ ] Are message timestamps treated as **epoch numbers** (not ISO strings)?
- [ ] Is media DTO flat (`url` or `base64` at top level, never `{ image: { url } }`)?

**Send functions:**
- [ ] Is `chatId` in format `<phone>@c.us` for DMs or `<id>@g.us` for groups?
- [ ] For `send-image`/`send-video`/`send-document`/`send-audio` — is the body flat (`chatId`, `url`, `caption`)?
- [ ] For `reply` — are `chatId`, `quotedMessageId`, and `text` all present?
- [ ] For `forward` — are `fromChatId`, `toChatId`, and `messageId` all present?
- [ ] For `react` — are `chatId`, `messageId`, and `emoji` all present?

**Webhook:**
- [ ] Is there a POST route handler at `/api/webhook/openwa` (or similar)?
- [ ] Does it handle `message.received`, `message.sent`, `message.ack`, `message.reaction`, `message.revoked`?
- [ ] Is the webhook registered with OpenWA for the session (via `POST /api/sessions/:id/webhooks`)?

**State management:**
- [ ] Is there a Zustand store for messages/chats?
- [ ] Does the store get updated by webhook events in real time?
- [ ] Are messages ordered oldest-first for display (WhatsApp Web UX)?

**Message history:**
- [ ] Is the history endpoint `GET /api/sessions/:sessionId/messages/:chatId/history` used for initial load?
- [ ] Is `GET /api/sessions/:sessionId/messages?chatId=...` used for persisted messages?
- [ ] Are messages sorted by `timestamp` ASC for display (oldest at top)?

**Media:**
- [ ] Is `message.hasMedia === true` checked before trying to render media?
- [ ] Is `message.media.data` (base64) used for inline preview when available?
- [ ] Is `message.media.mimetype` checked to decide which renderer to show?

**Reactions:**
- [ ] When reacting, is the `messageId` the WhatsApp native `id` (e.g. `true_628...@c.us_3EB0...`), NOT the MongoDB `_id`?
- [ ] Same check for reply's `quotedMessageId` and forward's `messageId`?

### Step 4 — Create a findings report

Write a markdown report at the end with:
1. List of all relevant files
2. The exact bugs found per file
3. Priority order of what to fix (most broken first)

This report will guide all subsequent prompts.

## What to NOT change in this prompt
This is read-only audit. Do not modify any file. Only read and report.