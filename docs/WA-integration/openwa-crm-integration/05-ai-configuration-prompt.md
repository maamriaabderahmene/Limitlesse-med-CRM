# AI Configuration Prompt — OpenWA WhatsApp CRM Integration

> **Purpose:** Give this prompt to your AI coding assistant (Cursor, Claude, Copilot)  
> to implement the complete WhatsApp module in your CRM.  
>  
> **OpenWA Host:** `https://whatsapp.mmpharma.dev/`  
> **API Base:** `https://whatsapp.mmpharma.dev/api`  
> **Repo:** https://github.com/rmyndharis/OpenWA

---

## CONTEXT: YOUR EXISTING CRM

You have an existing CRM with:
- **Clients** table with columns: `id`, `name`, `businessName`, `phone`, ...
- **Businesses** table with columns: `id`, `businessName`, `contactName`, `phone`, ...
- **Auth system** with authenticated users (agents)
- **Sidebar navigation** with collapsible sections

You are adding a **WhatsApp module** that integrates with the self-hosted OpenWA API.

---

## REFERENCE FILES

These uploaded files define the complete OpenWA API. Reference them for all API calls:

| File | Module | Key Endpoints |
|------|--------|---------------|
| [`README.md`](./README.md) | Overview | Base URL, auth patterns, pagination |
| [`sessions.md`](./sessions.md) | Session Management | Create, start, stop, delete, QR code, pairing |
| [`messages.md`](./messages.md) | Messaging | Send text, template, image, bulk, batch status |
| [`contacts.md`](./contacts.md) | Contacts | Check WhatsApp registration, profile picture |
| [`templates.md`](./templates.md) | Templates | CRUD for message templates with variables |
| [`webhooks.md`](./webhooks.md) | Webhooks | Inbound message handling, signatures |
| [`auth.md`](./auth.md) | API Keys | Key management, validation |
| [`infrastructure.md`](./infrastructure.md) | Infrastructure | Health, config, export/import |
| [`settings.md`](./settings.md) | Settings | Runtime config read-only |
| [`health.md`](./health.md) | Health Checks | Liveness/readiness probes |
| [`status.md`](./status.md) | Status Updates | WhatsApp stories (Baileys only) |
| [`groups.md`](./groups.md) | Groups | Group management |
| [`audit.md`](./audit.md) | Audit Logs | Query audit trail |
| [`labels.md`](./labels.md) | Labels | WhatsApp Business labels |
| [`channels.md`](./channels.md) | Channels | Newsletter subscriptions |
| [`catalog.md`](./catalog.md) | Catalog | Product catalog |
| [`statistics.md`](./statistics.md) | Statistics | Usage metrics |
| [`plugins.md`](./plugins.md) | Plugins | Plugin system |

---

## REQUIREMENTS

### 1. Sidebar Tabs Collection

Add a **"WhatsApp"** collapsible section in the CRM sidebar with 4 tabs:

```
📱 WhatsApp
  ├── 🔐 Sign In / Sessions
  ├── 📝 Templates
  ├── 👥 Clients
  └── 🏢 Businesses
```

**Routes:**
- `/whatsapp` → redirects to `/whatsapp/signin`
- `/whatsapp/signin` → Session management page
- `/whatsapp/templates` → Saved templates CRUD
- `/whatsapp/clients` → Clients with WhatsApp column + send
- `/whatsapp/businesses` → Businesses with WhatsApp column + send

---

### 2. WhatsApp SignIn / Sessions Page

Each agent has **exactly one** WhatsApp session. They can:

| Action | Behavior |
|--------|----------|
| **Start** | Calls `POST /api/sessions/{id}/start`, shows QR code, polls until connected |
| **Pause** | Calls `POST /api/sessions/{id}/stop`, keeps session but disconnects |
| **Delete** | Calls `DELETE /api/sessions/{id}`, removes entirely from OpenWA + local DB |

**Security:**
- Agent can ONLY start/pause/delete their OWN session
- Session ownership verified on every action via `agent_whatsapp_sessions` table
- If no session exists, auto-create one in OpenWA + store in local DB

**UI States:**
```
No Session     →  [Start Session] button
Starting       →  QR code display + polling animation
Connected      →  Green status + phone number + [Pause] button
Stopped        →  Gray status + [Start] button
Disconnected   →  Red status + [Start] button
```

**API Flow for Start:**
1. `GET /api/sessions` — find agent's session
2. If none: `POST /api/sessions` — create with `name: agent-{name}`
3. `POST /api/sessions/{id}/start` — start session
4. `GET /api/sessions/{id}/qr` — poll every 3s for QR code
5. Agent scans QR with WhatsApp app
6. Poll session status until `connected`

---

### 3. Saved Templates Page

Full CRUD for message templates. Templates use `{{variable}}` syntax.

**No session restriction:** Templates are stored per-session in OpenWA. Use the agent's connected session for all template operations.

**Fields:**
- `name` — unique identifier (e.g., `welcome-message`)
- `header` — optional header text
- `body` — main message with `{{variables}}`
- `footer` — optional footer text

**API Endpoints:**
- `GET /api/sessions/{sessionId}/templates` — list all
- `POST /api/sessions/{sessionId}/templates` — create
- `PUT /api/sessions/{sessionId}/templates/{id}` — update
- `DELETE /api/sessions/{sessionId}/templates/{id}` — delete

**Variable Extraction:**
```typescript
const vars = template.body.match(/\{\{(\w+)\}\}/g)?.map(v => v.slice(2, -2)) || [];
```

---

### 4. WhatsApp Clients Page

Similar to the existing Clients page but with these **key differences**:

**REMOVED features (compared to regular Clients):**
- ❌ Import button
- ❌ Export button
- ❌ Assign button

**ADDED features:**
- ✅ Row selection (checkboxes)
- ✅ WhatsApp Status column (after Business Name)
- ✅ "Send" button that appears when rows are selected
- ✅ Send opens template selector modal

**Table Columns:**
```
[⬜] | Name | Business Name | WhatsApp | Phone | Actions
```

**WhatsApp Status Column:**
- Shows green WhatsApp icon if number is registered
- Shows gray icon if not registered
- Uses `GET /api/sessions/{sessionId}/contacts/check/{number}`
- Debounced (400ms), cached for 24h

**Send Flow:**
1. Agent selects 1+ rows via checkboxes
2. "Send WhatsApp" button appears in bottom bar
3. Click opens modal with template selector
4. Agent picks template, fills variables
5. Sends via `POST /api/sessions/{sessionId}/messages/send-template`
6. 2-second delay between each recipient

---

### 5. WhatsApp Businesses Page

Identical to WhatsApp Clients page but for the **Businesses** entity.

**Table Columns:**
```
[⬜] | Business Name | WhatsApp | Contact Name | Phone | Actions
```

Same send flow, same WhatsApp status column, same removed features.

---

### 6. Per-Agent Session Model (CRITICAL)

```
┌─────────────┐        ┌──────────────────────┐        ┌─────────────────┐
│  CRM Agent  │◄──────►│  agent_whatsapp_     │◄──────►│  OpenWA Session │
│  (user)     │   1:1  │  sessions (DB)       │   1:1  │  (OpenWA API)   │
└─────────────┘        └──────────────────────┘        └─────────────────┘
```

**Database Table:**
```sql
CREATE TABLE agent_whatsapp_sessions (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  agent_id          UUID NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
  openwa_session_id UUID NOT NULL UNIQUE,
  name              VARCHAR(100) NOT NULL,
  phone_number      VARCHAR(20),
  status            VARCHAR(20) DEFAULT 'stopped',
  created_at        TIMESTAMP DEFAULT NOW(),
  updated_at        TIMESTAMP DEFAULT NOW()
);
```

**Rules:**
1. Every agent has exactly 1 session (one-to-one)
2. Agent can only send messages through THEIR session
3. Agent can only start/pause/delete THEIR session
4. Session state is persisted in both CRM DB and OpenWA
5. On login, load session status from OpenWA and sync to DB

**Message Logging:**
```sql
CREATE TABLE whatsapp_message_log (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  agent_id        UUID NOT NULL REFERENCES users(id),
  session_id      UUID NOT NULL,
  recipient_type  VARCHAR(20) NOT NULL, -- 'client' or 'business'
  recipient_id    UUID NOT NULL,
  recipient_phone VARCHAR(20) NOT NULL,
  template_name   VARCHAR(100),
  message_body    TEXT NOT NULL,
  status          VARCHAR(20) DEFAULT 'pending',
  sent_at         TIMESTAMP,
  created_at      TIMESTAMP DEFAULT NOW()
);
```

---

### 7. WhatsApp Status Column

For every row in Clients/Businesses tables, show a WhatsApp icon after the Business Name column:

| State | Icon | Tooltip |
|-------|------|---------|
| On WhatsApp | Green filled `MessageCircle` | "WhatsApp available" |
| Not on WhatsApp | Gray `MessageCircleOff` | "Not on WhatsApp" |
| Checking | Spinning `Loader2` | "Checking..." |
| No session | Gray `MessageCircle` | "Sign in to check" |

**API:** `GET /api/sessions/{sessionId}/contacts/check/{number}`

**Phone normalization:** Strip all non-numeric chars before sending.

---

## API CLIENT SETUP

```typescript
// services/openwa.client.ts
const OPENWA_BASE = 'https://whatsapp.mmpharma.dev/api';
const OPENWA_API_KEY = process.env.OPENWA_API_KEY; // Server-side only

class OpenWAClient {
  async request(method: string, endpoint: string, body?: object) {
    const res = await fetch(`${OPENWA_BASE}${endpoint}`, {
      method,
      headers: {
        'Content-Type': 'application/json',
        'X-API-Key': OPENWA_API_KEY,
      },
      body: body ? JSON.stringify(body) : undefined,
    });
    if (!res.ok) throw new Error(`OpenWA ${res.status}: ${await res.text()}`);
    return res.json();
  }
}

export const openwa = new OpenWAClient();
```

---

## KEY API ENDPOINTS CHEATSHEET

### Sessions
```
POST   /api/sessions                    → Create
GET    /api/sessions                    → List
GET    /api/sessions/{id}               → Get
DELETE /api/sessions/{id}               → Delete
POST   /api/sessions/{id}/start         → Start
POST   /api/sessions/{id}/stop          → Stop
POST   /api/sessions/{id}/force-kill    → Force kill
GET    /api/sessions/{id}/qr            → Get QR code
```

### Messages
```
POST /api/sessions/{id}/messages/send-text      → Send text
POST /api/sessions/{id}/messages/send-template  → Send with template
POST /api/sessions/{id}/messages/send-bulk      → Bulk send
GET  /api/sessions/{id}/messages/batch/{bid}    → Batch status
```

### Contacts
```
GET /api/sessions/{id}/contacts/check/{number}  → Check WhatsApp registration
```

### Templates
```
GET    /api/sessions/{id}/templates        → List
POST   /api/sessions/{id}/templates        → Create
PUT    /api/sessions/{id}/templates/{tid}  → Update
DELETE /api/sessions/{id}/templates/{tid}  → Delete
```

---

## ENVIRONMENT VARIABLES

```env
OPENWA_BASE_URL=https://whatsapp.mmpharma.dev/api
OPENWA_API_KEY=owa_k1_your_admin_api_key
OPENWA_WEBHOOK_SECRET=your_webhook_hmac_secret
OPENWA_WEBHOOK_URL=https://your-crm.com/api/webhooks/whatsapp
```

---

## IMPLEMENTATION ORDER

1. **Database**: Run migration for `agent_whatsapp_sessions` + `whatsapp_message_log`
2. **API Client**: Create `OpenWAClient` service
3. **Session Service**: Agent session CRUD with ownership checks
4. **Sidebar**: Add WhatsApp section with 4 tabs
5. **SignIn Page**: Session start/pause/delete with QR code
6. **Templates Page**: Full CRUD
7. **WhatsApp Status Hook**: `useWhatsAppStatus` with debounce + cache
8. **Clients Page**: Table with checkboxes + WhatsApp column + send modal
9. **Businesses Page**: Same as Clients
10. **Send Modal**: Template selector with variable inputs
11. **Backend Routes**: Secure API routes with ownership middleware
12. **Webhooks**: Inbound message handler (optional phase 2)

---

## SECURITY CHECKLIST

- [ ] API key stored server-side only, never exposed to frontend
- [ ] Every session action validates agent ownership
- [ ] `requireSessionOwnership` middleware on all send routes
- [ ] Rate limiting: 2s delay between bulk messages
- [ ] Phone numbers sanitized before API calls
- [ ] Webhook signatures verified with HMAC-SHA256
- [ ] All sends logged to `whatsapp_message_log`
- [ ] QR codes only shown to authenticated owner
- [ ] Sessions cleaned up when agent is deleted

---

## NOTES

- The OpenWA instance is already hosted at `https://whatsapp.mmpharma.dev/`
- You need the admin API key from the OpenWA dashboard to create scoped keys
- Each agent scans their own QR code — this is personal WhatsApp Web connection
- Templates are stored per-session in OpenWA, not globally
- The WhatsApp status column requires an active session to check numbers
- All API calls require `X-API-Key` header authentication
- Webhook payload verification uses HMAC-SHA256 with the configured secret
