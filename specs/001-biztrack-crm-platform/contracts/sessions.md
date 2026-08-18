# API Contract: Sessions

**Base Path**: `/api/sessions`

---

## GET `/api/sessions`

List session history.

**Auth**: ADMIN sees all sessions. Workers see only their own.

**Query Parameters**:

| Param | Type | Description |
|-------|------|-------------|
| `userId` | ObjectId | Filter by worker (Admin only) |
| `dateFrom` | ISO date | Sessions after |
| `dateTo` | ISO date | Sessions before |
| `autoEnded` | boolean | Filter by auto-ended status |
| `page` | integer | Pagination (default 1) |
| `limit` | integer | Page size (default 25) |

**Success Response** (200):
```json
{
  "success": true,
  "data": [
    {
      "userId": { "userId": "USR-XXXXXXXX", "fullName": "Jane Doe" },
      "startedAt": "2026-03-12T08:00:00Z",
      "endedAt": "2026-03-12T12:30:00Z",
      "autoEnded": false,
      "callsLogged": 24,
      "recordsTreated": 18,
      "durationMinutes": 270
    }
  ],
  "meta": { "page": 1, "total": 15 }
}
```
