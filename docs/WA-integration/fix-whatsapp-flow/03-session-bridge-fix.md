# 03 — Session Bridge Fix: Dual Model Reconciliation

## Problem

BizTrack CRM has **two Mongoose session models**:

| Model | Used By | Created Via |
|-------|---------|-------------|
| `AgentWhatsAppSession` | Conversations page, `useAgentSession` hook, `AgentSessionService` | Old sign-in flow |
| `WhatsAppSession` | Sessions management UI, new `/api/sessions` routes | New sessions API |

When a session is started via the new sessions API (`/whatsapp/sessions/[id]` → start), only `WhatsAppSession` gets updated. The `AgentSessionService.getLiveStatus()` only queries `AgentWhatsAppSession`, so it returns `null` → conversations page shows "No Session" → send route returns 500.

## Fix Applied

### 1. Bridge Function (`agent.session.service.ts`)

Added `bridgeWhatsAppSession()` that maps `WhatsAppSession` fields to `AgentWhatsAppSession`:

| `WhatsAppSession` field | `AgentWhatsAppSession` field |
|------------------------|------------------------------|
| `openwaId` | `openwaSessionId` |
| `phone` | `phoneNumber` |
| `lastActive` | `lastActiveAt` |
| `status` (uppercase: READY) | `status` (lowercase: `connected`) |

### 2. Status Mapping

```typescript
function statusToAgentStatus(status: string): WhatsAppSessionStatus {
  const map: Record<string, WhatsAppSessionStatus> = {
    READY:                WhatsAppSessionStatus.CONNECTED,    // "connected"
    CREATED:              WhatsAppSessionStatus.STOPPED,      // "stopped"
    STARTING:             WhatsAppSessionStatus.STARTING,     // "starting"
    QR_READY:             WhatsAppSessionStatus.STARTING,
    PAIRING_CODE_READY:   WhatsAppSessionStatus.STARTING,
    CONNECTING:           WhatsAppSessionStatus.STARTING,
    ERROR:                WhatsAppSessionStatus.ERROR,
    DISCONNECTED:         WhatsAppSessionStatus.DISCONNECTED,
  };
  return map[status] || WhatsAppSessionStatus.STOPPED;
}
```

### 3. Fallback in `getLiveStatus()`

```typescript
async getLiveStatus(agentId: string): Promise<AgentSession | null> {
  await connectDB();
  let session = await AgentWhatsAppSession.findOne({ agentId }).lean();
  if (!session) {
    return bridgeWhatsAppSession(agentId);  // ← fallback to WhatsAppSession
  }
  // ... existing logic
}
```

### 4. Fallback in `validateOwnership()`

```typescript
async validateOwnership(agentId, openwaSessionId): Promise<boolean> {
  let session = await AgentWhatsAppSession.findOne({ openwaSessionId }).lean();
  if (!session) {
    const waSession = await WhatsAppSession.findOne({ createdBy: agentId, openwaId: openwaSessionId }).lean();
    return !!waSession;
  }
  return session?.agentId.toString() === agentId;
}
```

## Testing the Fix

```bash
# 1. Check if bridge works
curl https://mmparapharma-erp.vercel.app/api/whatsapp/session \
  -H "Cookie: <session-cookie>"

# Expected: session data with status "connected", not null
```

## If Bridge Doesn't Work

The `WhatsAppSession` model stores `createdBy` as a MongoDB `ObjectId`. The `agentId` passed to `bridgeWhatsAppSession` is a string. Mongoose auto-casts strings to ObjectIds in queries, so `findOne({ createdBy: agentId })` should work. If it doesn't:

```typescript
// Explicit cast in bridge function
const waSession = await WhatsAppSession.findOne({
  createdBy: new mongoose.Types.ObjectId(agentId)
}).lean();
```

## Preventing Future Drift

Sessions should always be created via one path that writes to both models:

- **Create**: Write to `WhatsAppSession` → bridge auto-creates `AgentWhatsAppSession` on first `getLiveStatus()` call
- **Start/Stop**: Both write to their respective model AND call the bridge helper
- **Delete**: Cascade delete removes from both models
