# API Contract: Businesses

**Base Path**: `/api/businesses`

---

## GET `/api/businesses`

List businesses with filtering, sorting, search, and pagination.

**Auth**: Authenticated (all roles). Workers see only assigned records; ADMIN sees all.

**Query Parameters**:

| Param | Type | Default | Description |
|-------|------|---------|-------------|
| `page` | integer | 1 | Page number (1-based) |
| `limit` | integer | 25 | Page size: 10, 25, or 50 |
| `search` | string | — | Debounced search on businessName, phoneNumber |
| `status` | enum | — | UNTREATED, IN_PROGRESS, TREATED, ARCHIVED |
| `wilayaCode` | string | — | Filter by wilaya (01–58) |
| `district` | string | — | Filter by district |
| `assignedTo` | ObjectId | — | Filter by assigned worker |
| `assignedRole` | enum | — | CC, COMMERCIAL |
| `isAssigned` | boolean | — | Has/hasn't been assigned |
| `minRating` | number | — | Minimum googleRating |
| `maxRating` | number | — | Maximum googleRating |
| `interest` | string | — | Interest level filter |
| `leadScoreMin` | integer | — | Minimum lead score |
| `leadScoreMax` | integer | — | Maximum lead score |
| `category` | string | — | Category contains |
| `dateFrom` | ISO date | — | Created after |
| `dateTo` | ISO date | — | Created before |
| `sortBy` | string | `createdAt` | Sort field |
| `sortOrder` | enum | `desc` | `asc` or `desc` |

**Data Visibility Rules** (applied server-side):
- ADMIN: no filter
- CC: `assignedTo = currentUser` AND NOT (`status=TREATED` AND `treatedAt + 24h < now`)
- COMMERCIAL: `assignedTo = currentUser`
- Workers with `isPresent=false`: return empty result set

**Success Response** (200):
```json
{
  "success": true,
  "data": [
    {
      "bizId": "BIZ-A1B2C3D4",
      "businessName": "Restaurant ABC",
      "phoneNumber": "+213555123456",
      "wilayaCode": "16",
      "district": "Bab El Oued",
      "categories": ["Restaurant", "Café"],
      "googleRating": 4.2,
      "status": "UNTREATED",
      "assignedTo": { "userId": "USR-XXXXXXXX", "fullName": "Jane Doe" },
      "leadScore": null,
      "lastCallAt": null,
      "createdAt": "2026-03-12T10:00:00Z"
    }
  ],
  "meta": {
    "page": 1,
    "limit": 25,
    "total": 1523,
    "totalPages": 61
  }
}
```

---

## GET `/api/businesses/[id]`

Get single business detail.

**Auth**: Authenticated. Workers can only access their assigned businesses.

**Success Response** (200):
```json
{
  "success": true,
  "data": {
    "bizId": "BIZ-A1B2C3D4",
    "businessName": "Restaurant ABC",
    "phoneNumber": "+213555123456",
    "wilayaCode": "16",
    "district": "Bab El Oued",
    "fullAddress": "123 Rue Didouche Mourad, Algiers",
    "categories": ["Restaurant", "Café"],
    "googleRating": 4.2,
    "status": "IN_PROGRESS",
    "treatmentStatus": {
      "didRespond": true,
      "businessExistence": "EXISTS",
      "activityMatch": "SAME_ACTIVITY",
      "interest": "HIGH",
      "leadScore": 8
    },
    "assignedTo": { "userId": "USR-XXXXXXXX", "fullName": "Jane Doe", "role": "CC" },
    "assignedAt": "2026-03-12T09:00:00Z",
    "assignedBy": { "userId": "USR-YYYYYYYY", "fullName": "Admin User" },
    "treatedAt": null,
    "leadScore": 8,
    "lastCallAt": "2026-03-12T11:30:00Z",
    "importBatchId": "IMP-XXXXXXXX",
    "createdAt": "2026-03-12T10:00:00Z"
  }
}
```

---

## PATCH `/api/businesses/[id]`

Update business status (Admin only for status transitions).

**Auth**: ADMIN

**Request Body**:
```json
{
  "status": "TREATED | ARCHIVED | UNTREATED"
}
```

**Success Response** (200):
```json
{
  "success": true,
  "data": { "bizId": "BIZ-A1B2C3D4", "status": "TREATED", "treatedAt": "2026-03-12T14:00:00Z" }
}
```

**Side Effects**: Create audit log (BUSINESS_STATUS_CHANGE). If status → TREATED, set `treatedAt = now`.

**Errors**:
- 400: Invalid status transition
- 403: Non-admin attempting status change
- 404: Business not found
