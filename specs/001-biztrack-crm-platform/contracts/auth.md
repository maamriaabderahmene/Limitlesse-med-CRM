# API Contract: Authentication

**Base Path**: `/api/auth`

---

## POST `/api/auth/[...nextauth]`

NextAuth.js v5 handler — handles signin, signout, session, and CSRF.

**Provider**: Credentials (email + password)

**JWT Claims** (enriched in callback):
```json
{
  "userId": "USR-XXXXXXXX",
  "role": "ADMIN | CC | COMMERCIAL",
  "wilayaScope": ["01", "02"],
  "isActive": true,
  "email": "user@example.com",
  "fullName": "John Doe"
}
```

**Token Lifetime**: 15 minutes

---

## POST `/api/auth/presence`

Toggle worker presence (CLOCK_IN / CLOCK_OUT).

**Auth**: Authenticated (any role)

**Request Body**:
```json
{
  "action": "CLOCK_IN | CLOCK_OUT"
}
```

**Success Response** (200):
```json
{
  "success": true,
  "data": {
    "isPresent": true,
    "sessionId": "ObjectId",
    "startedAt": "2026-03-12T08:00:00Z"
  }
}
```

**CLOCK_IN Side Effects**:
1. Create Session document
2. Set `users.isPresent = true`, `users.currentSessionId`
3. Create audit log (SESSION_START)

**CLOCK_OUT Side Effects**:
1. Set `sessions.endedAt`, `sessions.autoEnded = false`
2. Set `users.isPresent = false`, `users.currentSessionId = null`
3. Create audit log (SESSION_END)

---

## POST `/api/cron/presence`

Auto-absent check (called by external cron every 2 minutes).

**Auth**: Cron secret header (`x-cron-secret`)

**Logic**: Find all sessions where `isPresent=true` AND `lastActionAt < now - 10 min`. For each: end session (`autoEnded=true`), set `users.isPresent=false`, create audit log.

**Success Response** (200):
```json
{
  "success": true,
  "data": {
    "processedCount": 3,
    "autoEndedUserIds": ["USR-001", "USR-002", "USR-003"]
  }
}
```
