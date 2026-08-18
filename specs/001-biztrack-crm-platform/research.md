# Research: BizTrack CRM

**Phase**: 0 — Outline & Research  
**Date**: 2026-03-12  
**Plan**: [plan.md](plan.md)

---

## R-001: Next.js 14 App Router + TanStack Router Coexistence

**Decision**: Use Next.js App Router for file-based page routing and server components. Use TanStack Router v1 exclusively for type-safe URL search param management (grid filters, pagination) via `validateSearch` with Zod schemas. TanStack Router does NOT replace Next.js file-based routing.

**Rationale**: Next.js App Router provides server components, layouts, and route handlers natively. TanStack Router's `validateSearch` gives type-safe, Zod-validated search params which the constitution requires for grid filter URL persistence. Using both avoids fighting the App Router while gaining type-safe params.

**Alternatives Considered**:
- Using `useSearchParams()` from `next/navigation` directly — rejected because it lacks type safety and Zod integration out of the box; would require manual parsing and validation on every page.
- Full TanStack Router replacing App Router — rejected because it would require disabling Next.js file-based routing and losing server component support.

---

## R-002: NextAuth.js v5 JWT Strategy with 15-Minute Tokens

**Decision**: Use NextAuth.js v5 with the Credentials provider and JWT strategy. Token lifetime of 15 minutes. JWT callback enriches the token with `userId`, `role`, `wilayaScope`, and `isActive`. Session callback exposes these to the client. `middleware.ts` validates JWT on every protected route and checks role against route ACL.

**Rationale**: The constitution mandates JWT strategy with 15-minute token lifetime. Credentials provider is the only option since the spec requires email/password authentication with bcrypt-hashed passwords. The JWT callback is the standard NextAuth.js v5 pattern for enriching tokens with custom claims.

**Alternatives Considered**:
- Database sessions — rejected by constitution (JWT strategy mandated).
- Longer token lifetime — rejected by constitution (15 minutes specified).

**Implementation Pattern**:
```
middleware.ts → validates JWT → checks route ACL map → allows or redirects
lib/auth.ts   → NextAuth config, getServerSession helper
```

**Route ACL Map**:
```
ADMIN-only: /workers, /commercials, /audit, /settings, /api/import, /api/export, /api/users (POST/PATCH)
ALL authenticated: /businesses, /treated, /untreated, /performance, /api/businesses (GET), /api/call-logs
Public: /signin
```

---

## R-003: MongoDB Schema Design and Indexing Strategy

**Decision**: Single database `biztrack_db` with 9 collections. Mongoose 8 ODM with singleton connection pattern in `lib/db.ts`. Compound and single-field indexes designed for query patterns.

**Rationale**: The spec defines exactly 9 collections with clear relationships. MongoDB is the mandated storage. The singleton pattern prevents connection leaks in Next.js serverless/hot-reload environments.

**Index Strategy**:

| Collection | Index | Type | Purpose |
|-----------|-------|------|---------|
| businesses | `(phoneNumber, wilayaCode)` | compound unique | Duplicate detection on import |
| businesses | `(assignedTo, status)` | compound | Worker dashboard queries |
| businesses | `(wilayaCode)` | single | Filter by wilaya |
| businesses | `(status)` | single | Status filter |
| businesses | `(businessName, phoneNumber)` | text | Search |
| callLogs | `(businessId, createdAt)` | compound | Call history timeline |
| callLogs | `(calledBy, sessionId)` | compound | Session call count |
| sessions | `(userId, isPresent)` | compound | Active session lookup |
| sessions | `(lastActionAt)` | single | Cron job inactivity check |
| assignments | `(assignedTo)` | single | Worker assignment lookup |
| auditLogs | `(createdAt)` | single | Time-range queries |
| auditLogs | `(actorId, action)` | compound | Actor/action filter |
| users | `(email)` | unique | Login lookup |
| importBatches | `(wilayaCode, createdAt)` | compound | Import history |

---

## R-004: Call Popup State Machine with Zod Conditional Validation

**Decision**: Implement the call popup as a 5-step wizard modal using React Hook Form v7 with a single Zod schema using `superRefine` for conditional validation. Steps are controlled by a state machine (simple `currentStep` state). The submit button is disabled until the complete conditional path passes validation. The modal renders via React Portal at z-index 60 and cannot be dismissed.

**Rationale**: The constitution mandates the popup cannot be dismissed, uses Zod validation per step, and the submit button remains disabled until valid. `superRefine` in Zod allows conditional field requirements based on the `didRespond` and `businessExistence` values. React Hook Form integrates natively with Zod via `@hookform/resolvers/zod`.

**State Machine**:
```
Step 1: didRespond? ──┐
                      ├─ No  → Step 2a: noResponseReason → (if OTHER: otherReasonNote) → Step 5: note → Submit
                      └─ Yes → Step 2b: businessExistence ──┐
                                                             ├─ WRONG_NUMBER/WRONG_BUSINESS → wrongNote → Step 5: note → Submit
                                                             └─ EXISTS → Step 3: activityMatch ──┐
                                                                                                  ├─ DIFFERENT_ACTIVITY → Step 4: leadScore → Step 5: note → Submit
                                                                                                  └─ SAME_ACTIVITY → Step 3b: interest → Step 4: leadScore → Step 5: note → Submit
```

**Submission Cascade** (atomic server-side):
1. Insert `callLogs` document
2. Update `businesses.treatmentStatus` fields
3. Update `businesses.status` (UNTREATED → IN_PROGRESS on first call)
4. Increment `sessions.callsLogged`
5. Push to `sessions.recordsTreated`
6. Update `users.lastActionAt`
7. Insert `auditLogs` entry

**Alternatives Considered**:
- Separate Zod schema per step — rejected because it fragments validation and makes the full-path check on submit more complex.
- XState for state machine — rejected because the flow is a simple linear/branching tree, not truly parallel or cyclical; a `currentStep` integer with path derivation is simpler.

---

## R-005: AG Grid Integration with Responsive Card View

**Decision**: Use AG Grid Community Edition for the desktop data grid (≥768px). Below 768px, render a custom card list component. AG Grid's column definitions, row model (client-side with server-side data fetching), and row selection API are used. Pagination handled server-side via API query params.

**Rationale**: AG Grid provides enterprise-grade sorting, filtering, column reordering, and row selection. The constitution mandates switching to card view below 768px. AG Grid Community lacks a built-in card/responsive mode, so a separate `BusinessCardList` component renders on mobile, sharing the same data and selection state via Zustand.

**Data Flow**:
```
URL search params (TanStack Router) → useBusinesses hook (TanStack Query) → AG Grid / CardList
User filter change → update URL params → TanStack Query refetches → grid updates
Row selection → Zustand store (useGridStore.selectedBusinessIds)
```

---

## R-006: Presence System and Cron Job

**Decision**: Presence toggle via `POST /api/auth/presence` with action `CLOCK_IN` or `CLOCK_OUT`. A cron endpoint `POST /api/cron/presence` checks for stale sessions. The cron runs every 2 minutes (triggered externally via Vercel Cron, or a setInterval on a self-hosted deployment). Workers must be present to see data; the data grid query includes an `isPresent` check.

**Rationale**: The constitution mandates a 2-minute cron interval and 10-minute inactivity threshold. Every authenticated API call updates `users.lastActionAt` via middleware. The cron queries for sessions where `now - lastActionAt > 10 min`, sets `isPresent=false`, and ends the session.

**Client-Side Timer**: The `SessionTimer` organism reads from the `usePresenceStore` (Zustand) which tracks `sessionStartedAt`. A `useEffect` with `setInterval(1000)` updates the displayed HH:MM. The green pulsing dot is a CSS animation on an atom component.

**Alternatives Considered**:
- WebSocket heartbeat — rejected as overly complex for the current scale (50 concurrent users). Server-side `lastActionAt` tracking on API calls is sufficient.
- Client-side inactivity detection — rejected by constitution (must be based on server-side API calls, not mouse movement).

---

## R-007: Excel Import Pipeline

**Decision**: File upload via FormData to `POST /api/import`. Server-side processing with SheetJS (`xlsx` package) for parsing. Fixed column mapping (title→businessName, phone→phoneNumber, totalScore→googleRating, address→fullAddress, category→categories). Zod validates each row. Deduplication by compound key `(phoneNumber, wilayaCode)` via database unique index + pre-check. BIZ-XXXXXXXX IDs generated via `lib/utils/idGen.ts`. ImportBatch document created with statistics.

**Rationale**: The spec requires fixed column mapping (not dynamic), 10MB limit, MIME whitelist, and per-row validation with a report. SheetJS is the mandated library for reading. Processing is synchronous per the import flow (Admin waits for the report modal).

**Processing Pipeline**:
```
Upload → MIME check → Size check → Parse with SheetJS → Map columns →
Validate each row (Zod) → Deduplicate (query existing phones for wilaya) →
Generate BIZ IDs → Bulk insert valid rows → Create ImportBatch → Return report
```

**Performance**: For 1,000 rows (SC-001 target: <30s), the bottleneck is MongoDB bulk operations. `insertMany` with `ordered: false` allows parallel inserts and skips duplicates via the unique index.

---

## R-008: Export System

**Decision**: Export via `POST /api/export` with body containing `fields[]` and current filter params. Server generates Excel using ExcelJS (mandated for export). The response streams the `.xlsx` file as a download.

**Rationale**: ExcelJS supports streaming writes and styled Excel output (headers, column widths). SheetJS is used for import (reading), ExcelJS for export (writing) — matching the tech stack specification.

---

## R-009: State Management Architecture

**Decision**: Two-layer state per constitution.

**TanStack Query (server state)**:
- Query keys defined in `lib/queryKeys.ts` using the `QK` namespace
- Pattern: `QK.businesses.list(filters)`, `QK.businesses.detail(id)`, `QK.callLogs.list(bizId)`, etc.
- Mutations trigger invalidation of related keys
- Stale time: 30s for lists, 60s for details
- Prefetching on hover for business detail

**Zustand (client/UI state)**:
- `useGridStore`: `selectedBusinessIds: Set<string>`, `gridView: 'grid' | 'card'`
- `useModalStore`: `callPopupOpen`, `assignModalOpen`, `importWizardOpen`, `exportDialogOpen`, `activeBusinessId`
- `useSidebarStore`: `collapsed: boolean`
- `usePresenceStore`: `isPresent`, `sessionStartedAt`, `currentSessionId`

**Alternatives Considered**:
- Redux — rejected by constitution (Zustand mandated for client state).
- React Context for UI state — Zustand provides better DevTools, smaller bundles, and simpler API.

---

## R-010: Design System Token Architecture

**Decision**: Design tokens defined in `tailwind.config.ts` extending the default theme. shadcn/ui components used as base primitives. Custom colour palette with semantic names (e.g., `status-untreated`, `status-treated`, `status-in-progress`, `status-archived`). 4px base grid via spacing scale. z-index scale: `base(0)`, `dropdown(10)`, `sticky(20)`, `fixed(30)`, `modal-backdrop(40)`, `modal(50)`, `call-popup(60)`, `toast(70)`.

**Rationale**: Constitution mandates 4px grid, design tokens (no hardcoded values), shadcn/ui base, and z-index scale up to 70. Tailwind's config is the natural place to define tokens, and shadcn/ui components consume them via CSS variables.

---

## R-011: Audit Trail Implementation

**Decision**: A single `createAuditLog()` function in `lib/audit.ts` called after every mutation. It receives `actorId`, `action` (enum), `targetType`, `targetId`, and `payload` (action-specific data). The function inserts directly into the `auditLogs` collection. No update or delete operations are exposed on the AuditLog model.

**Rationale**: Constitution mandates immutable audit logs and that every mutating operation calls `createAuditLog()` before returning. Centralising the function ensures consistency and prevents forgotten audit entries.

**Tracked Actions**: IMPORT, ASSIGN, CALL_LOG, COMMENT, NOTE_CREATE, NOTE_UPDATE, NOTE_DELETE, USER_CREATE, USER_UPDATE, USER_DEACTIVATE, EXPORT, SESSION_START, SESSION_END, LOGIN, PRESENCE_TOGGLE.

---

## R-012: API Response Envelope and Error Handling

**Decision**: Two helper functions in `lib/utils/apiResponse.ts`:
- `successResponse(data, meta?)` → `{ success: true, data, meta }`
- `errorResponse(code, message, fields?, status?)` → `{ success: false, error: { code, message, fields } }`

Standard HTTP error codes mapped to string codes per FR-068. All route handlers use try/catch with the error helper. Internal errors log to server console but return generic "Internal server error" to client.

**Rationale**: Constitution mandates the unified envelope format and prohibits leaking internal error details.

---

## R-013: Algeria Wilayas Reference Data

**Decision**: Static array of 58 wilayas with codes (01–58) and names in `lib/utils/wilayas.ts`. This is seeded data, not database-stored. Used for validation on import, filter dropdowns, and user scope assignment.

**Rationale**: The spec assumes wilayas are a fixed, known dataset. Storing in code avoids a database lookup for every validation and dropdown render. The list mirrors Algeria's official 58 wilaya codes.

---

## R-014: Mobile-First Responsive Strategy

**Decision**: All components designed mobile-first with Tailwind breakpoints. Key responsive behaviours:
- Data grid → card list below 768px
- Sidebar → hamburger menu below 768px
- Bottom navigation bar appears below 768px
- Call popup → bottom sheet drawer below 768px
- Split layouts (business detail) → stacked layout below 768px

**Rationale**: Constitution mandates mobile-first and the spec defines specific mobile behaviours for grid, popup, and navigation.

---

## R-015: Security Considerations

**Decision**:
- bcryptjs with 12 rounds for password hashing (constitution mandate)
- Zod validation on ALL inputs before database operations
- MIME whitelist for uploads: `application/vnd.openxmlformats-officedocument.spreadsheetml.sheet` (.xlsx), `application/vnd.ms-excel` (.xls)
- 10MB file size limit enforced server-side
- JWT secrets in environment variables
- MongoDB connection string in environment variables
- No stack traces in API responses
- Role guard on every API handler via `roleGuard()` utility
- CSRF protection via NextAuth.js built-in mechanisms

**Rationale**: Direct mapping of constitution Section VI and spec FR-067/068/069.
