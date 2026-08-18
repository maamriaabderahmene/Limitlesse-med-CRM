# Prompt 02 — Sessions Module (16 Endpoints)

> **Scope:** All session lifecycle endpoints — CRUD, QR code, pairing code, chat operations
> **Depends on:** Prompt 01 (Foundation)
> **Outputs:** 16 API routes + service layer + DB layer + UI page

---

## YOUR TASK

Implement all 16 session endpoints from the OpenWA Sessions module. Every endpoint must produce: DB model method, service class method, API route handler, and UI component.

---

## ENDPOINT CHECKLIST

| # | Method | Path | DB | API | UI | UseCase |
|---|--------|------|----|-----|----|---------|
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

Fill every box with ✅ before moving on.

---

## CRM USE CASE

Each operator logs into their own WhatsApp account on the ERP. Admins manage which phone numbers are live. QR pairing must be visual + persisted. Disconnects must auto-reconnect.

---

## IMPLEMENTATION DETAILS

### DB Layer: `src/models/AgentWhatsAppSession.ts`

Already created in Prompt 01. Ensure these fields exist:

```typescript
interface AgentWhatsAppSession {
  _id: ObjectId;
  agentId: ObjectId; // CRM user ID
  openwaSessionId: string; // UUID from OpenWA
  name: string;
  status: 'CREATED' | 'STARTING' | 'QR_READY' | 'PAIRING_CODE_READY' | 'CONNECTING' | 'READY' | 'ERROR' | 'DISCONNECTED';
  phone?: string;
  pushName?: string;
  qrCode?: string;
  connectedAt?: Date;
  lastActive?: Date;
  lastError?: string;
  createdAt: Date;
  updatedAt: Date;
}
```

### Service Layer: `src/lib/services/openwa.sessions.ts`

Already has the base `OpenWAClient`. Add these methods to `SessionService`:

```typescript
export const SessionService = {
  async create(name: string, phoneNumber?: string): Promise<Session> {
    return openwa.post<Session>('/sessions', {
      name,
      config: phoneNumber ? { phoneNumber } : undefined,
    });
  },
  async list(limit = 100, offset = 0): Promise<Session[]> {
    return openwa.get<Session[]>(`/sessions?limit=${limit}&offset=${offset}`);
  },
  async get(id: string): Promise<Session> {
    return openwa.get<Session>(`/sessions/${id}`);
  },
  async delete(id: string): Promise<void> {
    return openwa.delete(`/sessions/${id}`);
  },
  async start(id: string): Promise<{ id: string; status: string; message: string }> {
    return openwa.post(`/sessions/${id}/start`);
  },
  async stop(id: string): Promise<{ id: string; status: string; message: string }> {
    return openwa.post(`/sessions/${id}/stop`);
  },
  async forceKill(id: string): Promise<{ message: string; id: string }> {
    return openwa.post(`/sessions/${id}/force-kill`);
  },
  async getQR(id: string): Promise<{ qrCode: string; status: string }> {
    return openwa.get(`/sessions/${id}/qr`);
  },
  async getPairingCode(id: string, phoneNumber: string): Promise<{ pairingCode: string; status: string }> {
    return openwa.post(`/sessions/${id}/pairing-code`, { phoneNumber });
  },
  async getGroups(id: string, limit = 100, offset = 0): Promise<any[]> {
    return openwa.get(`/sessions/${id}/groups?limit=${limit}&offset=${offset}`);
  },
  async getChats(id: string, limit = 100, offset = 0): Promise<any[]> {
    return openwa.get(`/sessions/${id}/chats?limit=${limit}&offset=${offset}`);
  },
  async markChatRead(id: string, chatId: string): Promise<void> {
    return openwa.post(`/sessions/${id}/chats/read`, { chatId });
  },
  async markChatUnread(id: string, chatId: string): Promise<void> {
    return openwa.post(`/sessions/${id}/chats/unread`, { chatId });
  },
  async deleteChat(id: string, chatId: string): Promise<void> {
    return openwa.post(`/sessions/${id}/chats/delete`, { chatId });
  },
  async sendTyping(id: string, chatId: string, state: 'typing' | 'recording' | 'paused'): Promise<void> {
    return openwa.post(`/sessions/${id}/chats/typing`, { chatId, state });
  },
  async getStatsOverview(): Promise<any> {
    return openwa.get('/api/sessions/stats/overview');
  },
};
```

### Agent Session Bridge: `src/lib/services/agent.session.service.ts`

This bridges the CRM agent model with OpenWA sessions. CRITICAL for per-agent isolation.

```typescript
export const AgentSessionService = {
  async getOrCreateSession(agentId: string, agentName: string) {
    let session = await AgentWhatsAppSession.findOne({ agentId });
    if (!session) {
      const safeName = `agent-${agentName.toLowerCase().replace(/[^a-z0-9-]/g, '-')}-${Date.now().toString(36)}`;
      const openwaSession = await SessionService.create(safeName);
      session = await AgentWhatsAppSession.create({
        agentId,
        openwaSessionId: openwaSession.id,
        name: openwaSession.name,
        status: 'CREATED',
      });
    }
    return session;
  },

  async getLiveStatus(agentId: string) {
    const session = await AgentWhatsAppSession.findOne({ agentId });
    if (!session) return null;
    try {
      const live = await SessionService.get(session.openwaSessionId);
      if (live.status !== session.status || live.phone !== session.phone) {
        await AgentWhatsAppSession.findByIdAndUpdate(session._id, {
          status: live.status,
          phone: live.phone,
          pushName: live.pushName,
          lastActive: live.lastActive,
        });
        session = await AgentWhatsAppSession.findById(session._id);
      }
    } catch (err) {
      console.warn('[AgentSession] Could not fetch live status:', err);
    }
    return session;
  },

  async startSession(agentId: string) {
    const session = await this.getOrCreateSession(agentId, '');
    await SessionService.start(session.openwaSessionId);
    await AgentWhatsAppSession.findByIdAndUpdate(session._id, { status: 'STARTING' });
    return session;
  },

  async pauseSession(agentId: string) {
    const session = await AgentWhatsAppSession.findOne({ agentId });
    if (!session) throw new Error('No session found');
    await SessionService.stop(session.openwaSessionId);
    await AgentWhatsAppSession.findByIdAndUpdate(session._id, { status: 'DISCONNECTED' });
    return session;
  },

  async deleteSession(agentId: string) {
    const session = await AgentWhatsAppSession.findOne({ agentId });
    if (!session) throw new Error('No session found');
    try { await SessionService.delete(session.openwaSessionId); } catch (e) { /* ignore */ }
    await AgentWhatsAppSession.findByIdAndDelete(session._id);
  },

  async validateOwnership(agentId: string, openwaSessionId: string): Promise<boolean> {
    const session = await AgentWhatsAppSession.findOne({ agentId });
    return session?.openwaSessionId === openwaSessionId;
  },
};
```

### API Routes: `src/app/api/whatsapp/session/route.ts` and related

Create these Next.js API route handlers:

| Route File | Method | Action |
|---|---|---|
| `src/app/api/whatsapp/session/route.ts` | GET | Returns current agent's session status |
| `src/app/api/whatsapp/session/start/route.ts` | POST | Starts the agent's session |
| `src/app/api/whatsapp/session/pause/route.ts` | POST | Pauses the agent's session |
| `src/app/api/whatsapp/session/route.ts` | DELETE | Deletes the agent's session |
| `src/app/api/whatsapp/session/qr/route.ts` | GET | Returns QR code for the session |

Each route must:
1. Authenticate the user (NextAuth session)
2. Call `AgentSessionService` (never call OpenWA directly from routes)
3. Return JSON with `{ success, data }` shape
4. Catch errors and return `{ success: false, error: message }` with appropriate status

### UI: `src/app/(dashboard)/whatsapp/signin/page.tsx`

Create the session management page with these states:

```
No Session     -> [Create & Start Session] button
Starting       -> QR code display (auto-refresh every 3s) + "Scan with WhatsApp" instructions
Connected      -> Green badge + phone number + [Pause] button + [Delete Session] button
Stopped        -> Gray badge + [Start Session] button + [Delete Session] button
Disconnected   -> Red badge + [Start Session] button
Error          -> Red badge + error message + [Retry] button
```

Use the `useAgentSession` hook from Prompt 01. The page is in `POLLING_PREFIXES` so it gets active polling.

Components on this page:
- `SessionControlPanel` — status badge + action buttons
- `QRCodeDisplay` — `<img src={qrCode} />` with auto-refresh
- `SessionInstructions` — numbered steps for how to connect

---

## VERIFICATION

1. All 16 SessionService methods call the correct OpenWA endpoints
2. All 5 API routes return proper JSON with success/data shape
3. AgentSessionService enforces ownership (agent can only access their session)
4. `GET /api/whatsapp/session` returns the agent's current session or null
5. `POST /api/whatsapp/session/start` creates session if none exists, then starts it
6. `DELETE /api/whatsapp/session` removes from both OpenWA and local DB
7. The signin page renders correctly in all 6 states
8. QR code auto-refreshes every 3 seconds while in STARTING state
9. `npx tsc --noEmit` passes

---

## STOP CONDITION

All 16 endpoint checkboxes must be ✅. The signin page must display and the session lifecycle (create -> start -> QR -> connected -> pause -> delete) must work end-to-end.
