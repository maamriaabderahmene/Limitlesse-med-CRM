# API Contract: Audit Log

**Base Path**: `/api/audit`

---

## GET `/api/audit`

List immutable audit log entries.

**Auth**: ADMIN only

**Query Parameters**:

| Param | Type | Default | Description |
|-------|------|---------|-------------|
| `actorId` | ObjectId | — | Filter by actor (user who performed action) |
| `action` | enum | — | Filter by action type |
| `targetType` | string | — | Filter by target entity type |
| `dateFrom` | ISO date | — | Entries after |
| `dateTo` | ISO date | — | Entries before |
| `page` | integer | 1 | Pagination |
| `limit` | integer | 50 | Page size |
| `sortOrder` | enum | `desc` | `asc` or `desc` by timestamp |

**Action Types** (enum):
`IMPORT`, `ASSIGN`, `CALL_LOG`, `COMMENT_CREATE`, `NOTE_CREATE`, `NOTE_UPDATE`, `NOTE_DELETE`, `USER_CREATE`, `USER_UPDATE`, `USER_DEACTIVATE`, `EXPORT`, `SESSION_START`, `SESSION_END`, `LOGIN`, `PRESENCE_TOGGLE`

**Success Response** (200):
```json
{
  "success": true,
  "data": [
    {
      "_id": "ObjectId",
      "actorId": { "userId": "USR-XXX", "fullName": "Admin User" },
      "action": "CALL_LOG",
      "targetType": "BUSINESS",
      "targetId": "BIZ-A1B2C3D4",
      "payload": {
        "callId": "CALL-XXXXXXXX",
        "outcome": { "didRespond": true, "interest": "HIGH", "leadScore": 8 }
      },
      "ip": "192.168.1.100",
      "createdAt": "2026-03-12T11:30:00Z"
    }
  ],
  "meta": {
    "page": 1,
    "limit": 50,
    "total": 2340
  }
}
```

**Immutability**: No PUT, PATCH, or DELETE endpoints exist for audit logs.
