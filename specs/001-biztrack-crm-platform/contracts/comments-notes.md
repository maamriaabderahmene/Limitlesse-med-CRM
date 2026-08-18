# API Contract: Comments & Notes

**Base Path**: `/api/businesses/[id]/comments`, `/api/businesses/[id]/notes`

---

## Comments

### GET `/api/businesses/[id]/comments`

List comments for a business.

**Auth**: Authenticated (workers can access only their assigned businesses)

**Query Parameters**:

| Param | Type | Default | Description |
|-------|------|---------|-------------|
| `page` | integer | 1 | Pagination |
| `limit` | integer | 25 | Page size |

**Success Response** (200):
```json
{
  "success": true,
  "data": [
    {
      "_id": "ObjectId",
      "authorId": { "userId": "USR-XXX", "fullName": "Jane Doe", "role": "CC" },
      "text": "Called twice, no response. Will try tomorrow.",
      "createdAt": "2026-03-12T11:00:00Z"
    }
  ],
  "meta": { "page": 1, "total": 3 }
}
```

### POST `/api/businesses/[id]/comments`

Add a comment to a business.

**Auth**: Authenticated (must be assigned to business, or ADMIN)

**Request Body**:
```json
{
  "text": "Called twice, no response. Will try tomorrow."
}
```

**Validation**: `text` required, 1–2000 chars

**Side Effects**: Create audit log (COMMENT_CREATE)

**Success Response** (201):
```json
{
  "success": true,
  "data": {
    "_id": "ObjectId",
    "businessId": "ObjectId",
    "authorId": "ObjectId",
    "text": "Called twice, no response. Will try tomorrow.",
    "createdAt": "2026-03-12T11:00:00Z"
  }
}
```

---

## Notes

### GET `/api/businesses/[id]/notes`

List notes for a business.

**Auth**: Authenticated (workers can access only their assigned businesses)

**Success Response** (200):
```json
{
  "success": true,
  "data": [
    {
      "_id": "ObjectId",
      "authorId": { "userId": "USR-XXX", "fullName": "Jane Doe" },
      "title": "Follow-up reminder",
      "body": "Client wants pricing info by Friday",
      "color": "yellow",
      "createdAt": "2026-03-12T10:00:00Z"
    }
  ]
}
```

### POST `/api/businesses/[id]/notes`

Create a note.

**Auth**: Authenticated (must be assigned to business, or ADMIN)

**Request Body**:
```json
{
  "title": "Follow-up reminder",
  "body": "Client wants pricing info by Friday",
  "color": "yellow"
}
```

**Validation**: `title` required (1–200 chars), `body` optional (max 5000 chars), `color` optional (predefined tokens)

**Side Effects**: Create audit log (NOTE_CREATE)

**Success Response** (201): Standard envelope with created note

### PATCH `/api/businesses/[id]/notes/[noteId]`

Update a note.

**Auth**: Author of the note, or ADMIN

**Side Effects**: Create audit log (NOTE_UPDATE)

### DELETE `/api/businesses/[id]/notes/[noteId]`

Delete a note.

**Auth**: Author of the note, or ADMIN

**Side Effects**: Create audit log (NOTE_DELETE)

**Success Response** (200):
```json
{
  "success": true,
  "data": { "deleted": true }
}
```
