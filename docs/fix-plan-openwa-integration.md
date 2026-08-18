# OpenWA CRM Integration Fix Plan — Prompt for AI Agent

> **CRM Repo:** `Desktop/BizTrack-CRM`  
> **OpenWA Server:** `https://whatsapp.mmpharma.dev` (hosted separately as infrastructure)  
> **OpenWA Repo:** `Desktop/OpenWA`  
> **OpenWA Docs:** `https://whatsapp.mmpharma.dev/api/docs`  
> **Goal:** Fix Internal Server Errors, status sync, media uploads, and smart request management

---

## TABLE OF CONTENTS

1. [Architecture Overview](#part-1-architecture-overview)
2. [Debugging Layer Pipeline](#part-2-debugging-layer-pipeline)
3. [Internal Server Error: `/api/surveys` & `/api/clients`](#part-3-internal-server-error-fix)
4. [Session Status Not Syncing to "Connected"](#part-4-session-status-sync-fix)
5. [Smart Request Management (No Polling on Non-WhatsApp Pages)](#part-5-smart-request-management)
6. [Media Message Uploads Fix](#part-6-media-message-uploads-fix)
7. [Correct OpenWA API Endpoints & Payloads](#part-7-correct-openwa-api-endpoints--payloads)
8. [Environment Configuration](#part-8-environment-configuration)
9. [Verification Checklist](#part-9-verification-checklist)

---

## PART 1 — Architecture Overview

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                              BIZTRACK CRM                                    │
│  ┌─────────────┐  ┌─────────────┐  ┌─────────────┐  ┌─────────────────────┐ │
│  │  /clients   │  │ /businesses │  │ /collection │  │   /whatsapp/signin   │ │
│  │  /surveys   │  │             │  │             │  │   /whatsapp/chat     │ │
│  └──────┬──────┘  └──────┬──────┘  └──────┬──────┘  └──────────┬──────────┘ │
│         │                  │                  │                    │          │
│         └──────────────────┴──────────────────┘                    │          │
│                            │                                       │          │
│              ┌─────────────┴─────────────┐                         │          │
│              │   CRM Backend (Express)   │◄──────────────────────┘          │
│              │   /api/whatsapp/* proxy   │   (WhatsApp routes only)         │
│              └─────────────┬─────────────┘                                    │
│                            │                                                │
│         ┌──────────────────┴──────────────────┐                             │
│         │         HTTP / HTTPS                │                             │
│         └──────────────────┬──────────────────┘                             │
│                            │                                                │
│              ┌─────────────┴─────────────┐                                  │
│              │   OpenWA Server             │                                  │
│              │   whatsapp.mmpharma.dev    │                                  │
│              │   Port 2785 → /api          │                                  │
│              │   NestJS + whatsapp-web.js  │                                  │
│              └─────────────────────────────┘                                  │
└─────────────────────────────────────────────────────────────────────────────┘
```

**Key Principle:** The CRM frontend NEVER talks directly to `whatsapp.mmpharma.dev`. It talks to the CRM backend, which proxies to OpenWA. This keeps the API key server-side.

---

## PART 2 — Debugging Layer Pipeline

When you see "Internal Server Error", investigate in this exact order:

### Layer 1 — Browser Network Tab (Frontend)
```
1. Open DevTools → Network tab
2. Reproduce the error
3. Check the failing request:
   - URL (is it /api/surveys? is it /api/whatsapp/*?)
   - Status code (500? 404? 401?)
   - Response body (what does the server say?)
   - Request payload (are params correct?)
```

### Layer 2 — CRM Backend Logs (Vercel / Console)
```
1. Check Vercel deployment logs
2. Look for:
   - Unhandled exceptions
   - Mongoose/MongoDB errors
   - Missing environment variables
   - Incorrect route handlers
3. Common patterns:
   - "Cannot read property of undefined" → missing populate()
   - "Cast to ObjectId failed" → wrong ID format
   - "Route not found" → route not registered in Express
```

### Layer 3 — MongoDB / Mongoose (Database)
```
1. Connect to MongoDB (MongoDB Compass or mongosh)
2. Run the query manually:
   db.surveys.find({ clientId: ObjectId("6a2fc16922f950ac86617386") })
3. Check if:
   - Collection exists
   - Documents have the expected schema
   - Indexes are correct
   - Relations (ref) point to valid collections
```

### Layer 4 — OpenWA Server (Infrastructure)
```
1. SSH into whatsapp.mmpharma.dev server
2. Check Docker logs:
   docker logs openwa-api --tail 100
3. Check if OpenWA is healthy:
   curl https://whatsapp.mmpharma.dev/api/health
4. Verify API key is valid:
   curl -H "X-API-Key: YOUR_KEY" https://whatsapp.mmpharma.dev/api/sessions
```

---

## PART 3 — Internal Server Error Fix

### Problem 1: `GET /api/surveys` → 500 Internal Server Error

**Investigation Steps:**

```bash
# Step 1: Test in browser directly
https://mmparapharma-erp.vercel.app/api/surveys?clientId=6a2fc16922f950ac86617386&limit=50

# Step 2: Check if the route exists in your Express app
# Look for: server/routes/surveys.routes.ts or similar

# Step 3: Check the route handler
# Does it use req.query.clientId correctly?
# Does it validate the ObjectId format?

# Step 4: Check Mongoose model
# Does the Survey model have: clientId: { type: Schema.Types.ObjectId, ref: 'Client' }?
# Is the collection name correct (surveys vs survey)?
```

**Common Fixes:**

| Issue | Fix |
|-------|-----|
| Missing `clientId` param validation | Add `if (!clientId) return res.status(400).json({ error: 'clientId required' })` |
| Wrong query syntax | Use `find({ clientId: new mongoose.Types.ObjectId(clientId) })` not string comparison |
| Collection doesn't exist | Ensure `mongoose.model('Survey', surveySchema)` is imported before route registration |
| `populate()` on missing ref | Check if `Client` model is registered: `mongoose.modelNames().includes('Client')` |

**Example Correct Route Handler:**

```typescript
// routes/surveys.routes.ts — CORRECTED
import { Router } from 'express';
import mongoose from 'mongoose';
import { Survey } from '../models/survey.model';

const router = Router();

router.get('/surveys', async (req, res) => {
  try {
    const { clientId, limit = 50 } = req.query;

    // VALIDATION: clientId is required
    if (!clientId) {
      return res.status(400).json({ error: 'clientId query parameter is required' });
    }

    // VALIDATION: clientId must be valid ObjectId
    if (!mongoose.Types.ObjectId.isValid(clientId as string)) {
      return res.status(400).json({ error: 'Invalid clientId format' });
    }

    const surveys = await Survey.find({ clientId: new mongoose.Types.ObjectId(clientId as string) })
      .limit(Number(limit))
      .sort({ createdAt: -1 })
      .populate('clientId', 'name phone') // optional: populate client data
      .lean();

    res.json(surveys);
  } catch (err) {
    console.error('[Surveys] Error:', err);
    res.status(500).json({ error: 'Internal server error', details: err instanceof Error ? err.message : 'Unknown' });
  }
});

export default router;
```

### Problem 2: `GET /api/clients/6a2fc16922f950ac86617386` → 500

**Investigation Steps:**

```bash
# Step 1: Check if the ID is a valid MongoDB ObjectId
# 6a2fc16922f950ac86617386 → 24 hex chars ✓ (valid format)

# Step 2: Check if route parameter is correctly named
# Express: router.get('/clients/:id', ...) → req.params.id
# NOT req.params.clientId unless route is /clients/:clientId

# Step 3: Check Mongoose model
db.clients.findOne({ _id: ObjectId("6a2fc16922f950ac86617386") })
```

**Common Fixes:**

| Issue | Fix |
|-------|-----|
| Route param mismatch | Ensure `req.params.id` matches route definition `/:id` |
| Missing `async/await` | Wrap DB call in `try/catch` with proper error handling |
| Model not imported | Verify `import { Client } from '../models/client.model'` at top of file |

---

## PART 4 — Session Status Sync Fix

### Problem

Session starts on OpenWA server and shows `status: "ready"` with phone number, but CRM still shows "starting" or blank.

### Root Cause

OpenWA uses **`ready`** as the connected status, NOT `"connected"`. Your CRM code may be checking for `"connected"` which never comes.

### OpenWA Session Status Lifecycle

| Status | Meaning | CRM Action |
|--------|---------|------------|
| `created` | Session exists, engine not started | Call `POST /start` |
| `initializing` | Engine starting | Show spinner |
| `qr_ready` | QR code available | Show QR to user |
| `authenticating` | QR scanned, handshake in progress | Show "Linking..." |
| **`ready`** | ✅ Fully connected, can send/receive | Show phone number, enable messaging |
| `disconnected` | Link closed | Offer restart |
| `failed` | Terminal error | Show error, allow retry |

### Fix: Map OpenWA Status to CRM Status

```typescript
// services/agent.session.service.ts — STATUS MAPPING FIX

function mapOpenWAStatus(openwaStatus: string): SessionState['status'] {
  switch (openwaStatus) {
    case 'ready':
      return 'connected'; // ← MAP "ready" → "connected" for CRM UI
    case 'initializing':
    case 'qr_ready':
    case 'authenticating':
      return 'starting';
    case 'disconnected':
      return 'disconnected';
    case 'failed':
      return 'error';
    case 'created':
      return 'stopped';
    default:
      return null;
  }
}

// In getLiveStatus():
const live = await openwaGet(`/sessions/${session.openwaSessionId}`);
const mappedStatus = mapOpenWAStatus(live.status);

// Update DB with mapped status
await db.agentWhatsappSessions.update(session.id, {
  status: mappedStatus, // Now "connected" instead of "ready"
  phoneNumber: live.phone,
  pushName: live.pushName,
});
```

### Fix: getLiveStatus Must Always Fetch Fresh

```typescript
// services/agent.session.service.ts — getLiveStatus

async getLiveStatus(agentId: string) {
  // 1. Get CRM session record
  const session = await db.agentWhatsappSessions.findByAgentId(agentId);
  if (!session) return null;

  // 2. ALWAYS fetch fresh from OpenWA (never trust cached state)
  try {
    const live = await openwaGet<{
      status: string;
      phone: string | null;
      pushName: string | null;
      connectedAt: string | null;
      lastActive: string | null;
    }>(`/sessions/${session.openwaSessionId}`);

    // 3. Map OpenWA status to CRM status
    const mappedStatus = mapOpenWAStatus(live.status);

    // 4. Sync to DB if changed
    const needsUpdate =
      mappedStatus !== session.status ||
      live.phone !== session.phoneNumber ||
      live.pushName !== session.pushName;

    if (needsUpdate) {
      await db.agentWhatsappSessions.update(session.id, {
        status: mappedStatus,
        phoneNumber: live.phone || session.phoneNumber,
        pushName: live.pushName || session.pushName,
        connectedAt: live.connectedAt
          ? new Date(live.connectedAt)
          : mappedStatus === 'connected'
            ? new Date()
            : session.connectedAt,
        lastActiveAt: new Date(),
      });

      // Re-fetch updated record
      return await db.agentWhatsappSessions.findByAgentId(agentId);
    }

    return session;
  } catch (err) {
    console.warn(`[AgentSession] OpenWA unreachable:`, err);
    return session; // Return last known state
  }
}
```

---

## PART 5 — Smart Request Management

### Problem

WhatsApp session/QR API calls fire every 3 seconds on **ALL pages** (dashboard, settings, clients, etc.). They should only poll on WhatsApp-specific pages.

### Solution: Route-Aware Polling

**Pages that need ACTIVE polling (every 3s):**
- `/whatsapp/signin` — needs QR code updates
- `/whatsapp` — dashboard status
- `/whatsapp/chat` — live chat
- `/whatsapp/templates` — template management

**Pages that need ONE-TIME check only:**
- `/clients` — check if WhatsApp available for "Send" button
- `/businesses` — same
- `/collection` — same
- `/surveys` — no WhatsApp needed
- `/dashboard` — no WhatsApp needed
- `/settings` — no WhatsApp needed

### Implementation

**Option A: Context-Based Polling (Recommended)**

```typescript
// contexts/WhatsAppSessionContext.tsx

import { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import { useLocation } from 'react-router-dom';
import { useAuth } from './useAuth';
import { AgentSessionService } from '../services/agent.session.service';

const POLLING_ROUTES = ['/whatsapp/signin', '/whatsapp', '/whatsapp/chat', '/whatsapp/templates'];
const ONE_CHECK_ROUTES = ['/clients', '/businesses', '/collection'];

const WhatsAppSessionContext = createContext(null);

export function WhatsAppSessionProvider({ children }) {
  const { user } = useAuth();
  const location = useLocation();
  const [sessionState, setSessionState] = useState({ /* ... */ });
  const pollRef = useRef(null);

  const isPollingRoute = POLLING_ROUTES.some(r => location.pathname.startsWith(r));
  const isOneCheckRoute = ONE_CHECK_ROUTES.some(r => location.pathname.startsWith(r));

  // ONE-TIME check for clients/businesses/collection
  useEffect(() => {
    if (!isOneCheckRoute || !user?.id) return;
    
    AgentSessionService.getLiveStatus(user.id)
      .then(session => {
        if (session?.status === 'connected') {
          setSessionState({ canSend: true, phone: session.phoneNumber, sessionId: session.openwaSessionId });
        } else {
          setSessionState({ canSend: false });
        }
      })
      .catch(() => setSessionState({ canSend: false }));
  }, [isOneCheckRoute, user?.id]); // Only runs when entering these routes

  // ACTIVE polling for WhatsApp routes
  useEffect(() => {
    if (!isPollingRoute || !user?.id) return;

    const poll = async () => {
      const session = await AgentSessionService.getLiveStatus(user.id);
      setSessionState(session);
      pollRef.current = setTimeout(poll, 3000);
    };

    poll();

    return () => {
      if (pollRef.current) clearTimeout(pollRef.current);
    };
  }, [isPollingRoute, user?.id]);

  return (
    <WhatsAppSessionContext.Provider value={sessionState}>
      {children}
    </WhatsAppSessionContext.Provider>
  );
}

export const useWhatsAppSession = () => useContext(WhatsAppSessionContext);
```

**Usage in Pages:**

```tsx
// pages/ClientsPage.tsx
import { useWhatsAppSession } from '../contexts/WhatsAppSessionContext';

export function ClientsPage() {
  const { canSend, phone, sessionId } = useWhatsAppSession();
  // canSend is true ONLY if agent has connected WhatsApp session
  // No polling happens here — single check on mount
}
```

```tsx
// pages/whatsapp/SignInPage.tsx
import { useWhatsAppSession } from '../contexts/WhatsAppSessionContext';

export function SignInPage() {
  const { status, qrCode, phoneNumber } = useWhatsAppSession();
  // Active polling every 3s happens automatically
}
```

---

## PART 6 — Media Message Uploads Fix

### Problem

Message templates currently only support text. Need to support: image, video, document, audio.

### OpenWA Media Send Endpoints

All media routes share a **flat** request body (no nested wrappers). Provide exactly one media source: `url` OR `base64`.

| Type | Endpoint | Required Fields | Optional |
|------|----------|-----------------|------------|
| Image | `POST /api/sessions/{id}/messages/send-image` | `chatId`, `url` OR `base64`+`mimetype` | `caption`, `filename` |
| Video | `POST /api/sessions/{id}/messages/send-video` | `chatId`, `url` OR `base64`+`mimetype` | `caption`, `filename` |
| Document | `POST /api/sessions/{id}/messages/send-document` | `chatId`, `url` OR `base64`+`mimetype` | `filename`, `caption` |
| Audio | `POST /api/sessions/{id}/messages/send-audio` | `chatId`, `url` OR `base64`+`mimetype` | `mimetype` (caption ignored) |

### Media Size Cap
- Default: **50 MiB** (52,428,800 bytes)
- Set by `MEDIA_DOWNLOAD_MAX_BYTES` env var on OpenWA server

### Flow: Upload Media → Get URL → Send via OpenWA

```
┌─────────────┐     ┌─────────────┐     ┌─────────────┐     ┌─────────────┐
│   User      │────►│  CRM Upload │────►│  CRM Storage│────►│  Public URL │
│ Selects File│     │   Endpoint  │     │  (local/S3) │     │  (signed)   │
└─────────────┘     └─────────────┘     └─────────────┘     └──────┬──────┘
                                                                     │
┌─────────────┐     ┌─────────────┐     ┌─────────────┐            │
│   OpenWA    │◄────│  CRM Backend  │◄────│  Send Media │◄───────────┘
│   Server    │     │   Proxy       │     │   Request   │
└─────────────┘     └─────────────┘     └─────────────┘
```

### Implementation Steps

**Step 1: Add Upload Endpoint in CRM Backend**

```typescript
// server/routes/upload.routes.ts
import { Router } from 'express';
import multer from 'multer';
import path from 'path';
import { v4 as uuidv4 } from 'uuid';

const upload = multer({ dest: 'uploads/whatsapp/' });
const router = Router();

router.post('/upload', upload.single('file'), (req, res) => {
  if (!req.file) {
    return res.status(400).json({ error: 'No file uploaded' });
  }

  // Generate public URL (in production, use S3 signed URL)
  const fileUrl = `${process.env.CRM_BASE_URL}/uploads/whatsapp/${req.file.filename}`;

  res.json({
    url: fileUrl,
    filename: req.file.originalname,
    mimetype: req.file.mimetype,
    size: req.file.size,
  });
});

export default router;
```

**Step 2: Update Template Service for Media**

```typescript
// services/template.service.ts — MEDIA SUPPORT

export const TemplateService = {
  // ... existing text template methods ...

  /**
   * Create a media template (image, video, document, audio)
   */
  async createMedia(
    sessionId: string,
    name: string,
    type: 'image' | 'video' | 'document' | 'audio',
    file: File,
    caption?: string
  ): Promise<WhatsAppTemplate> {
    // 1. Upload file to CRM storage
    const formData = new FormData();
    formData.append('file', file);

    const uploadRes = await fetch('/api/upload', {
      method: 'POST',
      body: formData,
    });

    if (!uploadRes.ok) throw new Error('Upload failed');
    const { url, filename, mimetype } = await uploadRes.json();

    // 2. Create template record
    const template: WhatsAppTemplate = {
      id: `local_${Date.now()}`,
      sessionId,
      name,
      type,
      caption,
      mediaUrl: url,
      mediaFileName: filename,
      mediaMimeType: mimetype,
      createdAt: new Date().toISOString(),
    };

    // 3. Save to localStorage (or CRM DB)
    this.saveLocalTemplate(template);
    return template;
  },

  /**
   * Send media template via OpenWA
   */
  async send(
    sessionId: string,
    template: WhatsAppTemplate,
    chatId: string
  ): Promise<{ messageId: string }> {
    const normalizedChatId = chatId.includes('@') ? chatId : `${chatId}@c.us`;

    const endpointMap = {
      image: '/messages/send-image',
      video: '/messages/send-video',
      document: '/messages/send-document',
      audio: '/messages/send-audio',
      text: '/messages/send-text',
    };

    const endpoint = endpointMap[template.type];
    if (!endpoint) throw new Error(`Unknown type: ${template.type}`);

    const payload: any = {
      chatId: normalizedChatId,
      url: template.mediaUrl,
    };

    // Add optional fields
    if (template.caption && template.type !== 'audio') {
      payload.caption = template.caption;
    }
    if (template.mediaFileName && template.type === 'document') {
      payload.filename = template.mediaFileName;
    }
    if (template.mediaMimeType) {
      payload.mimetype = template.mediaMimeType;
    }

    return openwaPost(endpoint.replace('{id}', sessionId), payload);
  },
};
```

**Step 3: UI for Media Template Creation**

```tsx
// components/whatsapp/MediaTemplateForm.tsx

export function MediaTemplateForm({ sessionId, onCreated }) {
  const [type, setType] = useState<'image' | 'video' | 'document' | 'audio'>('image');
  const [file, setFile] = useState<File | null>(null);
  const [caption, setCaption] = useState('');
  const [preview, setPreview] = useState<string | null>(null);

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selected = e.target.files?.[0];
    if (!selected) return;

    // Validate size (50MB max)
    if (selected.size > 52_428_800) {
      alert('File too large. Max 50MB.');
      return;
    }

    setFile(selected);

    // Generate preview
    const reader = new FileReader();
    reader.onloadend = () => setPreview(reader.result as string);
    reader.readAsDataURL(selected);
  };

  const handleSubmit = async () => {
    if (!file) return;
    const template = await TemplateService.createMedia(
      sessionId,
      `template-${Date.now()}`,
      type,
      file,
      caption
    );
    onCreated(template);
  };

  return (
    <div>
      <select value={type} onChange={e => setType(e.target.value as any)}>
        <option value="image">Image</option>
        <option value="video">Video</option>
        <option value="document">Document</option>
        <option value="audio">Audio</option>
      </select>

      <input
        type="file"
        accept={getAcceptTypes(type)}
        onChange={handleFileSelect}
      />

      {preview && type === 'image' && <img src={preview} style={{ maxWidth: 200 }} />}
      {preview && type === 'video' && <video src={preview} controls style={{ maxWidth: 200 }} />}
      {preview && type === 'audio' && <audio src={preview} controls />}

      <input
        placeholder="Caption (optional)"
        value={caption}
        onChange={e => setCaption(e.target.value)}
      />

      <button onClick={handleSubmit}>Create Template</button>
    </div>
  );
}

function getAcceptTypes(type: string): string {
  switch (type) {
    case 'image': return 'image/*';
    case 'video': return 'video/*';
    case 'audio': return 'audio/*';
    case 'document': return '.pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt,.zip';
    default: return '*/*';
  }
}
```

---

## PART 7 — Correct OpenWA API Endpoints & Payloads

### Base URL
```
https://whatsapp.mmpharma.dev/api
```

### Authentication Header
```
X-API-Key: owa_k1_your_key_here
```

### Session Management

| Action | Method | Endpoint | Payload | Response |
|--------|--------|----------|---------|----------|
| Create session | POST | `/sessions` | `{ "name": "agent-name" }` | `{ id, name, status: "created" }` |
| Start session | POST | `/sessions/{id}/start` | — | `{ id, status: "initializing" }` |
| Stop session | POST | `/sessions/{id}/stop` | — | `{ id, status: "disconnected" }` |
| Get session | GET | `/sessions/{id}` | — | `{ id, name, status, phone, pushName }` |
| Get QR code | GET | `/sessions/{id}/qr` | — | `{ qrCode: "data:image/png;base64,..." }` |
| Delete session | DELETE | `/sessions/{id}` | — | — |

### Messaging

| Action | Method | Endpoint | Payload |
|--------|--------|----------|---------|
| Send text | POST | `/sessions/{id}/messages/send-text` | `{ "chatId": "1234567890@c.us", "text": "Hello" }` |
| Send image | POST | `/sessions/{id}/messages/send-image` | `{ "chatId": "...", "url": "https://...", "caption": "..." }` |
| Send video | POST | `/sessions/{id}/messages/send-video` | `{ "chatId": "...", "url": "https://...", "caption": "..." }` |
| Send document | POST | `/sessions/{id}/messages/send-document` | `{ "chatId": "...", "url": "https://...", "filename": "...", "caption": "..." }` |
| Send audio | POST | `/sessions/{id}/messages/send-audio` | `{ "chatId": "...", "url": "https://...", "mimetype": "audio/ogg" }` |
| Send bulk | POST | `/sessions/{id}/messages/send-bulk` | `{ "messages": [...], "options": { "delayBetweenMessages": 3000 } }` |
| React to message | POST | `/sessions/{id}/messages/react` | `{ "messageId": "...", "reaction": "👍" }` |

### Contacts

| Action | Method | Endpoint |
|--------|--------|----------|
| Check if on WhatsApp | GET | `/sessions/{id}/contacts/check/{number}` |
| Get contacts | GET | `/sessions/{id}/contacts` |
| Get profile picture | GET | `/sessions/{id}/contacts/{chatId}/profile-picture` |

### Webhooks

| Action | Method | Endpoint | Payload |
|--------|--------|----------|---------|
| Create webhook | POST | `/sessions/{id}/webhooks` | `{ "url": "...", "events": ["message.received"], "secret": "..." }` |
| List webhooks | GET | `/sessions/{id}/webhooks` | — |
| Test webhook | POST | `/sessions/{id}/webhooks/{webhookId}/test` | — |

---

## PART 8 — Environment Configuration

### CRM Backend `.env`

```env
# CRM
PORT=3000
NODE_ENV=production
MONGODB_URI=mongodb+srv://...
JWT_SECRET=...

# OpenWA Infrastructure (server-side only)
OPENWA_BASE_URL=https://whatsapp.mmpharma.dev/api
OPENWA_API_KEY=owa_k1_your_admin_key_here

# CRM Public URL (for file uploads)
CRM_BASE_URL=https://mmparapharma-erp.vercel.app

# Webhook
OPENWA_WEBHOOK_SECRET=your_hmac_secret
OPENWA_WEBHOOK_URL=https://mmparapharma-erp.vercel.app/api/webhooks/whatsapp
```

### CRM Frontend `.env`

```env
# Frontend only needs CRM API — NEVER OpenWA directly
VITE_API_URL=https://mmparapharma-erp.vercel.app/api
```

---

## PART 9 — Verification Checklist

### Before Deploying

- [ ] `/api/surveys?clientId=XXX` returns 200 with data (not 500)
- [ ] `/api/clients/:id` returns 200 with client data
- [ ] OpenWA health check: `curl https://whatsapp.mmpharma.dev/api/health` → `{"status":"ok"}`
- [ ] Session creation works: `POST /api/sessions` → returns session ID
- [ ] Session start works: `POST /api/sessions/{id}/start` → status becomes `initializing`
- [ ] QR code fetch works: `GET /api/sessions/{id}/qr` → returns base64 image
- [ ] After scanning QR: `GET /api/sessions/{id}` → `status: "ready"`, `phone` populated
- [ ] CRM maps `ready` → `connected` in database
- [ ] SignIn page shows "Connected" with phone number after QR scan
- [ ] Clients page shows "Send WhatsApp" button only when session is connected
- [ ] No polling requests on `/dashboard`, `/settings`, `/surveys` pages
- [ ] Image upload creates template with public URL
- [ ] Image send via OpenWA delivers to recipient
- [ ] Video, document, audio templates work the same way
- [ ] Webhook receives `message.received` events from OpenWA

### Network Tab Verification

| Page | Expected API Calls |
|------|------------------|
| `/whatsapp/signin` | `GET /api/whatsapp/session` every 3s |
| `/whatsapp/chat` | `GET /api/whatsapp/session` every 3s |
| `/clients` | `GET /api/whatsapp/session` **once** on mount |
| `/businesses` | `GET /api/whatsapp/session` **once** on mount |
| `/dashboard` | **No WhatsApp calls** |
| `/settings` | **No WhatsApp calls** |

---

**End of Fix Plan Prompt**
