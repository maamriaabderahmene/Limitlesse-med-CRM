# 04 — useAgentSession Hook: Page Whitelist Fix

## Problem

The `useAgentSession` hook in `hooks/useAgentSession.ts` defines two page lists:

```typescript
const POLLING_PREFIXES = [
  '/whatsapp/signin',
  '/whatsapp/templates',
];

const CHECK_ONCE_PREFIXES = [
  '/whatsapp/clients',
  '/whatsapp/businesses',
];
```

Pages NOT in either list are considered **"idle pages"** and get their session state **reset to null**:

```typescript
const isIdlePage = !requiresPolling && !requiresCheckOnce;

useEffect(() => {
  if (!isIdlePage) return;
  setState({
    id: null,
    openwaSessionId: null,
    name: '',
    pushName: null,
    status: null,
    phoneNumber: null,
    qrCode: null,
    loading: false,
    error: null,
  });
}, [isIdlePage]);
```

This means `/whatsapp/conversations`, `/whatsapp/campaigns`, `/whatsapp/contacts`, etc. all show "No Session" even when the user has an active session.

## Fix Applied

Added all WhatsApp pages to `CHECK_ONCE_PREFIXES`:

```typescript
const CHECK_ONCE_PREFIXES = [
  '/whatsapp/clients',
  '/whatsapp/businesses',
  '/whatsapp/conversations',
  '/whatsapp/campaigns',
  '/whatsapp/contacts',
  '/whatsapp/groups',
  '/whatsapp/labels',
  '/whatsapp/channels',
  '/whatsapp/status',
  '/whatsapp/catalog',
  '/whatsapp/plugins',
  '/whatsapp/dashboard',
  '/whatsapp/webhooks',
  '/whatsapp/admin',
  '/whatsapp/sessions',
];
```

These pages now call `fetch('/api/whatsapp/session')` once on mount instead of being reset.

## How It Works

1. Component mounts on `/whatsapp/conversations`
2. `requiresCheckOnce = true` (prefix matches)
3. `isIdlePage = false` → no reset
4. `useEffect` fires `syncOnce()` → `fetch('/api/whatsapp/session')`
5. GET `/api/whatsapp/session` route calls `AgentSessionService.getLiveStatus(userId)`
6. If `AgentWhatsAppSession` exists → returns it directly
7. If not → `bridgeWhatsAppSession(userId)` queries `WhatsAppSession` → creates bridge record → returns it
8. State updates with session data → UI shows connected status

## If Still Shows "No Session"

Check the `/api/whatsapp/session` GET route response. The session bridge needs to work first (see `03-session-bridge-fix.md`).

### Debug the GET route

```bash
curl https://mmparapharma-erp.vercel.app/api/whatsapp/session \
  -H "Cookie: <your-session-cookie>"
```

Expected response when connected:
```json
{
  "success": true,
  "data": {
    "id": "...",
    "openwaSessionId": "agent--mrahmdn5",
    "status": "connected",
    "phoneNumber": "213667312853",
    ...
  }
}
```

If it returns `null` or `"No session found"`, the bridge isn't finding the `WhatsAppSession` record. Check the `createdBy` field matches the user's `_id` in MongoDB.
