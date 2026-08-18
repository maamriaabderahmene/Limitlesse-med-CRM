# API Contract: Analytics

**Base Path**: `/api/analytics`

---

## GET `/api/analytics`

Retrieve performance dashboard data.

**Auth**: ADMIN sees all data. Workers see only their own stats.

**Query Parameters**:

| Param | Type | Default | Description |
|-------|------|---------|-------------|
| `dateFrom` | ISO date | 7 days ago | Start of range |
| `dateTo` | ISO date | now | End of range |
| `preset` | enum | — | `today`, `this_week`, `this_month`, `custom` |
| `userId` | ObjectId | — | Filter to specific worker (Admin only) |

**Success Response** (200):
```json
{
  "success": true,
  "data": {
    "kpis": {
      "totalBusinesses": 15234,
      "treated": 8920,
      "untreated": 4512,
      "inProgress": 1802,
      "activeWorkers": 12
    },
    "callsPerWorkerPerDay": [
      {
        "date": "2026-03-12",
        "workers": [
          { "userId": "USR-XXX", "fullName": "Jane Doe", "calls": 24 },
          { "userId": "USR-YYY", "fullName": "John Smith", "calls": 18 }
        ]
      }
    ],
    "outcomeDistribution": {
      "responded": 340,
      "outOfCoverage": 45,
      "notResponding": 89,
      "hungUp": 23,
      "other": 12
    },
    "interestDistribution": {
      "HIGH": 120,
      "MEDIUM": 95,
      "LOW": 67,
      "NONE": 58
    },
    "topWorkers": [
      {
        "userId": "USR-XXX",
        "fullName": "Jane Doe",
        "role": "CC",
        "treatedCount": 89,
        "avgLeadScore": 7.2,
        "callCount": 145
      }
    ]
  }
}
```

**Aggregation Pipeline**: Uses MongoDB aggregation framework for efficient computation across `callLogs`, `businesses`, `sessions`, and `users` collections.
