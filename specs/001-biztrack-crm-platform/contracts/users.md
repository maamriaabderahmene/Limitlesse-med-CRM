# API Contract: Users

**Base Path**: `/api/users`

---

## GET `/api/users`

List all users (Admin only).

**Auth**: ADMIN

**Query Parameters**:

| Param | Type | Default | Description |
|-------|------|---------|-------------|
| `role` | enum | — | Filter by role: CC, COMMERCIAL |
| `isActive` | boolean | — | Filter active/deactivated |
| `wilayaCode` | string | — | Filter by wilaya scope |
| `search` | string | — | Search by fullName, email |

**Success Response** (200):
```json
{
  "success": true,
  "data": [
    {
      "userId": "USR-XXXXXXXX",
      "username": "jdoe",
      "email": "jdoe@biztrack.com",
      "fullName": "Jane Doe",
      "role": "CC",
      "isActive": true,
      "wilayaScope": ["16", "09"],
      "isPresent": true,
      "lastActionAt": "2026-03-12T11:45:00Z",
      "createdAt": "2026-03-01T08:00:00Z"
    }
  ],
  "meta": { "total": 15 }
}
```

---

## POST `/api/users`

Create a new user (Admin only).

**Auth**: ADMIN

**Request Body**:
```json
{
  "username": "jdoe",
  "email": "jdoe@biztrack.com",
  "password": "SecurePass123!",
  "fullName": "Jane Doe",
  "role": "CC",
  "wilayaScope": ["16", "09"]
}
```

**Validation** (Zod):
- `username`: 3–50 chars, alphanumeric + underscore
- `email`: valid email format, unique
- `password`: min 8 chars
- `fullName`: 2–100 chars
- `role`: `CC` or `COMMERCIAL` (Admins cannot create other Admins via API)
- `wilayaScope`: array of valid codes (01–58)

**Success Response** (201):
```json
{
  "success": true,
  "data": {
    "userId": "USR-XXXXXXXX",
    "username": "jdoe",
    "email": "jdoe@biztrack.com",
    "fullName": "Jane Doe",
    "role": "CC",
    "wilayaScope": ["16", "09"],
    "isActive": true
  }
}
```

**Side Effects**: Hash password (bcrypt 12 rounds), create audit log (USER_CREATE).

**Errors**:
- 400: Validation error
- 409: Email or username already exists

---

## GET `/api/users/[id]`

Get user detail with performance stats (Admin only).

**Auth**: ADMIN

**Query Parameters**:

| Param | Type | Description |
|-------|------|-------------|
| `dateFrom` | ISO date | Performance stats start date |
| `dateTo` | ISO date | Performance stats end date |

**Success Response** (200):
```json
{
  "success": true,
  "data": {
    "userId": "USR-XXXXXXXX",
    "fullName": "Jane Doe",
    "role": "CC",
    "isActive": true,
    "isPresent": true,
    "wilayaScope": ["16", "09"],
    "stats": {
      "totalCalls": 145,
      "totalTreated": 89,
      "avgLeadScore": 6.4,
      "totalSessionHours": 42.5,
      "todayCalls": 12,
      "todayTreated": 7
    }
  }
}
```

---

## PATCH `/api/users/[id]`

Edit or deactivate user (Admin only).

**Auth**: ADMIN

**Request Body** (partial):
```json
{
  "fullName": "Jane Smith",
  "wilayaScope": ["16", "09", "35"],
  "isActive": false,
  "password": "NewSecurePass!"
}
```

**Side Effects**:
- If `isActive` changes to `false`: end active session, force sign-out on next request, create audit log (USER_DEACTIVATE)
- If password changes: hash with bcrypt 12 rounds
- Create audit log (USER_UPDATE)

**Errors**:
- 400: Validation error
- 404: User not found
