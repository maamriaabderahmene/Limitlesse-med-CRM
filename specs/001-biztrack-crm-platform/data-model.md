# Data Model: BizTrack CRM

**Phase**: 1 — Design & Contracts  
**Date**: 2026-03-12  
**Plan**: [plan.md](plan.md) | **Research**: [research.md](research.md)

---

## Entity Relationship Overview

```
User ──┬── 1:N ── Session
       ├── 1:N ── CallLog
       ├── 1:N ── Comment
       ├── 1:N ── Note
       ├── 1:N ── Assignment (as assignedBy)
       ├── 1:N ── AuditLog (as actor)
       └── 1:N ── ImportBatch (as uploader)

Business ──┬── 1:N ── CallLog
           ├── 1:N ── Comment
           ├── 1:N ── Note
           └── N:1 ── ImportBatch

Assignment ── N:M ── Business (via businessIds[])
```

---

## E-001: User

**Collection**: `users`

| Field | Type | Required | Default | Constraints |
|-------|------|----------|---------|-------------|
| `_id` | ObjectId | auto | — | MongoDB default |
| `userId` | string | yes | generated | nanoid 8-char, prefix `USR-`, unique |
| `username` | string | yes | — | 3–50 chars, unique |
| `email` | string | yes | — | Valid email, unique, lowercase |
| `password` | string | yes | — | bcrypt hash (12 rounds), never returned in API |
| `fullName` | string | yes | — | 2–100 chars |
| `role` | enum | yes | — | `ADMIN` \| `CC` \| `COMMERCIAL` |
| `isActive` | boolean | yes | `true` | Deactivated users cannot sign in |
| `wilayaScope` | string[] | no | `[]` | Array of wilaya codes (01–58). Empty = all wilayas (ADMIN only) |
| `isPresent` | boolean | yes | `false` | Presence status |
| `currentSessionId` | ObjectId \| null | no | `null` | Reference to active Session |
| `lastActionAt` | Date \| null | no | `null` | Updated on every authenticated API call |
| `createdAt` | Date | auto | `now` | Mongoose timestamps |
| `updatedAt` | Date | auto | `now` | Mongoose timestamps |

**Indexes**:
- `email`: unique
- `userId`: unique
- `role, isActive`: compound (user listing queries)

**Validation Rules**:
- Email must be valid format and unique (case-insensitive via lowercase transform)
- Password minimum 8 characters before hashing
- Role must be one of the three enum values
- wilayaScope entries must be valid codes (01–58)

**State Transitions**:
- `isActive`: true → false (deactivation by Admin). Reactivation: false → true.
- `isPresent`: false → true (CLOCK_IN), true → false (CLOCK_OUT or auto-absent cron)

---

## E-002: Business

**Collection**: `businesses`

| Field | Type | Required | Default | Constraints |
|-------|------|----------|---------|-------------|
| `_id` | ObjectId | auto | — | MongoDB default |
| `bizId` | string | yes | generated | nanoid 8-char with prefix `BIZ-`, unique |
| `businessName` | string | yes | — | 1–200 chars |
| `phoneNumber` | string | yes | — | Unique per wilaya (compound index) |
| `wilayaCode` | string | yes | — | 01–58, immutable after import |
| `district` | string | no | `''` | Extracted from address |
| `fullAddress` | string | no | `''` | Full address from Google Maps |
| `categories` | string[] | no | `[]` | Max 10 items, truncated on import |
| `googleRating` | number | no | `null` | Clamped to 1.0–5.0 |
| `status` | enum | yes | `UNTREATED` | `UNTREATED` \| `IN_PROGRESS` \| `TREATED` \| `ARCHIVED` |
| `treatmentStatus` | object | no | `{}` | See sub-schema below |
| `assignedTo` | ObjectId \| null | no | `null` | Reference to User |
| `assignedRole` | enum \| null | no | `null` | `CC` \| `COMMERCIAL` |
| `assignedAt` | Date \| null | no | `null` | When assigned |
| `assignedBy` | ObjectId \| null | no | `null` | Reference to Admin User |
| `treatedAt` | Date \| null | no | `null` | Timestamp when status moved to TREATED |
| `leadScore` | number \| null | no | `null` | 1–10, from latest call log |
| `lastCallAt` | Date \| null | no | `null` | Timestamp of most recent call log |
| `importBatchId` | ObjectId | yes | — | Reference to ImportBatch |
| `createdAt` | Date | auto | `now` | Mongoose timestamps |
| `updatedAt` | Date | auto | `now` | Mongoose timestamps |

**`treatmentStatus` Sub-Schema**:

| Field | Type | Required | Constraints |
|-------|------|----------|-------------|
| `didRespond` | boolean \| null | no | From latest call |
| `noResponseReason` | enum \| null | no | `OUT_OF_COVERAGE` \| `NOT_RESPONDING` \| `HUNG_UP` \| `OTHER` |
| `businessExistence` | enum \| null | no | `EXISTS` \| `WRONG_NUMBER` \| `WRONG_BUSINESS` |
| `activityMatch` | enum \| null | no | `SAME_ACTIVITY` \| `DIFFERENT_ACTIVITY` |
| `interest` | string \| null | no | Interest level enum |
| `leadScore` | number \| null | no | 1–10 |

**Indexes**:
- `(phoneNumber, wilayaCode)`: compound unique
- `(assignedTo, status)`: compound
- `(wilayaCode)`: single
- `(status)`: single
- `(businessName, phoneNumber)`: text index (search)

**Status Transitions**:
```
UNTREATED → IN_PROGRESS  (automatic: first call logged)
IN_PROGRESS → TREATED    (Admin marks complete)
TREATED → ARCHIVED       (Admin archives)
Any → UNTREATED           (Admin reset only)
```

---

## E-003: CallLog

**Collection**: `callLogs`

| Field | Type | Required | Default | Constraints |
|-------|------|----------|---------|-------------|
| `_id` | ObjectId | auto | — | MongoDB default |
| `callId` | string | yes | generated | nanoid 8-char, prefix `CALL-`, unique |
| `businessId` | ObjectId | yes | — | Reference to Business |
| `calledBy` | ObjectId | yes | — | Reference to User (worker) |
| `sessionId` | ObjectId | yes | — | Reference to active Session |
| `outcome` | object | yes | — | See sub-schema below |
| `createdAt` | Date | auto | `now` | Mongoose timestamps |

**`outcome` Sub-Schema**:

| Field | Type | Required | Constraints |
|-------|------|----------|-------------|
| `didRespond` | boolean | yes | Step 1 answer |
| `noResponseReason` | enum \| null | conditional | Required when `didRespond=false`. Values: `OUT_OF_COVERAGE`, `NOT_RESPONDING`, `HUNG_UP`, `OTHER` |
| `otherReasonNote` | string \| null | conditional | Required when `noResponseReason=OTHER`. Min 10 chars |
| `businessExistence` | enum \| null | conditional | Required when `didRespond=true`. Values: `EXISTS`, `WRONG_NUMBER`, `WRONG_BUSINESS` |
| `wrongNote` | string \| null | conditional | Required when `businessExistence` is `WRONG_NUMBER` or `WRONG_BUSINESS`. Min 10 chars |
| `activityMatch` | enum \| null | conditional | Required when `businessExistence=EXISTS`. Values: `SAME_ACTIVITY`, `DIFFERENT_ACTIVITY` |
| `interest` | string \| null | conditional | Required when `activityMatch=SAME_ACTIVITY` |
| `leadScore` | number \| null | conditional | Required when `businessExistence=EXISTS`. 1–10 integer |
| `note` | string \| null | no | Optional free text, max 2000 chars |

**Indexes**:
- `(businessId, createdAt)`: compound (call history timeline)
- `(calledBy, sessionId)`: compound (session call count)
- `(calledBy, createdAt)`: compound (worker performance queries)

---

## E-004: Comment

**Collection**: `comments`

| Field | Type | Required | Default | Constraints |
|-------|------|----------|---------|-------------|
| `_id` | ObjectId | auto | — | MongoDB default |
| `businessId` | ObjectId | yes | — | Reference to Business |
| `authorId` | ObjectId | yes | — | Reference to User |
| `text` | string | yes | — | 1–2000 chars |
| `createdAt` | Date | auto | `now` | Mongoose timestamps |
| `updatedAt` | Date | auto | `now` | Mongoose timestamps |

**Indexes**:
- `(businessId, createdAt)`: compound (comment thread)

---

## E-005: Note

**Collection**: `notes`

| Field | Type | Required | Default | Constraints |
|-------|------|----------|---------|-------------|
| `_id` | ObjectId | auto | — | MongoDB default |
| `businessId` | ObjectId | yes | — | Reference to Business |
| `authorId` | ObjectId | yes | — | Reference to User |
| `title` | string | yes | — | 1–200 chars |
| `body` | string | no | `''` | Max 5000 chars |
| `color` | string | no | `'default'` | Predefined colour token |
| `createdAt` | Date | auto | `now` | Mongoose timestamps |
| `updatedAt` | Date | auto | `now` | Mongoose timestamps |

**Indexes**:
- `(businessId, createdAt)`: compound (notes board)

---

## E-006: Assignment

**Collection**: `assignments`

| Field | Type | Required | Default | Constraints |
|-------|------|----------|---------|-------------|
| `_id` | ObjectId | auto | — | MongoDB default |
| `businessIds` | ObjectId[] | yes | — | Array of Business references, min 1 |
| `assignedTo` | ObjectId | yes | — | Reference to User (worker) |
| `assignedRole` | enum | yes | — | `CC` \| `COMMERCIAL` |
| `assignedBy` | ObjectId | yes | — | Reference to User (Admin) |
| `createdAt` | Date | auto | `now` | Mongoose timestamps |

**Indexes**:
- `(assignedTo)`: single
- `(createdAt)`: single

**Validation Rules**:
- Target user must be active (`isActive=true`)
- Target user role must match `assignedRole`
- All `businessIds` must reference existing businesses

---

## E-007: AuditLog

**Collection**: `auditLogs`

| Field | Type | Required | Default | Constraints |
|-------|------|----------|---------|-------------|
| `_id` | ObjectId | auto | — | MongoDB default |
| `actorId` | ObjectId | yes | — | Reference to User |
| `action` | enum | yes | — | See tracked actions below |
| `targetType` | string | yes | — | Entity type: `BUSINESS`, `USER`, `SESSION`, `IMPORT_BATCH`, `CALL_LOG`, `COMMENT`, `NOTE`, `ASSIGNMENT` |
| `targetId` | string | yes | — | ID of the target entity |
| `payload` | object | no | `{}` | Action-specific data (JSON) |
| `ip` | string | no | `''` | Request IP address |
| `createdAt` | Date | auto | `now` | Mongoose timestamps |

**Tracked Actions Enum**:
`IMPORT`, `ASSIGN`, `CALL_LOG`, `COMMENT_CREATE`, `NOTE_CREATE`, `NOTE_UPDATE`, `NOTE_DELETE`, `USER_CREATE`, `USER_UPDATE`, `USER_DEACTIVATE`, `EXPORT`, `SESSION_START`, `SESSION_END`, `LOGIN`, `PRESENCE_TOGGLE`

**Indexes**:
- `(createdAt)`: single (time range queries)
- `(actorId, action)`: compound (actor/action filter)
- `(targetType, targetId)`: compound (entity history)

**IMMUTABLE**: No update or delete methods on the Mongoose model. No API endpoints for mutation.

---

## E-008: Session

**Collection**: `sessions`

| Field | Type | Required | Default | Constraints |
|-------|------|----------|---------|-------------|
| `_id` | ObjectId | auto | — | MongoDB default |
| `userId` | ObjectId | yes | — | Reference to User |
| `startedAt` | Date | yes | `now` | Session start time |
| `endedAt` | Date \| null | no | `null` | Set on CLOCK_OUT or auto-absent |
| `autoEnded` | boolean | no | `false` | True if ended by cron job |
| `callsLogged` | number | yes | `0` | Incremented on call log submission |
| `recordsTreated` | ObjectId[] | no | `[]` | Business IDs treated in this session |
| `lastActionAt` | Date | yes | `now` | Updated on every authenticated API call |
| `isPresent` | boolean | yes | `true` | Active indicator |
| `createdAt` | Date | auto | `now` | Mongoose timestamps |
| `updatedAt` | Date | auto | `now` | Mongoose timestamps |

**Indexes**:
- `(userId, isPresent)`: compound (active session lookup)
- `(lastActionAt)`: single (cron job stale check)
- `(userId, startedAt)`: compound (session history)

---

## E-009: ImportBatch

**Collection**: `importBatches`

| Field | Type | Required | Default | Constraints |
|-------|------|----------|---------|-------------|
| `_id` | ObjectId | auto | — | MongoDB default |
| `batchId` | string | yes | generated | nanoid 8-char, prefix `IMP-`, unique |
| `fileName` | string | yes | — | Original upload filename |
| `wilayaCode` | string | yes | — | 01–58 |
| `uploadedBy` | ObjectId | yes | — | Reference to User (Admin) |
| `totalRows` | number | yes | — | Total rows in Excel |
| `imported` | number | yes | — | Successfully imported count |
| `skipped` | number | yes | — | Skipped rows count |
| `duplicates` | number | yes | — | Duplicate rows count |
| `errors` | object[] | no | `[]` | Array of `{ row: number, field: string, message: string }` |
| `createdAt` | Date | auto | `now` | Mongoose timestamps |

**Indexes**:
- `(batchId)`: unique
- `(wilayaCode, createdAt)`: compound (import history per wilaya)
