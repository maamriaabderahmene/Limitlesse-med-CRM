# OpenWA API Documentation - v0.7.12

> **AI-READABLE META-TAGS**
> `@api_version: 0.7.12`
> `@api_type: REST`
> `@auth_method: API Key (X-API-Key header)`
> `@base_url: https://whatsapp.mmpharma.dev/api`
> `@docs_url: https://whatsapp.mmpharma.dev/api/docs#/`
> `@crm_integration_url: https://mmparapharma-erp.vercel.app/`
> `@format: JSON`
> `@total_endpoints: 90+`
> `@tags: [whatsapp-api, crm-integration, messaging, webhooks, session-management]`

---
//
## Table of Contents

1. [Quick Start](#quick-start)
2. [Authentication](#authentication)
3. [Core Concepts](#core-concepts)
4. [API Reference](#api-reference)
   - [Sessions](#sessions)
   - [Messages](#messages)
   - [Webhooks](#webhooks)
   - [Contacts](#contacts)
   - [Groups](#groups)
   - [Labels](#labels)
   - [Channels](#channels)
   - [Status](#status)
   - [Catalog](#catalog)
   - [Templates](#templates)
   - [Plugins](#plugins)
   - [Infrastructure](#infrastructure)
   - [Statistics](#statistics)
   - [Auth & API Keys](#auth--api-keys)
   - [Audit Logs](#audit-logs)
   - [Health](#health)
   - [Settings](#settings)
5. [CRM Integration Architecture](#crm-integration-architecture)
6. [Webhook Event Reference](#webhook-event-reference)
7. [Integration Plan for MMPharma ERP](#integration-plan-for-mmpharma-erp)
8. [Code Examples](#code-examples)
9. [Error Handling](#error-handling)
10. [Rate Limiting & Best Practices](#rate-limiting--best-practices)

---

## Quick Start

### Base URL
```
https://whatsapp.mmpharma.dev/api
```

### Authentication
Every request requires the `X-API-Key` header:
```http
X-API-Key: your_api_key_here
```

### Test Connection
```bash
curl -H "X-API-Key: YOUR_KEY" \
  https://whatsapp.mmpharma.dev/api/health
```

### Typical CRM Flow
1. **Create Session** -> POST `/api/sessions`
2. **Start Session** -> POST `/api/sessions/{id}/start`
3. **Get QR Code** -> GET `/api/sessions/{id}/qr`
4. **Send Message** -> POST `/api/sessions/{sessionId}/messages/send-text`
5. **Configure Webhook** -> POST `/api/sessions/{sessionId}/webhooks`
6. **Receive inbound messages** via webhook callbacks

---

## Authentication

> `@section: authentication`
> `@auth_type: api_key`
> `@header_name: X-API-Key`
> `@key_format: owa_k1_...`
> `@role_based: true`

### API Key Roles
| Role | Permissions |
|------|-------------|
| `admin` | Full access - create keys, manage all sessions |
| `operator` | Manage assigned sessions, send messages |

### Validate API Key
```http
POST /api/auth/validate
Headers: X-API-Key: <your-key>
```

**Response:**
```json
{
  "valid": true,
  "role": "admin",
  "allowedSessions": ["*"]
}
```

---

## Core Concepts

> `@section: core_concepts`
> `@entity: session` - A WhatsApp connection instance
> `@entity: chat` - Individual or group conversation
> `@entity: message` - Any message type (text, media, etc.)
> `@entity: webhook` - Event callback configuration
> `@entity: template` - Reusable message template with variables

### Chat ID Format
| Type | Format | Example |
|------|--------|---------|
| Individual | `{phone}@c.us` | `628123456789@c.us` |
| Group | `{groupId}@g.us` | `120363123456789@g.us` |
| Broadcast | `{id}@broadcast` | - |

### Message ID Format
```
true_{chatId}_{messageKey}
```
Example: `true_628123456789@c.us_3EB0123456789`

### Session Status Lifecycle
```
CREATED -> STARTING -> QR_READY -> CONNECTING -> READY
                     -> PAIRING_CODE_READY -> CONNECTING -> READY
                                          -> AUTHENTICATED -> READY
```
Error states: `ERROR`, `DISCONNECTED`

---

## API Reference

---

### Sessions

> `@tag: sessions`
> `@description: WhatsApp session lifecycle management`
> `@priority: critical`

#### Create Session
```http
POST /api/sessions
```

**Request Body:**
```json
{
  "name": "pharma-bot-1",
  "config": {
    "autoReconnect": true
  },
  "proxyUrl": "http://proxy.example.com:8080",
  "proxyType": "http"
}
```

**Response (201):**
```json
{
  "id": "sess_123e4567-e89b-12d3-a456-426614174000",
  "name": "pharma-bot-1",
  "status": "ready",
  "phone": 628123456789,
  "pushName": "MMPharma Bot",
  "connectedAt": "2025-02-02T10:00:00Z",
  "lastActive": "2025-02-02T10:30:00Z",
  "createdAt": "2025-02-02T09:00:00Z",
  "updatedAt": "2025-02-02T10:00:00Z",
  "lastError": null
}
```

**Error (409):** Session name already exists

---

#### List Sessions
```http
GET /api/sessions?limit=100&offset=0
```

**Response (200):**
```json
[
  {
    "id": "sess_123e4567-e89b-12d3-a456-426614174000",
    "name": "pharma-bot-1",
    "status": "ready",
    "phone": 628123456789,
    "pushName": "MMPharma Bot",
    "connectedAt": "2025-02-02T10:00:00Z",
    "lastActive": "2025-02-02T10:30:00Z",
    "createdAt": "2025-02-02T09:00:00Z",
    "updatedAt": "2025-02-02T10:00:00Z",
    "lastError": null
  }
]
```

---

#### Get Session
```http
GET /api/sessions/{id}
```

**Response (200):** Single session object
**Error (404):** Session not found

---

#### Delete Session
```http
DELETE /api/sessions/{id}
```

**Response (204):** Session deleted
**Error (404):** Session not found

---

#### Start Session
```http
POST /api/sessions/{id}/start
```

**Response (200):** Session started, status becomes `STARTING`
**Error (400):** Session already started
**Error (404):** Session not found

---

#### Stop Session
```http
POST /api/sessions/{id}/stop
```

**Response (200):** Session stopped
**Error (404):** Session not found

---

#### Force Kill Session
```http
POST /api/sessions/{id}/force-kill
```

> `@note: Use when session is stuck/unresponsive. Sends SIGKILL to the engine process.`

**Response (200):** Session force-killed
**Error (404):** Session not found

---

#### Get QR Code
```http
GET /api/sessions/{id}/qr
```

**Response (200):**
```json
{
  "qrCode": "data:image/png;base64,iVBORw0KGgo...",
  "status": "qr_ready"
}
```

**Error (400):** QR code not ready or session already authenticated
**Error (404):** Session not found

---

#### Get Pairing Code (Alternative to QR)
```http
POST /api/sessions/{id}/pairing-code
```

**Request Body:**
```json
{
  "phoneNumber": "628123456789"
}
```

**Response (201):**
```json
{
  "pairingCode": "ABCD1234",
  "status": "qr_ready"
}
```

---

#### Get Session Groups
```http
GET /api/sessions/{id}/groups?limit=100&offset=0
```

**Response (200):** List of groups
**Error (400):** Session not ready

---

#### Get Session Chats
```http
GET /api/sessions/{id}/chats?limit=100&offset=0
```

**Response (200):** List of active chats (most recent first)
**Error (400):** Session not ready

---

#### Mark Chat as Read
```http
POST /api/sessions/{id}/chats/read
```

**Request Body:**
```json
{
  "chatId": "1234567890@c.us"
}
```

---

#### Mark Chat as Unread
```http
POST /api/sessions/{id}/chats/unread
```

---

#### Delete Chat
```http
POST /api/sessions/{id}/chats/delete
```

**Request Body:**
```json
{
  "chatId": "1234567890-123@g.us"
}
```

---

#### Send Typing Indicator
```http
POST /api/sessions/{id}/chats/typing
```

**Request Body:**
```json
{
  "chatId": "1234567890@c.us",
  "state": "typing"
}
```

> `@note: Use "recording" for voice recording indicator, "paused" to clear.`

---

#### Get Session Statistics
```http
GET /api/sessions/stats/overview
```

**Response (200):** Session statistics including counts and memory usage

---

### Messages

> `@tag: messages`
> `@description: Send and manage all message types`
> `@priority: critical`

#### Get Message History
```http
GET /api/sessions/{sessionId}/messages?chatId={chatId}&from={phone}&limit=50&offset=0
```

| Parameter | Type | Description |
|-----------|------|-------------|
| `chatId` | string | Filter by chat ID |
| `from` | string | Filter by sender phone |
| `limit` | number | Max messages (default 50) |
| `offset` | number | Pagination offset |

---

#### Send Text Message
```http
POST /api/sessions/{sessionId}/messages/send-text
```

**Request Body:**
```json
{
  "chatId": "628123456789@c.us",
  "text": "Hello from MMPharma!"
}
```

**Response (201):**
```json
{
  "messageId": "true_628123456789@c.us_3EB0123456789",
  "timestamp": 1706868000
}
```

---

#### Send Template Message
```http
POST /api/sessions/{sessionId}/messages/send-template
```

**Request Body:**
```json
{
  "chatId": "628123456789@c.us",
  "templateName": "order-confirmation",
  "vars": {
    "customer": "Alice",
    "orderId": "1234"
  }
}
```

---

#### Send Image
```http
POST /api/sessions/{sessionId}/messages/send-image
```

**Request Body:**
```json
{
  "chatId": "628123456789@c.us",
  "url": "https://example.com/image.jpg",
  "base64": "...",
  "mimetype": "image/jpeg",
  "filename": "image.jpg",
  "caption": "Check out this image!"
}
```

> `@note: Provide either url OR base64, not both.`

---

#### Send Video
```http
POST /api/sessions/{sessionId}/messages/send-video
```

---

#### Send Audio/Voice Message
```http
POST /api/sessions/{sessionId}/messages/send-audio
```

---

#### Send Document
```http
POST /api/sessions/{sessionId}/messages/send-document
```

---

#### Send Location
```http
POST /api/sessions/{sessionId}/messages/send-location
```

**Request Body:**
```json
{
  "chatId": "628123456789@c.us",
  "latitude": -6.2088,
  "longitude": 106.8456,
  "description": "MMPharma Store",
  "address": "Jl. Pharmacy No. 123"
}
```

---

#### Send Contact Card
```http
POST /api/sessions/{sessionId}/messages/send-contact
```

**Request Body:**
```json
{
  "chatId": "628123456789@c.us",
  "contactName": "Dr. Smith",
  "contactNumber": "628987654321"
}
```

---

#### Send Sticker
```http
POST /api/sessions/{sessionId}/messages/send-sticker
```

---

#### Reply to Message
```http
POST /api/sessions/{sessionId}/messages/reply
```

**Request Body:**
```json
{
  "chatId": "628123456789@c.us",
  "quotedMessageId": "true_628123456789@c.us_3EB0123456789",
  "text": "Thank you for your message!"
}
```

---

#### Forward Message
```http
POST /api/sessions/{sessionId}/messages/forward
```

**Request Body:**
```json
{
  "fromChatId": "628123456789@c.us",
  "toChatId": "628987654321@c.us",
  "messageId": "true_628123456789@c.us_3EB0123456789"
}
```

---

#### React to Message
```http
POST /api/sessions/{sessionId}/messages/react
```

**Request Body:**
```json
{
  "chatId": "628123456789@c.us",
  "messageId": "true_628123456789@c.us_3EB0123456789",
  "emoji": "👍"
}
```

> `@note: Send empty emoji "" to remove reaction.`

---

#### Fetch Chat History (Live from WhatsApp)
```http
GET /api/sessions/{sessionId}/messages/{chatId}/history?limit=50&includeMedia=false&deep=false
```

| Parameter | Type | Description |
|-----------|------|-------------|
| `limit` | number | Max messages (default 50, max 2000 with deep=true) |
| `includeMedia` | boolean | Download media as base64 (slower) |
| `deep` | boolean | Raise limit ceiling to 2000, metadata only |

---

#### Get Message Reactions
```http
GET /api/sessions/{sessionId}/messages/{chatId}/{messageId}/reactions
```

---

#### Delete Message
```http
POST /api/sessions/{sessionId}/messages/delete
```

**Request Body:**
```json
{
  "chatId": "628123456789@c.us",
  "messageId": "true_628123456789@c.us_3EB0123456789",
  "forEveryone": true
}
```

---

#### Send Bulk Messages
```http
POST /api/sessions/{sessionId}/messages/send-bulk
```

**Request Body:**
```json
{
  "batchId": "campaign-001",
  "messages": [
    {
      "chatId": "628123456789@c.us",
      "type": "text",
      "content": {
        "text": "Hello {{name}}, your order is ready!"
      },
      "variables": {
        "name": "Alice"
      }
    }
  ],
  "options": {
    "delayBetweenMessages": 3000,
    "randomizeDelay": true,
    "stopOnError": false
  }
}
```

**Response (202):**
```json
{
  "batchId": "campaign-001",
  "status": "processing",
  "totalMessages": 150,
  "estimatedCompletionTime": "2025-02-02T12:00:00Z",
  "statusUrl": "/api/sessions/{sessionId}/messages/batch/campaign-001"
}
```

---

#### Get Batch Status
```http
GET /api/sessions/{sessionId}/messages/batch/{batchId}
```

---

#### Cancel Batch
```http
POST /api/sessions/{sessionId}/messages/batch/{batchId}/cancel
```

---

### Webhooks

> `@tag: webhooks`
> `@description: Event-driven callbacks for inbound messages and session events`
> `@priority: critical`
> `@event_driven: true`

#### Create Webhook
```http
POST /api/sessions/{sessionId}/webhooks
```

**Request Body:**
```json
{
  "url": "https://mmparapharma-erp.vercel.app/api/webhooks/whatsapp",
  "events": [
    "message.received",
    "session.status",
    "message.sent"
  ],
  "secret": "whsec_your_webhook_secret",
  "headers": {
    "X-Custom-Header": "value"
  },
  "filters": {
    "conditions": [
      {
        "field": "sender",
        "operator": "is",
        "value": ["1234567890@c.us"]
      },
      {
        "field": "body",
        "operator": "contains",
        "value": "order"
      }
    ]
  },
  "retryCount": 3
}
```

**Webhook Events Available:**
| Event | Description |
|-------|-------------|
| `message.received` | Inbound message received |
| `message.sent` | Message successfully sent |
| `message.failed` | Message failed to send |
| `session.status` | Session status changed |
| `session.connected` | Session connected |
| `session.disconnected` | Session disconnected |
| `session.qr_generated` | New QR code generated |

**Filter Operators:** `is`, `contains`, `starts_with`, `ends_with`, `regex`

---

#### List Webhooks
```http
GET /api/sessions/{sessionId}/webhooks
```

---

#### Get Webhook
```http
GET /api/sessions/{sessionId}/webhooks/{id}
```

---

#### Update Webhook
```http
PUT /api/sessions/{sessionId}/webhooks/{id}
```

---

#### Delete Webhook
```http
DELETE /api/sessions/{sessionId}/webhooks/{id}
```

---

#### Test Webhook
```http
POST /api/sessions/{sessionId}/webhooks/{id}/test
```

---

#### List Failed Deliveries
```http
GET /api/webhooks/delivery-failures?sessionId=&limit=100&offset=0
```

---

#### List All Webhooks (Global)
```http
GET /api/webhooks?limit=100&offset=0
```

---

### Contacts

> `@tag: contacts`
> `@description: Contact management and lookup`

#### List Contacts
```http
GET /api/sessions/{sessionId}/contacts?limit=1000&offset=0
```

---

#### Get Contact
```http
GET /api/sessions/{sessionId}/contacts/{contactId}
```

**Parameters:** `contactId` = e.g., `628xxx@c.us`

---

#### Check Number on WhatsApp
```http
GET /api/sessions/{sessionId}/contacts/check/{number}
```

**Parameters:** `number` = e.g., `628123456789`

**Response:** Number existence check result

---

#### Get Profile Picture
```http
GET /api/sessions/{sessionId}/contacts/{contactId}/profile-picture
```

---

#### Resolve Contact ID to Phone
```http
GET /api/sessions/{sessionId}/contacts/{contactId}/phone
```

> `@note: Resolves @lid identifiers to MSISDN phone numbers`

---

#### Block Contact
```http
POST /api/sessions/{sessionId}/contacts/{contactId}/block
```

---

#### Unblock Contact
```http
DELETE /api/sessions/{sessionId}/contacts/{contactId}/block
```

---

### Groups

> `@tag: groups`
> `@description: WhatsApp group management`

#### List Groups
```http
GET /api/sessions/{sessionId}/groups?limit=1000&offset=0
```

---

#### Create Group
```http
POST /api/sessions/{sessionId}/groups
```

**Request Body:**
```json
{
  "name": "MMPharma Team",
  "participants": ["628123456789@c.us", "628987654321@c.us"]
}
```

---

#### Get Group Info
```http
GET /api/sessions/{sessionId}/groups/{groupId}
```

---

#### Add Participants
```http
POST /api/sessions/{sessionId}/groups/{groupId}/participants
```

---

#### Remove Participants
```http
DELETE /api/sessions/{sessionId}/groups/{groupId}/participants
```

---

#### Promote to Admin
```http
POST /api/sessions/{sessionId}/groups/{groupId}/participants/promote
```

---

#### Demote from Admin
```http
POST /api/sessions/{sessionId}/groups/{groupId}/participants/demote
```

---

#### Change Group Name
```http
PUT /api/sessions/{sessionId}/groups/{groupId}/subject
```

**Request Body:**
```json
{
  "subject": "New Group Name"
}
```

---

#### Change Group Description
```http
PUT /api/sessions/{sessionId}/groups/{groupId}/description
```

---

#### Leave Group
```http
POST /api/sessions/{sessionId}/groups/{groupId}/leave
```

---

#### Get Invite Code
```http
GET /api/sessions/{sessionId}/groups/{groupId}/invite-code
```

---

#### Revoke Invite Code
```http
POST /api/sessions/{sessionId}/groups/{groupId}/invite-code/revoke
```

---

### Labels (WhatsApp Business)

> `@tag: labels`
> `@description: WhatsApp Business label management`
> `@requires: business_account`

#### List Labels
```http
GET /api/sessions/{sessionId}/labels
```

---

#### Get Label
```http
GET /api/sessions/{sessionId}/labels/{labelId}
```

---

#### Get Chat Labels
```http
GET /api/sessions/{sessionId}/labels/chat/{chatId}
```

---

#### Add Label to Chat
```http
POST /api/sessions/{sessionId}/labels/chat/{chatId}
```

---

#### Remove Label from Chat
```http
DELETE /api/sessions/{sessionId}/labels/chat/{chatId}/{labelId}
```

---

### Channels / Newsletters

> `@tag: channels`
> `@description: Channel and newsletter management`

#### List Channels
```http
GET /api/sessions/{sessionId}/channels
```

---

#### Get Channel
```http
GET /api/sessions/{sessionId}/channels/{channelId}
```

---

#### Unsubscribe from Channel
```http
DELETE /api/sessions/{sessionId}/channels/{channelId}
```

---

#### Get Channel Messages
```http
GET /api/sessions/{sessionId}/channels/{channelId}/messages?limit=50
```

---

#### Subscribe to Channel
```http
POST /api/sessions/{sessionId}/channels/subscribe
```

**Request Body:**
```json
{
  "inviteCode": "ABC123xyz"
}
```

---

### Status

> `@tag: status`
> `@description: WhatsApp Status/Story management`
> `@engine: baileys_only`

#### Get All Status Updates
```http
GET /api/sessions/{sessionId}/status
```

---

#### Get Contact Status
```http
GET /api/sessions/{sessionId}/status/{contactId}
```

---

#### Send Text Status
```http
POST /api/sessions/{sessionId}/status/send-text
```

---

#### Send Image Status
```http
POST /api/sessions/{sessionId}/status/send-image
```

---

#### Send Video Status
```http
POST /api/sessions/{sessionId}/status/send-video
```

---

#### Delete Status
```http
DELETE /api/sessions/{sessionId}/status/{statusId}
```

---

### Catalog (WhatsApp Business)

> `@tag: catalog`
> `@description: Product catalog management`

#### Get Catalog Info
```http
GET /api/sessions/{sessionId}/catalog
```

---

#### List Products
```http
GET /api/sessions/{sessionId}/catalog/products
```

---

#### Get Product
```http
GET /api/sessions/{sessionId}/catalog/products/{productId}
```

---

#### Send Product Message
```http
POST /api/sessions/{sessionId}/messages/send-product
```

---

#### Send Catalog Link
```http
POST /api/sessions/{sessionId}/messages/send-catalog
```

---

### Templates

> `@tag: templates`
> `@description: Reusable message templates with variable substitution`

#### Create Template
```http
POST /api/sessions/{sessionId}/templates
```

**Request Body:**
```json
{
  "name": "order-confirmation",
  "body": "Hi {{customer}}, your order {{orderId}} has been confirmed. Total: ${{total}}.",
  "header": "MMPharma Store",
  "footer": "Reply STOP to unsubscribe."
}
```

**Response (201):**
```json
{
  "id": "b1c2d3e4-f5a6-7890-bcde-f01234567890",
  "sessionId": "sess_123...",
  "name": "order-confirmation",
  "body": "Hi {{customer}}, your order {{orderId}} has been confirmed...",
  "header": "MMPharma Store",
  "footer": "Reply STOP to unsubscribe.",
  "createdAt": "2025-02-02T10:00:00Z",
  "updatedAt": "2025-02-02T10:00:00Z"
}
```

---

#### List Templates
```http
GET /api/sessions/{sessionId}/templates
```

---

#### Get Template
```http
GET /api/sessions/{sessionId}/templates/{id}
```

---

#### Update Template
```http
PUT /api/sessions/{sessionId}/templates/{id}
```

---

#### Delete Template
```http
DELETE /api/sessions/{sessionId}/templates/{id}
```

---

### Plugins

> `@tag: plugins`
> `@description: Plugin system for extending functionality`

#### List Plugins
```http
GET /api/plugins
```

---

#### Install Plugin (Upload)
```http
POST /api/plugins/install
```

---

#### Install Plugin from URL
```http
POST /api/plugins/install-url
```

**Request Body:**
```json
{
  "url": "https://example.com/plugin.zip"
}
```

---

#### Get Plugin Catalog
```http
GET /api/plugins/catalog
```

---

#### Get Plugin
```http
GET /api/plugins/{id}
```

---

#### Uninstall Plugin
```http
DELETE /api/plugins/{id}
```

---

#### Enable Plugin
```http
POST /api/plugins/{id}/enable
```

---

#### Disable Plugin
```http
POST /api/plugins/{id}/disable
```

---

#### Update Plugin Config
```http
PUT /api/plugins/{id}/config
```

---

#### Get Plugin Config UI
```http
GET /api/plugins/{id}/config-ui
```

---

#### Set Per-Session Plugin Config
```http
PUT /api/plugins/{id}/config/{sessionId}
```

---

#### Set Plugin Session Activation
```http
PUT /api/plugins/{id}/sessions
```

**Request Body:**
```json
{
  "sessions": ["*"]
}
```

---

#### Update Plugin from URL
```http
POST /api/plugins/{id}/update
```

---

#### Check Plugin Health
```http
GET /api/plugins/{id}/health
```

---

### Infrastructure

> `@tag: infrastructure`
> `@description: Server infrastructure management`

#### Get Infrastructure Status
```http
GET /api/infra/status
```

---

#### Get Available Engines
```http
GET /api/infra/engines
```

---

#### Get Current Engine
```http
GET /api/infra/engines/current
```

---

#### Get Infrastructure Config
```http
GET /api/infra/config
```

---

#### Save Infrastructure Config
```http
PUT /api/infra/config
```

---

#### Restart Server
```http
POST /api/infra/restart
```

---

#### Infrastructure Health
```http
GET /api/infra/health
```

---

#### Export Data
```http
GET /api/infra/export-data
```

---

#### Import Data
```http
POST /api/infra/import-data
```

---

#### Get Storage File Count
```http
GET /api/infra/storage/files/count
```

---

#### Export Storage
```http
GET /api/infra/storage/export
```

---

#### Import Storage
```http
POST /api/infra/storage/import
```

---

### Statistics

> `@tag: statistics`
> `@description: Usage analytics and metrics`

#### Get Overall Statistics
```http
GET /api/stats/overview
```

---

#### Get Message Statistics
```http
GET /api/stats/messages
```

---

#### Get Session Statistics
```http
GET /api/stats/sessions/{sessionId}
```

---

### Auth & API Keys

> `@tag: auth`
> `@description: API key management (admin only)`

#### Create API Key
```http
POST /api/auth/api-keys
```

**Request Body:**
```json
{
  "name": "Production Bot",
  "role": "operator",
  "allowedIps": ["192.168.1.1", "10.0.0.0/8"],
  "allowedSessions": ["session-uuid-1", "session-uuid-2"],
  "expiresAt": "2027-12-31T23:59:59Z"
}
```

**Response (201):**
```json
{
  "id": "key_123...",
  "name": "Production Bot",
  "keyPrefix": "owa_k1_",
  "role": "operator",
  "allowedIps": ["192.168.1.1", "10.0.0.0/8"],
  "allowedSessions": ["session-uuid-1"],
  "isActive": true,
  "expiresAt": "2027-12-31T23:59:59Z",
  "lastUsedAt": null,
  "usageCount": 0,
  "createdAt": "2025-02-02T10:00:00Z",
  "apiKey": "owa_k1_abc123..."
}
```

> `@important: The full apiKey is ONLY returned on creation. Store it securely.`

---

#### List API Keys
```http
GET /api/auth/api-keys
```

---

#### Get API Key
```http
GET /api/auth/api-keys/{id}
```

---

#### Update API Key
```http
PUT /api/auth/api-keys/{id}
```

---

#### Delete API Key
```http
DELETE /api/auth/api-keys/{id}
```

---

#### Revoke API Key
```http
POST /api/auth/api-keys/{id}/revoke
```

---

### Audit Logs

> `@tag: audit`
> `@description: Activity tracking and compliance logging`

#### List Audit Logs
```http
GET /api/audit?action=&severity=&sessionId=&apiKeyId=&limit=50&offset=0
```

**Available Actions:**
`api_key_created`, `api_key_used`, `api_key_revoked`, `api_key_deleted`, `api_key_auth_failed`, `session_created`, `session_started`, `session_stopped`, `session_force_killed`, `session_deleted`, `session_qr_generated`, `session_connected`, `session_disconnected`, `message_sent`, `message_failed`, `webhook_created`, `webhook_deleted`, `webhook_triggered`, `webhook_failed`

**Severities:** `info`, `warn`, `error`

---

### Health

> `@tag: health`
> `@description: Health check endpoints for monitoring`

#### Basic Health Check
```http
GET /api/health
```

---

#### Liveness Probe
```http
GET /api/health/live
```

---

#### Readiness Probe
```http
GET /api/health/ready
```

---

### Settings

> `@tag: settings`
> `@description: Application configuration (read-only at runtime)`

#### Get Settings
```http
GET /api/settings
```

---

#### Update Settings
```http
PUT /api/settings
```

> `@note: Returns 501 - Settings are derived from environment variables and cannot be changed at runtime.`

---

## CRM Integration Architecture

> `@section: integration_architecture`
> `@target_system: MMPharma ERP`
> `@target_url: https://mmparapharma-erp.vercel.app/`
> `@integration_pattern: webhook_based`
> `@data_flow: bidirectional`

### System Overview

```
+-------------------+        HTTPS        +-----------------------+
|   MMPharma ERP    |<------------------->|  OpenWA API Gateway   |
|  (Vercel App)     |    X-API-Key        |  whatsapp.mmpharma.dev|
+-------------------+                     +-----------------------+
       |                                            |
       |  Webhook callbacks                         |  WhatsApp Web
       |  (inbound messages)                        |  (puppeteer/baileys)
       v                                            v
+-------------------+                     +-----------------------+
|  Your Database    |                     |  WhatsApp Servers     |
|  (Customer data)  |                     |  (Meta/WhatsApp)      |
+-------------------+                     +-----------------------+
```

### Integration Patterns

| Pattern | Use Case | Implementation |
|---------|----------|----------------|
| **Outbound** | Send notifications, reminders | Direct API calls to `/messages/send-*` |
| **Inbound** | Receive customer messages | Webhook endpoint at `/api/webhooks/whatsapp` |
| **Batch** | Marketing campaigns, bulk notifications | `/messages/send-bulk` endpoint |
| **Template** | Order confirmations, appointment reminders | Create templates → send with variables |
| **Polling** | Sync message history | Periodic calls to `/messages` |

---

## Webhook Event Reference

> `@section: webhooks_reference`
> `@webhook_version: v1`

### Inbound Message Payload
```json
{
  "event": "message.received",
  "timestamp": "2025-02-02T10:30:00Z",
  "sessionId": "sess_123e4567-e89b-12d3-a456-426614174000",
  "data": {
    "id": "true_628123456789@c.us_3EB0123456789",
    "from": "628123456789@c.us",
    "fromMe": false,
    "body": "Hello, I want to order medicine",
    "type": "chat",
    "timestamp": 1706868000,
    "hasMedia": false,
    "isForwarded": false,
    "deviceType": "android",
    "author": null
  }
}
```

### Session Status Payload
```json
{
  "event": "session.status",
  "timestamp": "2025-02-02T10:30:00Z",
  "sessionId": "sess_123e4567-e89b-12d3-a456-426614174000",
  "data": {
    "status": "ready",
    "phone": 628123456789,
    "pushName": "MMPharma Bot"
  }
}
```

### Message Sent Payload
```json
{
  "event": "message.sent",
  "timestamp": "2025-02-02T10:30:00Z",
  "sessionId": "sess_123e4567-e89b-12d3-a456-426614174000",
  "data": {
    "messageId": "true_628123456789@c.us_3EB0123456789",
    "chatId": "628123456789@c.us",
    "timestamp": 1706868000
  }
}
```

### Webhook Security

The gateway sends a signature header for verification:
```http
X-Webhook-Signature: sha256=<hmac_signature>
```

Verify using your webhook secret:
```javascript
const crypto = require('crypto');
const signature = crypto
  .createHmac('sha256', webhookSecret)
  .update(JSON.stringify(payload))
  .digest('hex');
// Compare with X-Webhook-Signature header
```

---

## Integration Plan for MMPharma ERP

> `@section: integration_plan`
> `@project: MMPharma-ERP-WhatsApp-Integration`
> `@phases: 4`
> `@estimated_duration: 2-3 weeks`

### Phase 1: Foundation (Week 1)

#### 1.1 Environment Setup
- [ ] Create dedicated API key for ERP integration
- [ ] Configure IP allowlist (Vercel app IPs)
- [ ] Set up staging session for testing
- [ ] Create webhook endpoint in ERP

```javascript
// Create API key (admin only)
const response = await fetch('https://whatsapp.mmpharma.dev/api/auth/api-keys', {
  method: 'POST',
  headers: {
    'X-API-Key': 'ADMIN_KEY',
    'Content-Type': 'application/json'
  },
  body: JSON.stringify({
    name: 'ERP Production Integration',
    role: 'operator',
    allowedSessions: ['*'],
    expiresAt: '2026-12-31T23:59:59Z'
  })
});
```

#### 1.2 Session Management Module
- [ ] Implement session creation UI
- [ ] Build QR code display component
- [ ] Create session status monitoring
- [ ] Add session health checks

#### 1.3 Webhook Endpoint
- [ ] Create `/api/webhooks/whatsapp` route in ERP
- [ ] Implement signature verification
- [ ] Add message persistence to database
- [ ] Build basic message inbox UI

### Phase 2: Core Messaging (Week 1-2)

#### 2.1 Outbound Messages
- [ ] Send text messages
- [ ] Send order confirmations (templates)
- [ ] Send appointment reminders
- [ ] Send payment reminders
- [ ] Send location (pharmacy branches)

#### 2.2 Templates System
- [ ] Create order-confirmation template
- [ ] Create appointment-reminder template
- [ ] Create payment-reminder template
- [ ] Create welcome-message template
- [ ] Build template management UI

#### 2.3 Media Messages
- [ ] Send prescription images
- [ ] Send medicine catalog PDFs
- [ ] Send audio/voice notes

### Phase 3: Advanced Features (Week 2)

#### 3.1 Contact Management
- [ ] Sync contacts from ERP database
- [ ] Check numbers before sending
- [ ] Block/unblock contacts
- [ ] Profile picture display

#### 3.2 Bulk Messaging
- [ ] Campaign creation UI
- [ ] Batch send with rate limiting
- [ ] Delivery tracking
- [ ] Campaign analytics

#### 3.3 Group Management
- [ ] Customer support groups
- [ ] Internal team groups
- [ ] Broadcast lists

### Phase 4: Monitoring & Optimization (Week 3)

#### 4.1 Dashboard
- [ ] Message statistics
- [ ] Session health monitoring
- [ ] Delivery rate tracking
- [ ] Failed webhook alerts

#### 4.2 Audit & Compliance
- [ ] Audit log viewer
- [ ] Message history export
- [ ] GDPR compliance (delete chat data)

#### 4.3 Automation
- [ ] Auto-reply rules
- [ ] Business hours auto-responder
- [ ] Keyword-based routing

---

## Code Examples

> `@section: code_examples`
> `@language: javascript`
> `@runtime: nodejs`

### Complete API Client Class

```typescript
// lib/whatsapp-api.ts

const API_BASE = 'https://whatsapp.mmpharma.dev/api';

export class WhatsAppAPI {
  private apiKey: string;
  
  constructor(apiKey: string) {
    this.apiKey = apiKey;
  }

  private async request(endpoint: string, options: RequestInit = {}) {
    const response = await fetch(`${API_BASE}${endpoint}`, {
      ...options,
      headers: {
        'X-API-Key': this.apiKey,
        'Content-Type': 'application/json',
        ...options.headers
      }
    });
    
    if (!response.ok) {
      throw new Error(`API Error: ${response.status} ${response.statusText}`);
    }
    
    return response.status === 204 ? null : response.json();
  }

  // ===== SESSIONS =====
  
  async createSession(name: string, config?: object) {
    return this.request('/sessions', {
      method: 'POST',
      body: JSON.stringify({ name, config: { autoReconnect: true, ...config } })
    });
  }

  async listSessions(limit = 100, offset = 0) {
    return this.request(`/sessions?limit=${limit}&offset=${offset}`);
  }

  async getSession(id: string) {
    return this.request(`/sessions/${id}`);
  }

  async deleteSession(id: string) {
    return this.request(`/sessions/${id}`, { method: 'DELETE' });
  }

  async startSession(id: string) {
    return this.request(`/sessions/${id}/start`, { method: 'POST' });
  }

  async stopSession(id: string) {
    return this.request(`/sessions/${id}/stop`, { method: 'POST' });
  }

  async getQRCode(id: string) {
    return this.request(`/sessions/${id}/qr`);
  }

  async getPairingCode(id: string, phoneNumber: string) {
    return this.request(`/sessions/${id}/pairing-code`, {
      method: 'POST',
      body: JSON.stringify({ phoneNumber })
    });
  }

  // ===== MESSAGES =====
  
  async sendText(sessionId: string, chatId: string, text: string) {
    return this.request(`/sessions/${sessionId}/messages/send-text`, {
      method: 'POST',
      body: JSON.stringify({ chatId, text })
    });
  }

  async sendTemplate(sessionId: string, chatId: string, templateName: string, vars: object) {
    return this.request(`/sessions/${sessionId}/messages/send-template`, {
      method: 'POST',
      body: JSON.stringify({ chatId, templateName, vars })
    });
  }

  async sendImage(sessionId: string, chatId: string, url: string, caption?: string) {
    return this.request(`/sessions/${sessionId}/messages/send-image`, {
      method: 'POST',
      body: JSON.stringify({ chatId, url, caption })
    });
  }

  async sendDocument(sessionId: string, chatId: string, url: string, filename: string) {
    return this.request(`/sessions/${sessionId}/messages/send-document`, {
      method: 'POST',
      body: JSON.stringify({ chatId, url, filename })
    });
  }

  async sendLocation(sessionId: string, chatId: string, lat: number, lng: number, address: string) {
    return this.request(`/sessions/${sessionId}/messages/send-location`, {
      method: 'POST',
      body: JSON.stringify({ chatId, latitude: lat, longitude: lng, address })
    });
  }

  async sendBulk(sessionId: string, batchId: string, messages: object[], options?: object) {
    return this.request(`/sessions/${sessionId}/messages/send-bulk`, {
      method: 'POST',
      body: JSON.stringify({ batchId, messages, options: { delayBetweenMessages: 3000, randomizeDelay: true, stopOnError: false, ...options } })
    });
  }

  async getBatchStatus(sessionId: string, batchId: string) {
    return this.request(`/sessions/${sessionId}/messages/batch/${batchId}`);
  }

  async getMessageHistory(sessionId: string, chatId?: string, limit = 50) {
    const params = new URLSearchParams();
    if (chatId) params.append('chatId', chatId);
    params.append('limit', limit.toString());
    return this.request(`/sessions/${sessionId}/messages?${params}`);
  }

  // ===== CONTACTS =====
  
  async checkNumber(sessionId: string, number: string) {
    return this.request(`/sessions/${sessionId}/contacts/check/${number}`);
  }

  async getContacts(sessionId: string, limit = 1000) {
    return this.request(`/sessions/${sessionId}/contacts?limit=${limit}`);
  }

  // ===== WEBHOOKS =====
  
  async createWebhook(sessionId: string, url: string, events: string[], secret: string) {
    return this.request(`/sessions/${sessionId}/webhooks`, {
      method: 'POST',
      body: JSON.stringify({ url, events, secret, retryCount: 3 })
    });
  }

  async listWebhooks(sessionId: string) {
    return this.request(`/sessions/${sessionId}/webhooks`);
  }

  // ===== TEMPLATES =====
  
  async createTemplate(sessionId: string, name: string, body: string, header?: string, footer?: string) {
    return this.request(`/sessions/${sessionId}/templates`, {
      method: 'POST',
      body: JSON.stringify({ name, body, header, footer })
    });
  }

  async listTemplates(sessionId: string) {
    return this.request(`/sessions/${sessionId}/templates`);
  }

  // ===== HEALTH =====
  
  async healthCheck() {
    return this.request('/health');
  }
}
```

### Webhook Handler (Next.js API Route)

```typescript
// app/api/webhooks/whatsapp/route.ts
import { NextRequest, NextResponse } from 'next/server';
import crypto from 'crypto';

const WEBHOOK_SECRET = process.env.WHATSAPP_WEBHOOK_SECRET!;

export async function POST(request: NextRequest) {
  try {
    const payload = await request.json();
    const signature = request.headers.get('x-webhook-signature');
    
    // Verify signature
    const expectedSignature = crypto
      .createHmac('sha256', WEBHOOK_SECRET)
      .update(JSON.stringify(payload))
      .digest('hex');
    
    if (signature !== `sha256=${expectedSignature}`) {
      return NextResponse.json({ error: 'Invalid signature' }, { status: 401 });
    }

    const { event, data, sessionId } = payload;

    switch (event) {
      case 'message.received':
        await handleIncomingMessage(data, sessionId);
        break;
        
      case 'message.sent':
        await handleMessageSent(data, sessionId);
        break;
        
      case 'session.status':
        await handleSessionStatus(data, sessionId);
        break;
        
      case 'session.connected':
        console.log(`Session ${sessionId} connected`);
        break;
        
      case 'session.disconnected':
        console.log(`Session ${sessionId} disconnected`);
        break;
    }

    return NextResponse.json({ received: true });
  } catch (error) {
    console.error('Webhook error:', error);
    return NextResponse.json({ error: 'Internal error' }, { status: 500 });
  }
}

async function handleIncomingMessage(data: any, sessionId: string) {
  const { from, body, type, timestamp, id: messageId } = data;
  
  // 1. Store in database
  await db.messages.create({
    data: {
      messageId,
      sessionId,
      from,
      body,
      type,
      timestamp: new Date(timestamp * 1000),
      direction: 'inbound',
      status: 'received'
    }
  });

  // 2. Check for auto-reply triggers
  if (body.toLowerCase().includes('order')) {
    await sendAutoReply(sessionId, from, 
      'Thank you for your order inquiry! Our team will assist you shortly.');
  }

  // 3. Notify relevant staff
  await notifyStaff('new_message', { from, body, sessionId });
}

async function handleMessageSent(data: any, sessionId: string) {
  await db.messages.updateMany({
    where: { messageId: data.messageId },
    data: { status: 'sent', sentAt: new Date() }
  });
}

async function handleSessionStatus(data: any, sessionId: string) {
  await db.sessions.update({
    where: { id: sessionId },
    data: { 
      status: data.status,
      phone: data.phone,
      pushName: data.pushName 
    }
  });
}
```

### React Hook for WhatsApp Integration

```typescript
// hooks/use-whatsapp.ts
import { useState, useCallback } from 'react';
import { WhatsAppAPI } from '@/lib/whatsapp-api';

const api = new WhatsAppAPI(process.env.NEXT_PUBLIC_WHATSAPP_API_KEY!);

export function useWhatsApp(sessionId: string) {
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const sendMessage = useCallback(async (chatId: string, text: string) => {
    setSending(true);
    setError(null);
    try {
      const result = await api.sendText(sessionId, chatId, text);
      return result;
    } catch (err: any) {
      setError(err.message);
      throw err;
    } finally {
      setSending(false);
    }
  }, [sessionId]);

  const sendTemplate = useCallback(async (chatId: string, templateName: string, vars: object) => {
    setSending(true);
    setError(null);
    try {
      const result = await api.sendTemplate(sessionId, chatId, templateName, vars);
      return result;
    } catch (err: any) {
      setError(err.message);
      throw err;
    } finally {
      setSending(false);
    }
  }, [sessionId]);

  const sendOrderConfirmation = useCallback(async (phone: string, customerName: string, orderId: string, total: string) => {
    const chatId = `${phone}@c.us`;
    return sendTemplate(chatId, 'order-confirmation', {
      customer: customerName,
      orderId,
      total
    });
  }, [sendTemplate]);

  return {
    sendMessage,
    sendTemplate,
    sendOrderConfirmation,
    sending,
    error
  };
}
```

### Session Setup with QR Display

```typescript
// components/qr-setup.tsx
'use client';

import { useEffect, useState } from 'react';
import { WhatsAppAPI } from '@/lib/whatsapp-api';
import { QRCodeSVG } from 'qrcode.react';

const api = new WhatsAppAPI(process.env.NEXT_PUBLIC_WHATSAPP_API_KEY!);

export function QRSetup({ sessionId }: { sessionId: string }) {
  const [qrCode, setQrCode] = useState<string | null>(null);
  const [status, setStatus] = useState('connecting');

  useEffect(() => {
    const checkQR = async () => {
      try {
        const data = await api.getQRCode(sessionId);
        if (data.qrCode) {
          setQrCode(data.qrCode);
          setStatus('qr_ready');
        }
      } catch {
        // QR not ready yet, check session status
        const session = await api.getSession(sessionId);
        setStatus(session.status);
        if (session.status === 'ready') {
          setQrCode(null);
        }
      }
    };

    const interval = setInterval(checkQR, 3000);
    checkQR();
    
    return () => clearInterval(interval);
  }, [sessionId]);

  if (status === 'ready') {
    return <div className="text-green-600">Connected!</div>;
  }

  if (!qrCode) {
    return <div className="text-gray-600">Loading QR code...</div>;
  }

  return (
    <div className="flex flex-col items-center gap-4">
      <p className="text-sm text-gray-600">
        Scan this QR code with WhatsApp on your phone
      </p>
      <QRCodeSVG value={qrCode} size={256} />
      <p className="text-xs text-gray-500">
        Status: {status}
      </p>
    </div>
  );
}
```

---

## Error Handling

> `@section: error_handling`

### HTTP Status Codes

| Code | Meaning | Action |
|------|---------|--------|
| `200` | Success | Process response |
| `201` | Created | New resource created |
| `202` | Accepted | Async operation started |
| `204` | No Content | Success, no body |
| `400` | Bad Request | Check request parameters |
| `401` | Unauthorized | Invalid or missing API key |
| `404` | Not Found | Resource doesn't exist |
| `409` | Conflict | Resource already exists |
| `500` | Server Error | Retry with backoff |
| `501` | Not Implemented | Feature not available |
| `503` | Service Unavailable | Dependency down |

### Common Errors and Solutions

```typescript
async function safeApiCall<T>(operation: () => Promise<T>): Promise<T | null> {
  try {
    return await operation();
  } catch (error: any) {
    if (error.message.includes('400')) {
      console.error('Invalid request - check parameters');
    } else if (error.message.includes('404')) {
      console.error('Resource not found');
    } else if (error.message.includes('409')) {
      console.error('Conflict - resource already exists');
    } else if (error.message.includes('503')) {
      console.error('Service unavailable - retry later');
      // Implement exponential backoff
    }
    return null;
  }
}
```

---

## Rate Limiting & Best Practices

> `@section: best_practices`
> `@rate_limit: aware`

### Messaging Rate Limits
- **Individual messages**: No hard limit, but use delays
- **Bulk messaging**: Built-in delay controls (default 3s between messages)
- **Randomize delays**: Enable to avoid pattern detection
- **Deep history**: Use sparingly (may trigger WhatsApp rate limiting)

### Recommended Practices

```typescript
// 1. Always check session status before sending
async function safeSend(sessionId: string, chatId: string, text: string) {
  const session = await api.getSession(sessionId);
  if (session.status !== 'ready') {
    throw new Error('Session not ready');
  }
  return api.sendText(sessionId, chatId, text);
}

// 2. Use templates for consistent messaging
await api.sendTemplate(sessionId, chatId, 'order-confirmation', {
  customer: customerName,
  orderId: order.id
});

// 3. Check number exists before first contact
const check = await api.checkNumber(sessionId, phone);
if (check.exists) {
  await api.sendText(sessionId, `${phone}@c.us`, message);
}

// 4. Use typing indicators for natural feel
await api.request(`/sessions/${sessionId}/chats/typing`, {
  method: 'POST',
  body: JSON.stringify({ chatId, state: 'typing' })
});
// Send message after 1-2 seconds
await new Promise(r => setTimeout(r, 1500));
await api.sendText(sessionId, chatId, text);

// 5. Always handle webhooks idempotently
// Use messageId to prevent duplicate processing
const processed = await db.messages.findUnique({
  where: { messageId: data.id }
});
if (processed) return; // Already handled

// 6. Implement retry with exponential backoff
async function retryWithBackoff<T>(fn: () => Promise<T>, maxRetries = 3): Promise<T> {
  for (let i = 0; i < maxRetries; i++) {
    try {
      return await fn();
    } catch (error) {
      if (i === maxRetries - 1) throw error;
      const delay = Math.pow(2, i) * 1000;
      await new Promise(r => setTimeout(r, delay));
    }
  }
  throw new Error('Max retries exceeded');
}
```

### Security Checklist
- [ ] Store API keys in environment variables
- [ ] Use IP allowlists for production keys
- [ ] Verify webhook signatures
- [ ] Implement key rotation (set expiration dates)
- [ ] Monitor audit logs regularly
- [ ] Use HTTPS only for webhook URLs
- [ ] Encrypt stored message data
- [ ] Implement access controls for session management

---

## Appendix: Complete Endpoint Map

> `@section: endpoint_map`
> `@total: 90+ endpoints`

| Method | Endpoint | Tag | Description |
|--------|----------|-----|-------------|
| POST | `/api/sessions` | sessions | Create session |
| GET | `/api/sessions` | sessions | List sessions |
| GET | `/api/sessions/{id}` | sessions | Get session |
| DELETE | `/api/sessions/{id}` | sessions | Delete session |
| POST | `/api/sessions/{id}/start` | sessions | Start session |
| POST | `/api/sessions/{id}/stop` | sessions | Stop session |
| POST | `/api/sessions/{id}/force-kill` | sessions | Force kill session |
| GET | `/api/sessions/{id}/qr` | sessions | Get QR code |
| POST | `/api/sessions/{id}/pairing-code` | sessions | Get pairing code |
| GET | `/api/sessions/{id}/groups` | sessions | List session groups |
| GET | `/api/sessions/{id}/chats` | sessions | List session chats |
| POST | `/api/sessions/{id}/chats/read` | sessions | Mark chat read |
| POST | `/api/sessions/{id}/chats/unread` | sessions | Mark chat unread |
| POST | `/api/sessions/{id}/chats/delete` | sessions | Delete chat |
| POST | `/api/sessions/{id}/chats/typing` | sessions | Send typing indicator |
| GET | `/api/sessions/stats/overview` | sessions | Session stats |
| GET | `/api/sessions/{sessionId}/messages` | messages | Get message history |
| POST | `/api/sessions/{sessionId}/messages/send-text` | messages | Send text |
| POST | `/api/sessions/{sessionId}/messages/send-template` | messages | Send template |
| POST | `/api/sessions/{sessionId}/messages/send-image` | messages | Send image |
| POST | `/api/sessions/{sessionId}/messages/send-video` | messages | Send video |
| POST | `/api/sessions/{sessionId}/messages/send-audio` | messages | Send audio |
| POST | `/api/sessions/{sessionId}/messages/send-document` | messages | Send document |
| POST | `/api/sessions/{sessionId}/messages/send-location` | messages | Send location |
| POST | `/api/sessions/{sessionId}/messages/send-contact` | messages | Send contact |
| POST | `/api/sessions/{sessionId}/messages/send-sticker` | messages | Send sticker |
| POST | `/api/sessions/{sessionId}/messages/send-product` | messages | Send product |
| POST | `/api/sessions/{sessionId}/messages/send-catalog` | messages | Send catalog |
| POST | `/api/sessions/{sessionId}/messages/reply` | messages | Reply to message |
| POST | `/api/sessions/{sessionId}/messages/forward` | messages | Forward message |
| POST | `/api/sessions/{sessionId}/messages/react` | messages | React to message |
| GET | `/api/sessions/{sessionId}/messages/{chatId}/history` | messages | Fetch live history |
| GET | `/api/sessions/{sessionId}/messages/{chatId}/{msgId}/reactions` | messages | Get reactions |
| POST | `/api/sessions/{sessionId}/messages/delete` | messages | Delete message |
| POST | `/api/sessions/{sessionId}/messages/send-bulk` | messages | Bulk send |
| GET | `/api/sessions/{sessionId}/messages/batch/{batchId}` | messages | Batch status |
| POST | `/api/sessions/{sessionId}/messages/batch/{batchId}/cancel` | messages | Cancel batch |
| POST | `/api/sessions/{sessionId}/webhooks` | webhooks | Create webhook |
| GET | `/api/sessions/{sessionId}/webhooks` | webhooks | List webhooks |
| GET | `/api/sessions/{sessionId}/webhooks/{id}` | webhooks | Get webhook |
| PUT | `/api/sessions/{sessionId}/webhooks/{id}` | webhooks | Update webhook |
| DELETE | `/api/sessions/{sessionId}/webhooks/{id}` | webhooks | Delete webhook |
| POST | `/api/sessions/{sessionId}/webhooks/{id}/test` | webhooks | Test webhook |
| GET | `/api/webhooks/delivery-failures` | webhooks | Failed deliveries |
| GET | `/api/webhooks` | webhooks | List all webhooks |
| GET | `/api/sessions/{sessionId}/contacts` | contacts | List contacts |
| GET | `/api/sessions/{sessionId}/contacts/{contactId}` | contacts | Get contact |
| GET | `/api/sessions/{sessionId}/contacts/check/{number}` | contacts | Check number |
| GET | `/api/sessions/{sessionId}/contacts/{contactId}/profile-picture` | contacts | Profile picture |
| GET | `/api/sessions/{sessionId}/contacts/{contactId}/phone` | contacts | Resolve phone |
| POST | `/api/sessions/{sessionId}/contacts/{contactId}/block` | contacts | Block contact |
| DELETE | `/api/sessions/{sessionId}/contacts/{contactId}/block` | contacts | Unblock contact |
| GET | `/api/sessions/{sessionId}/groups` | groups | List groups |
| POST | `/api/sessions/{sessionId}/groups` | groups | Create group |
| GET | `/api/sessions/{sessionId}/groups/{groupId}` | groups | Get group |
| POST | `/api/sessions/{sessionId}/groups/{groupId}/participants` | groups | Add participants |
| DELETE | `/api/sessions/{sessionId}/groups/{groupId}/participants` | groups | Remove participants |
| POST | `/api/sessions/{sessionId}/groups/{groupId}/participants/promote` | groups | Promote admin |
| POST | `/api/sessions/{sessionId}/groups/{groupId}/participants/demote` | groups | Demote admin |
| PUT | `/api/sessions/{sessionId}/groups/{groupId}/subject` | groups | Change subject |
| PUT | `/api/sessions/{sessionId}/groups/{groupId}/description` | groups | Change description |
| POST | `/api/sessions/{sessionId}/groups/{groupId}/leave` | groups | Leave group |
| GET | `/api/sessions/{sessionId}/groups/{groupId}/invite-code` | groups | Get invite code |
| POST | `/api/sessions/{sessionId}/groups/{groupId}/invite-code/revoke` | groups | Revoke invite |
| GET | `/api/sessions/{sessionId}/labels` | labels | List labels |
| GET | `/api/sessions/{sessionId}/labels/{labelId}` | labels | Get label |
| GET | `/api/sessions/{sessionId}/labels/chat/{chatId}` | labels | Chat labels |
| POST | `/api/sessions/{sessionId}/labels/chat/{chatId}` | labels | Add label |
| DELETE | `/api/sessions/{sessionId}/labels/chat/{chatId}/{labelId}` | labels | Remove label |
| GET | `/api/sessions/{sessionId}/channels` | channels | List channels |
| GET | `/api/sessions/{sessionId}/channels/{channelId}` | channels | Get channel |
| DELETE | `/api/sessions/{sessionId}/channels/{channelId}` | channels | Unsubscribe |
| GET | `/api/sessions/{sessionId}/channels/{channelId}/messages` | channels | Channel messages |
| POST | `/api/sessions/{sessionId}/channels/subscribe` | channels | Subscribe |
| GET | `/api/sessions/{sessionId}/status` | status | All status updates |
| GET | `/api/sessions/{sessionId}/status/{contactId}` | status | Contact status |
| POST | `/api/sessions/{sessionId}/status/send-text` | status | Send text status |
| POST | `/api/sessions/{sessionId}/status/send-image` | status | Send image status |
| POST | `/api/sessions/{sessionId}/status/send-video` | status | Send video status |
| DELETE | `/api/sessions/{sessionId}/status/{statusId}` | status | Delete status |
| GET | `/api/sessions/{sessionId}/catalog` | catalog | Catalog info |
| GET | `/api/sessions/{sessionId}/catalog/products` | catalog | List products |
| GET | `/api/sessions/{sessionId}/catalog/products/{productId}` | catalog | Get product |
| POST | `/api/sessions/{sessionId}/templates` | templates | Create template |
| GET | `/api/sessions/{sessionId}/templates` | templates | List templates |
| GET | `/api/sessions/{sessionId}/templates/{id}` | templates | Get template |
| PUT | `/api/sessions/{sessionId}/templates/{id}` | templates | Update template |
| DELETE | `/api/sessions/{sessionId}/templates/{id}` | templates | Delete template |
| GET | `/api/plugins` | plugins | List plugins |
| POST | `/api/plugins/install` | plugins | Install plugin (upload) |
| POST | `/api/plugins/install-url` | plugins | Install from URL |
| GET | `/api/plugins/catalog` | plugins | Plugin catalog |
| GET | `/api/plugins/{id}` | plugins | Get plugin |
| DELETE | `/api/plugins/{id}` | plugins | Uninstall plugin |
| POST | `/api/plugins/{id}/enable` | plugins | Enable plugin |
| POST | `/api/plugins/{id}/disable` | plugins | Disable plugin |
| PUT | `/api/plugins/{id}/config` | plugins | Update config |
| GET | `/api/plugins/{id}/config-ui` | plugins | Config UI |
| PUT | `/api/plugins/{id}/config/{sessionId}` | plugins | Session config |
| PUT | `/api/plugins/{id}/sessions` | plugins | Set sessions |
| POST | `/api/plugins/{id}/update` | plugins | Update plugin |
| GET | `/api/plugins/{id}/health` | plugins | Plugin health |
| GET | `/api/infra/status` | infra | Infrastructure status |
| GET | `/api/infra/engines` | infra | Available engines |
| GET | `/api/infra/engines/current` | infra | Current engine |
| GET | `/api/infra/config` | infra | Get config |
| PUT | `/api/infra/config` | infra | Save config |
| POST | `/api/infra/restart` | infra | Restart server |
| GET | `/api/infra/health` | infra | Infra health |
| GET | `/api/infra/export-data` | infra | Export data |
| POST | `/api/infra/import-data` | infra | Import data |
| GET | `/api/infra/storage/files/count` | infra | File count |
| GET | `/api/infra/storage/export` | infra | Export storage |
| POST | `/api/infra/storage/import` | infra | Import storage |
| GET | `/api/stats/overview` | stats | Overall stats |
| GET | `/api/stats/messages` | stats | Message stats |
| GET | `/api/stats/sessions/{sessionId}` | stats | Session stats |
| POST | `/api/auth/api-keys` | auth | Create API key |
| GET | `/api/auth/api-keys` | auth | List API keys |
| GET | `/api/auth/api-keys/{id}` | auth | Get API key |
| PUT | `/api/auth/api-keys/{id}` | auth | Update API key |
| DELETE | `/api/auth/api-keys/{id}` | auth | Delete API key |
| POST | `/api/auth/api-keys/{id}/revoke` | auth | Revoke API key |
| POST | `/api/auth/validate` | auth | Validate key |
| GET | `/api/audit` | audit | List audit logs |
| GET | `/api/health` | health | Health check |
| GET | `/api/health/live` | health | Liveness probe |
| GET | `/api/health/ready` | health | Readiness probe |
| GET | `/api/settings` | settings | Get settings |
| PUT | `/api/settings` | settings | Update settings (501) |

---

> `@end_of_document`
> `@version: 1.0.0`
> `@generated_for: MMPharma ERP Integration`
> `@api_source: https://whatsapp.mmpharma.dev/api/docs#/`
> `@total_sections: 10`
> `@ai_tags: [api-documentation, crm-integration, whatsapp-gateway, webhook-reference, code-examples]`
