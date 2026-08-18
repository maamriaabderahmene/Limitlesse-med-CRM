# API Contract: Assignments

**Base Path**: `/api/assignments`

---

## POST `/api/assignments`

Bulk-assign businesses to a worker (Admin only).

**Auth**: ADMIN

**Request Body**:
```json
{
  "businessIds": ["ObjectId1", "ObjectId2", "ObjectId3"],
  "assignedTo": "ObjectId",
  "assignedRole": "CC | COMMERCIAL"
}
```

**Validation** (Zod):
- `businessIds`: non-empty array of valid ObjectIds
- `assignedTo`: valid ObjectId, must reference an active user
- `assignedRole`: must match the target user's actual role

**Server-Side Operations**:
1. Verify target user is active (`isActive=true`) — 422 if inactive
2. Verify target user role matches `assignedRole`
3. Update each business: `assignedTo`, `assignedRole`, `assignedAt=now`, `assignedBy=currentAdmin`
4. Create Assignment document with all `businessIds`
5. Create audit log (ASSIGN)

**Success Response** (200):
```json
{
  "success": true,
  "data": {
    "assignmentId": "ObjectId",
    "businessCount": 3,
    "assignedTo": { "userId": "USR-XXXXXXXX", "fullName": "Jane Doe" },
    "assignedRole": "CC"
  }
}
```

**Errors**:
- 400: Validation error
- 404: Target user or business not found
- 422: Target user is deactivated

---

## GET `/api/assignments`

List assignment history (Admin only).

**Auth**: ADMIN

**Query Parameters**:

| Param | Type | Description |
|-------|------|-------------|
| `assignedTo` | ObjectId | Filter by worker |
| `assignedBy` | ObjectId | Filter by Admin |
| `dateFrom` | ISO date | Assignments after |
| `dateTo` | ISO date | Assignments before |
| `page` | integer | Pagination |
| `limit` | integer | Page size |

**Success Response** (200):
```json
{
  "success": true,
  "data": [
    {
      "businessIds": ["ObjectId1", "ObjectId2"],
      "assignedTo": { "userId": "USR-XXX", "fullName": "Jane Doe" },
      "assignedBy": { "userId": "USR-YYY", "fullName": "Admin" },
      "assignedRole": "CC",
      "createdAt": "2026-03-12T09:00:00Z"
    }
  ],
  "meta": { "page": 1, "total": 42 }
}
```
