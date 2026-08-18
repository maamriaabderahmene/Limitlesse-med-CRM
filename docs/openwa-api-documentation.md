# OpenWA API Documentation

**Base URL:** `https://whatsapp.mmpharma.dev/api`

**Version:** 0.7.12

**Authentication:** `X-API-Key` header (API Key)

---

## Table of Contents

1. [Health](#health)
2. [Auth / API Keys](#auth--api-keys)
3. [Sessions](#sessions)
4. [Messages](#messages)
5. [Webhooks](#webhooks)
6. [Contacts](#contacts)
7. [Groups](#groups)
8. [Templates](#templates)
9. [Labels](#labels)
10. [Channels](#channels)
11. [Settings](#settings)
12. [Infrastructure](#infrastructure)
13. [Statistics](#statistics)
14. [Status](#status)
15. [Catalog](#catalog)
16. [Plugins](#plugins)
17. [Audit Logs](#audit-logs)

---

## Health

### `GET /api/health`
Basic health check.

### `GET /api/health/live`
Liveness probe for Kubernetes.

### `GET /api/health/ready`
Readiness probe — verifies the auth/audit + data databases respond. Returns `503` if a dependency is down.

---

## Auth / API Keys

All auth endpoints require `admin` role.

### `POST /api/auth/api-keys`
Create a new API key.

**Request body:**
```json
{
  "name": "Production Bot",
  "role": "operator",
  "allowedIps": ["192.168.1.1", "10.0.0.0/8"],
  "allowedSessions": ["session-uuid-1"],
  "expiresAt": "2027-12-31T23:59:59Z"
}
```

**Roles:** `admin`, `operator`, `viewer`

**Response (201):** Returns the full API key (only shown once at creation).

### `GET /api/auth/api-keys`
List all API keys.

### `GET /api/auth/api-keys/{id}`
Get API key details.

### `PUT /api/auth/api-keys/{id}`
Update API key (name, role, allowedIps, allowedSessions, expiresAt).

### `DELETE /api/auth/api-keys/{id}`
Delete an API key.

### `POST /api/auth/api-keys/{id}/revoke`
Revoke an API key.

### `POST /api/auth/validate`
Validate an API key. Pass `X-API-Key` header.

---

## Sessions

### `POST /api/sessions`
Create a new WhatsApp session.

**Request body:**
```json
{
  "name": "my-bot",
  "config": { "autoReconnect": true },
  "proxyUrl": "http://proxy.example.com:8080",
  "proxyType": "http"
}
```

**Name:** 3-50 chars, alphanumeric and hyphens only.

**Response (201):** `SessionResponseDto`

### `GET /api/sessions`
List all sessions.

**Query params:** `limit` (1-1000, default 1000), `offset`

### `GET /api/sessions/{id}`
Get session by ID.

### `DELETE /api/sessions/{id}`
Delete a session.

### `POST /api/sessions/{id}/start`
Start a session and initialize WhatsApp connection.
- Returns `400` if already started.

### `POST /api/sessions/{id}/stop`
Stop a session and disconnect WhatsApp.

### `POST /api/sessions/{id}/force-kill`
Force-kill a stuck session (SIGKILL its wedged engine, then tear it down).

### `GET /api/sessions/{id}/qr`
Get QR code for session authentication.

**Response:**
```json
{
  "qrCode": "data:image/png;base64,...",
  "status": "qr_ready"
}
```

### `POST /api/sessions/{id}/pairing-code`
Request an 8-char pairing code to link via phone number (alternative to QR).

**Request body:**
```json
{
  "phoneNumber": "628123456789"
}
```

**Response:**
```json
{
  "pairingCode": "ABCD1234",
  "status": "qr_ready"
}
```

### `GET /api/sessions/{id}/groups`
Get all groups for a session.

### `GET /api/sessions/{id}/chats`
Get active chats for a session (most recent first).

### `POST /api/sessions/{id}/chats/read`
Mark a chat as read/seen.

### `POST /api/sessions/{id}/chats/unread`
Mark a chat as unread.

### `POST /api/sessions/{id}/chats/delete`
Delete a chat from the chat list.

### `POST /api/sessions/{id}/chats/typing`
Send typing/recording presence indicator to a chat (use `"paused"` to clear it).

**States:** `typing`, `recording`, `paused`

### `GET /api/sessions/stats/overview`
Get session statistics including counts and memory usage.

### Session Statuses
- `created` – Session record created but not started
- `initializing` – Starting up the engine
- `qr_ready` – QR code is ready to scan
- `authenticating` – Scanning or pairing in progress
- `ready` – Connected and ready
- `disconnected` – Disconnected (will auto-reconnect if enabled)
- `failed` – Terminal failure

---

## Messages

### `GET /api/sessions/{sessionId}/messages`
Get message history for a session.

**Query params:** `chatId`, `from`, `limit` (default 50), `offset`

### `POST /api/sessions/{sessionId}/messages/send-text`
Send a text message.

```json
{
  "chatId": "628123456789@c.us",
  "text": "Hello from OpenWA!"
}
```

### `POST /api/sessions/{sessionId}/messages/send-template`
Render a stored text template and send it as a text message.

```json
{
  "chatId": "628123456789@c.us",
  "templateId": "b1c2d3e4-...",
  "templateName": "order-confirmation",
  "vars": { "customer": "Alice", "orderId": "1234" }
}
```

### `POST /api/sessions/{sessionId}/messages/send-image`
Send an image message.

### `POST /api/sessions/{sessionId}/messages/send-video`
Send a video message.

### `POST /api/sessions/{sessionId}/messages/send-audio`
Send an audio/voice message.

### `POST /api/sessions/{sessionId}/messages/send-document`
Send a document/file.

### `POST /api/sessions/{sessionId}/messages/send-location`
Send a location message.

```json
{
  "chatId": "628123456789@c.us",
  "latitude": -6.2088,
  "longitude": 106.8456,
  "description": "Location",
  "address": "Jakarta"
}
```

### `POST /api/sessions/{sessionId}/messages/send-contact`
Send a contact card.

### `POST /api/sessions/{sessionId}/messages/send-sticker`
Send a sticker message.

### `POST /api/sessions/{sessionId}/messages/reply`
Reply to a message.

```json
{
  "chatId": "628123456789@c.us",
  "quotedMessageId": "true_...",
  "text": "This is a reply"
}
```

### `POST /api/sessions/{sessionId}/messages/forward`
Forward a message to another chat.

### `POST /api/sessions/{sessionId}/messages/react`
Add or remove a reaction to a message.

```json
{
  "chatId": "628123456789@c.us",
  "messageId": "true_...",
  "emoji": "👍"
}
```

### `GET /api/sessions/{sessionId}/messages/{chatId}/history`
Fetch chat history live from WhatsApp (bypasses local DB). Useful for retrieving messages that arrived before the gateway was started.

**Query params:** `limit` (default 50), `includeMedia` (boolean, slower), `deep` (raises limit ceiling to 2000)

### `GET /api/sessions/{sessionId}/messages/{chatId}/{messageId}/reactions`
Get reactions for a specific message.

### `POST /api/sessions/{sessionId}/messages/delete`
Delete a message (set `forEveryone: true` to delete for everyone).

### `POST /api/sessions/{sessionId}/messages/send-bulk`
Send messages to multiple recipients (async batch processing, max 100 messages per request).

```json
{
  "batchId": "custom-id",
  "messages": [
    {
      "chatId": "628123456789@c.us",
      "type": "text",
      "content": { "text": "Hello!" }
    }
  ],
  "options": {
    "delayBetweenMessages": 3000,
    "randomizeDelay": true,
    "stopOnError": false
  }
}
```

### `GET /api/sessions/{sessionId}/messages/batch/{batchId}`
Get batch processing status.

### `POST /api/sessions/{sessionId}/messages/batch/{batchId}/cancel`
Cancel a running batch.

### Media Message DTO
All media messages (`send-image`, `send-video`, `send-audio`, `send-document`, `send-sticker`) accept:
```json
{
  "chatId": "628123456789@c.us",
  "url": "https://example.com/image.jpg",
  "base64": "...",
  "mimetype": "image/jpeg",
  "filename": "image.jpg",
  "caption": "Check this out!"
}
```

Either `url` or `base64` + `mimetype` must be provided.

---

## Webhooks

### `POST /api/sessions/{sessionId}/webhooks`
Create a webhook for the session.

```json
{
  "url": "https://your-server.com/webhook",
  "events": ["message.received", "session.status"],
  "secret": "your-secret-key",
  "headers": { "X-Custom-Header": "value" },
  "filters": {
    "conditions": [
      { "field": "sender", "operator": "is", "value": ["1234567890@c.us"] },
      { "field": "body", "operator": "contains", "value": "invoice" }
    ]
  },
  "retryCount": 3
}
```

### `GET /api/sessions/{sessionId}/webhooks`
List all webhooks for a session.

### `GET /api/sessions/{sessionId}/webhooks/{id}`
Get a webhook by ID.

### `PUT /api/sessions/{sessionId}/webhooks/{id}`
Update a webhook.

### `DELETE /api/sessions/{sessionId}/webhooks/{id}`
Delete a webhook.

### `POST /api/sessions/{sessionId}/webhooks/{id}/test`
Test a webhook by sending a test payload.

### `GET /api/webhooks`
List webhooks visible to the calling key (scoped to its allowed sessions).

### `GET /api/webhooks/delivery-failures`
List permanently-failed webhook deliveries (all retries exhausted).

**Query params:** `sessionId`, `limit`, `offset`

### Webhook Events
| Event | Description |
|-------|-------------|
| `message.received` | A new message was received |
| `message.sent` | A message was sent successfully |
| `message.ack` | Message delivery acknowledgement |
| `message.failed` | Message sending failed |
| `message.revoked` | A message was revoked/deleted by the sender |
| `message.reaction` | A reaction was added/removed |
| `session.status` | Session status changed |
| `session.qr` | QR code updated |
| `session.authenticated` | Session authenticated successfully |
| `session.disconnected` | Session disconnected |
| `group.join` | Someone joined a group |
| `group.leave` | Someone left a group |
| `group.update` | Group settings updated |

Use `*` to subscribe to all events.

### Webhook Filters
Filters allow smart pre-filtering of webhook events. Conditions:
- **field:** The event field to check (e.g., `sender`, `body`, `chatId`)
- **operator:** `is` (exact match), `contains` (substring), `startsWith`, `endsWith`, `regex`
- **value:** Array of values (OR logic within array, AND across conditions)

### Security
The webhook `secret` enables HMAC-SHA256 signature verification. Each webhook request includes:
- `X-Webhook-Signature`: HMAC-SHA256 hex digest of the request body

---

## Contacts

### `GET /api/sessions/{sessionId}/contacts`
Get all contacts for a session.

### `GET /api/sessions/{sessionId}/contacts/{contactId}`
Get a specific contact by ID (e.g., `628xxx@c.us`).

### `GET /api/sessions/{sessionId}/contacts/check/{number}`
Check if a phone number exists on WhatsApp.

### `GET /api/sessions/{sessionId}/contacts/{contactId}/profile-picture`
Get profile picture URL for a contact.

### `GET /api/sessions/{sessionId}/contacts/{contactId}/phone`
Resolve a contact ID (e.g. an `@lid`) to a phone number — best-effort.

### `POST /api/sessions/{sessionId}/contacts/{contactId}/block`
Block a contact.

### `DELETE /api/sessions/{sessionId}/contacts/{contactId}/unblock`
Unblock a contact.

---

## Groups

### `GET /api/sessions/{sessionId}/groups`
Get all groups for a session.

### `POST /api/sessions/{sessionId}/groups`
Create a new group.

```json
{
  "name": "My Group",
  "participants": ["628123456789@c.us"]
}
```

### `GET /api/sessions/{sessionId}/groups/{groupId}`
Get detailed group info with participants.

### `POST /api/sessions/{sessionId}/groups/{groupId}/participants`
Add participants to a group.

### `DELETE /api/sessions/{sessionId}/groups/{groupId}/participants`
Remove participants from a group.

### `POST /api/sessions/{sessionId}/groups/{groupId}/participants/promote`
Promote participants to admin.

### `POST /api/sessions/{sessionId}/groups/{groupId}/participants/demote`
Demote participants from admin.

### `PUT /api/sessions/{sessionId}/groups/{groupId}/subject`
Change group name/subject.

### `PUT /api/sessions/{sessionId}/groups/{groupId}/description`
Change group description.

### `POST /api/sessions/{sessionId}/groups/{groupId}/leave`
Leave a group.

### `GET /api/sessions/{sessionId}/groups/{groupId}/invite-code`
Get group invite code/link.

### `POST /api/sessions/{sessionId}/groups/{groupId}/invite-code/revoke`
Revoke and regenerate invite code.

---

## Templates

### `POST /api/sessions/{sessionId}/templates`
Create a message template.

```json
{
  "name": "order-confirmation",
  "body": "Hi {{customer}}, your order {{orderId}} has shipped.",
  "header": "OpenWA Store",
  "footer": "Reply STOP to unsubscribe."
}
```

### `GET /api/sessions/{sessionId}/templates`
List all templates for a session.

### `GET /api/sessions/{sessionId}/templates/{id}`
Get a template by ID.

### `PUT /api/sessions/{sessionId}/templates/{id}`
Update a template.

### `DELETE /api/sessions/{sessionId}/templates/{id}`
Delete a template.

---

## Labels (WhatsApp Business only)

### `GET /api/sessions/{sessionId}/labels`
Get all labels.

### `GET /api/sessions/{sessionId}/labels/{labelId}`
Get a specific label by ID.

### `GET /api/sessions/{sessionId}/labels/chat/{chatId}`
Get labels for a specific chat.

### `POST /api/sessions/{sessionId}/labels/chat/{chatId}`
Add a label to a chat.

```json
{ "labelId": "label-uuid" }
```

### `DELETE /api/sessions/{sessionId}/labels/chat/{chatId}/{labelId}`
Remove a label from a chat.

---

## Channels

### `GET /api/sessions/{sessionId}/channels`
Get all subscribed channels/newsletters.

### `GET /api/sessions/{sessionId}/channels/{channelId}`
Get a specific channel by ID.

### `DELETE /api/sessions/{sessionId}/channels/{channelId}`
Unsubscribe from a channel.

### `GET /api/sessions/{sessionId}/channels/{channelId}/messages`
Get messages from a channel.

### `POST /api/sessions/{sessionId}/channels/subscribe`
Subscribe to a channel using invite code.

```json
{ "inviteCode": "ABC123xyz" }
```

---

## Settings

### `GET /api/settings`
Get application settings.

### `PUT /api/settings`
Settings are read-only at runtime (environment-derived). Returns `501`.

---

## Infrastructure

### `GET /api/infra/status`
Get infrastructure status.

### `GET /api/infra/engines`
Get available WhatsApp engines.

### `GET /api/infra/engines/current`
Get current active engine.

### `GET /api/infra/config`
Read the saved infrastructure configuration (secrets omitted).

### `PUT /api/infra/config`
Save infrastructure configuration to `.env` file.

### `POST /api/infra/restart`
Request server restart with Docker orchestration.

### `GET /api/infra/health`
Health check endpoint.

### `GET /api/infra/export-data`
Export all data from Data DB for migration.

### `POST /api/infra/import-data`
Import data to Data DB (replaces existing data).

### `GET /api/infra/storage/files/count`
Get file count in current storage.

### `GET /api/infra/storage/export`
Export all storage files as tar.gz.

### `POST /api/infra/storage/import`
Import storage files from tar.gz.

---

## Statistics

### `GET /api/stats/overview`
Get overall statistics.

### `GET /api/stats/messages`
Get message statistics with time series.

### `GET /api/stats/sessions/{sessionId}`
Get statistics for a specific session.

---

## Status (Stories)

### `GET /api/sessions/{sessionId}/status`
Get all contact status updates.

### `GET /api/sessions/{sessionId}/status/{contactId}`
Get status updates from a specific contact.

### `POST /api/sessions/{sessionId}/status/send-text`
Post a text status (Baileys engine only).

### `POST /api/sessions/{sessionId}/status/send-image`
Post an image status (Baileys only).

### `POST /api/sessions/{sessionId}/status/send-video`
Post a video status (Baileys only).

### `DELETE /api/sessions/{sessionId}/status/{statusId}`
Delete own status.

---

## Catalog (WhatsApp Business)

### `GET /api/sessions/{sessionId}/catalog`
Get business catalog info.

### `GET /api/sessions/{sessionId}/catalog/products`
List catalog products.

### `GET /api/sessions/{sessionId}/catalog/products/{productId}`
Get a specific product.

### `POST /api/sessions/{sessionId}/messages/send-product`
Send a product message.

### `POST /api/sessions/{sessionId}/messages/send-catalog`
Send a catalog link.

---

## Plugins

### `GET /api/plugins`
List all plugins.

### `GET /api/plugins/{id}`
Get plugin by ID.

### `DELETE /api/plugins/{id}`
Uninstall a plugin (built-ins are protected).

### `POST /api/plugins/{id}/enable`
Enable a plugin.

### `POST /api/plugins/{id}/disable`
Disable a plugin.

### `PUT /api/plugins/{id}/config`
Update plugin configuration.

### `GET /api/plugins/{id}/config-ui`
Serve a plugin's sandboxed config-UI entry HTML.

### `PUT /api/plugins/{id}/config/{sessionId}`
Set a plugin config override for a specific session.

### `PUT /api/plugins/{id}/sessions`
Set which sessions a session-scoped plugin is activated for (`['*']` = all).

### `POST /api/plugins/install`
Install a plugin from an uploaded `.zip` package.

### `POST /api/plugins/install-url`
Install a plugin from a URL.

### `POST /api/plugins/{id}/update`
Update an installed plugin from a URL (preserves config + enabled state).

### `GET /api/plugins/catalog`
List the remote plugin catalog, annotated with install state.

### `GET /api/plugins/{id}/health`
Check plugin health.

---

## Audit Logs

### `GET /api/audit`
List audit logs with optional filters.

**Query params:**
- `action` – Filter by action type
- `severity` – `info`, `warn`, `error`
- `sessionId` – Filter by session
- `apiKeyId` – Filter by API key
- `limit`, `offset` – Pagination

**Audit actions:** `api_key_created`, `api_key_used`, `api_key_revoked`, `api_key_deleted`, `api_key_auth_failed`, `session_created`, `session_started`, `session_stopped`, `session_force_killed`, `session_deleted`, `session_qr_generated`, `session_connected`, `session_disconnected`, `message_sent`, `message_failed`, `webhook_created`, `webhook_deleted`, `webhook_triggered`, `webhook_failed`
