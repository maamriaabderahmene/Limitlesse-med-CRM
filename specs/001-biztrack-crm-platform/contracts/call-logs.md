# API Contract: Call Logs

**Base Path**: `/api/call-logs`

---

## POST `/api/call-logs`

Submit a call log from the call popup.

**Auth**: CC, COMMERCIAL (workers only)

**Request Body**:
```json
{
  "businessId": "ObjectId",
  "outcome": {
    "didRespond": true,
    "noResponseReason": null,
    "otherReasonNote": null,
    "businessExistence": "EXISTS",
    "wrongNote": null,
    "activityMatch": "SAME_ACTIVITY",
    "interest": "HIGH",
    "leadScore": 8,
    "note": "Very interested in our service. Follow up next week."
  }
}
```

**Validation** (Zod with superRefine):
- `didRespond`: required boolean
- If `didRespond=false`: `noResponseReason` required (enum). If `OTHER`: `otherReasonNote` required (min 10 chars)
- If `didRespond=true`: `businessExistence` required (enum). If `WRONG_*`: `wrongNote` required (min 10 chars)
- If `businessExistence=EXISTS`: `activityMatch` required, `leadScore` required (1–10)
- If `activityMatch=SAME_ACTIVITY`: `interest` required
- `note`: optional, max 2000 chars

**Atomic Server-Side Cascade**:
1. Insert `callLogs` document with generated `callId`
2. Update `businesses.treatmentStatus` with outcome fields
3. Update `businesses.status`: UNTREATED → IN_PROGRESS (first call only)
4. Update `businesses.leadScore` and `businesses.lastCallAt`
5. Increment `sessions.callsLogged`
6. Push `businessId` to `sessions.recordsTreated` (if not already present)
7. Update `users.lastActionAt`
8. Insert `auditLogs` entry (CALL_LOG)

**Edge Case**: If worker is not present (`isPresent=false`) when submitting (auto-absent during popup), auto-start a new session before recording the call.

**Success Response** (201):
```json
{
  "success": true,
  "data": {
    "callId": "CALL-XXXXXXXX",
    "businessId": "ObjectId",
    "outcome": { ... },
    "createdAt": "2026-03-12T11:30:00Z"
  }
}
```

**Errors**:
- 400: Validation error (Zod)
- 403: Worker not assigned to this business
- 404: Business not found

---

## GET `/api/call-logs`

List call logs for a business.

**Auth**: Authenticated (workers see only their own businesses' calls)

**Query Parameters**:

| Param | Type | Description |
|-------|------|-------------|
| `businessId` | ObjectId | Required — filter by business |
| `page` | integer | Pagination (default 1) |
| `limit` | integer | Page size (default 25) |

**Success Response** (200):
```json
{
  "success": true,
  "data": [
    {
      "callId": "CALL-XXXXXXXX",
      "calledBy": { "userId": "USR-XXXXXXXX", "fullName": "Jane Doe" },
      "outcome": { "didRespond": true, "interest": "HIGH", "leadScore": 8 },
      "createdAt": "2026-03-12T11:30:00Z"
    }
  ],
  "meta": { "page": 1, "limit": 25, "total": 5 }
}
```
