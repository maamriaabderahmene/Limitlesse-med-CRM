<!--
  Sync Impact Report
  ──────────────────
  Version change: 0.0.0 → 1.0.0
  Modified principles: N/A (initial constitution)
  Added sections:
    - I. Platform Purpose & Domain Scope
    - II. Role-Based Access Control (NON-NEGOTIABLE)
    - III. Architecture & Technology Stack
    - IV. Data Integrity & Audit Trail (NON-NEGOTIABLE)
    - V. Worker Experience & Call Compliance (NON-NEGOTIABLE)
    - VI. Security & Authentication
    - VII. Design System & Accessibility
    - VIII. Code Quality & Testing Discipline
    - Technology Stack (locked dependencies)
    - Development Workflow & Quality Gates
    - Governance
  Removed sections: N/A (initial constitution)
  Templates requiring updates:
    - .specify/templates/plan-template.md          ✅ compatible
    - .specify/templates/spec-template.md           ✅ compatible
    - .specify/templates/tasks-template.md          ✅ compatible
    - .specify/templates/checklist-template.md      ✅ compatible
  Follow-up TODOs: None
-->

# BizTrack CRM Constitution

## Core Principles

### I. Platform Purpose & Domain Scope

BizTrack CRM is an enterprise-grade, multi-tenant business lead
management platform for the Algerian market. It centralises
scraped Google Maps business data — phone numbers, ratings,
addresses, categories — across Algeria's 58 wilayas (provinces)
and provides structured workflows for Call Centre Operators (CC)
and Commercial Agents (COM) to treat leads from first contact
to conversion, with full audit trail and performance tracking.

- Every business record MUST be linked to exactly one wilaya
  at import time. The wilaya field is mandatory and blocks
  import if absent.
- The platform serves three distinct roles (ADMIN, CC, COM)
  with strictly partitioned data visibility and capabilities.
- All data originates from Excel imports of scraped Google Maps
  records. Manual record creation is not supported.
- The system MUST support the full lead lifecycle: UNTREATED →
  IN_PROGRESS → TREATED → ARCHIVED with no skipped states.

### II. Role-Based Access Control (NON-NEGOTIABLE)

Three roles govern every interaction. Permissions MUST be
enforced at both middleware and API handler levels — never
solely on the client.

- **ADMIN**: Full access to all records (forever), assignment
  capabilities, import/export, user management (CRUD),
  full analytics and audit log access.
- **CC (Call Centre Operator)**: Sees only assigned records.
  Treated records disappear from CC dashboard after 24 hours.
  Access limited to own analytics. Cannot assign, import,
  export, or manage users.
- **COM (Commercial Agent)**: Sees only assigned records.
  Treated records persist on COM dashboard forever. Access
  limited to own analytics. Cannot assign, import, export,
  or manage users.
- Role checks MUST execute server-side on every API route
  handler. Client-side role gating is cosmetic only and MUST
  NOT be relied upon for security.
- Sidebar navigation items MUST be conditionally rendered
  based on the authenticated user's role.

### III. Architecture & Technology Stack

The application follows a strict architectural pattern. All
deviations require explicit justification in the Complexity
Tracking table of the relevant plan document.

- **Framework**: Next.js 14 App Router with file-based routes
  under `app/`. All pages are React Server Components by
  default; `'use client'` only where interactivity is needed.
- **Component Design**: Atomic Design pattern — atoms →
  molecules → organisms → templates. Every component MUST fit
  exactly one level. No component may skip a level (e.g., an
  atom MUST NOT import an organism).
- **State Management — Two-Layer Rule**:
  - TanStack Query v5 for ALL server state (fetching, caching,
    mutations, invalidation). No manual `fetch()` + `useState`
    for server data.
  - Zustand v4 for transient UI state only (modals, selected
    rows, sidebar collapsed, active filters). Zustand stores
    MUST NOT duplicate server state.
- **Routing**: TanStack Router v1 with type-safe search params
  validated via Zod. Grid filters MUST be stored in URL search
  params to ensure shareability and refresh survival.
- **Database**: MongoDB 7 single database (`biztrack_db`) with
  Mongoose 8 ODM. Nine collections: `users`, `businesses`,
  `callLogs`, `comments`, `notes`, `assignments`, `auditLogs`,
  `sessions`, `importBatches`. The Mongoose connection MUST use
  the singleton pattern (`lib/db.ts`) to prevent connection
  leaks in serverless environments.
- **API Layer**: REST via Next.js Route Handlers. All responses
  MUST follow the unified envelope format:
  - Success: `{ "success": true, "data": {...}, "meta": {...} }`
  - Error: `{ "success": false, "error": { "code": "...",
    "message": "...", "fields": {...} } }`
- **Authentication**: NextAuth.js v5 with JWT strategy
  (15-minute token lifetime). Credential provider only.

### IV. Data Integrity & Audit Trail (NON-NEGOTIABLE)

Data consistency and traceability are foundational guarantees.
No shortcut is acceptable.

- Every business record MUST receive a unique BIZ-XXXXXXXX ID
  at creation (nanoid, 8-char alphanumeric).
- Phone numbers MUST be unique per wilaya. A compound unique
  index on `(phoneNumber, wilayaCode)` MUST exist. Duplicate
  phone numbers across different wilayas are permitted.
- ALL mutating operations (import, assign, call log, comment,
  note, user create, export, session start/end, login) MUST
  create an audit log entry via `createAuditLog()` before
  returning a response.
- The `auditLogs` collection is immutable — no update or
  delete operations are permitted on audit log documents.
  There is no API endpoint for modifying or removing audit
  records.
- Zod validation MUST execute on all user inputs before any
  database operation. Raw `req.body` MUST NOT reach Mongoose
  without passing through a Zod schema.
- User passwords MUST be hashed with bcrypt using a minimum of
  12 salt rounds. Plaintext passwords MUST NOT appear in logs,
  audit trails, or API responses.
- ID generation utilities (`genBizId`, `genUserId`, `genCallId`,
  `genBatchId`) MUST use the project's `lib/utils/idGen.ts`
  — never inline random strings.

### V. Worker Experience & Call Compliance (NON-NEGOTIABLE)

The call logging workflow enforces 100% compliance. Workers
cannot bypass it.

- **Mandatory Call Popup**: When a worker initiates a call, a
  modal MUST appear that CANNOT be dismissed, closed, or
  bypassed until the form is fully and validly completed and
  submitted. The close button is hidden; the backdrop blocks
  all interaction with the page behind it. The popup renders
  via React Portal at z-index 60.
- **Call Popup State Machine**: The form follows a strict
  decision tree (Steps 1–5). Each step's required fields
  depend on previous answers. The Submit button MUST remain
  disabled until all required fields for the current decision
  path pass Zod validation.
- **Presence System**: Workers MUST press the 'Present' button
  to start their session. A cron job runs every 2 minutes and
  sets `isPresent=false` for any worker whose `lastActionAt`
  exceeds 10 minutes, automatically ending their session.
- **24-Hour Disappear (CC only)**: Treated records vanish from
  the CC worker's dashboard after 24 hours. The data remains
  in the database and is always visible to ADMIN.
- **Commercial Persistence**: Treated records remain on the
  Commercial agent's dashboard permanently to support ongoing
  client relationship management.
- **On Call Log Submission**, the following cascade MUST occur
  server-side atomically:
  1. `callLogs` document inserted
  2. `businesses.treatmentStatus` updated
  3. `businesses.status` updated
  4. `sessions.callsLogged` incremented
  5. `sessions.recordsTreated` updated
  6. `users.lastActionAt` refreshed
  7. `auditLogs` entry created

### VI. Security & Authentication

- NextAuth.js v5 JWT strategy with 15-minute token lifetime.
  Tokens MUST be validated on every protected request.
- Role-based middleware (`middleware.ts`) MUST execute on every
  dashboard and API route. Admin-only paths (`/workers`,
  `/commercials`, `/audit`, `/import`) MUST redirect
  non-ADMIN users.
- All user inputs MUST be validated via Zod schemas before
  any database operation. This includes query parameters,
  request bodies, and file metadata.
- File uploads MUST enforce a MIME type whitelist and a
  maximum file size of 10 MB. Only Excel file types
  (`.xlsx`, `.xls`) are accepted for import.
- API responses MUST NOT leak internal error details, stack
  traces, or database structure to the client. Use the
  unified error envelope with generic messages.
- MongoDB connection strings, JWT secrets, and all credentials
  MUST reside in environment variables — never committed to
  source control.

### VII. Design System & Accessibility

- **Mobile-First Responsive**: All components MUST be designed
  mobile-first using Tailwind CSS 3 breakpoints (xs: 0,
  sm: 640px, md: 768px, lg: 1024px, xl: 1280px, 2xl: 1536px).
- **4px Base Grid**: Every margin, padding, and spacing value
  MUST be a multiple of 4px using the project's spacing scale
  (`--space-1` through `--space-16`).
- **WCAG AA Accessibility**: All interactive elements MUST have
  ARIA labels. Color contrast MUST meet WCAG AA minimums.
  Full keyboard navigation is required.
- **AG Grid Responsive**: The data grid MUST switch to a card
  list layout on viewports below 768px (`md` breakpoint).
- **Design Tokens**: All colours, typography, spacing, radii,
  shadows, and z-index values MUST use the project's token
  system. Hardcoded hex values, pixel sizes, or shadow strings
  are prohibited outside token definitions.
- **shadcn/ui**: UI primitives MUST use shadcn/ui components
  as the base. Custom styling via Tailwind CSS only.
- **Atomic Design Enforcement**: Components MUST be organised
  into `atoms/`, `molecules/`, `organisms/`, and `templates/`
  directories. A component's directory placement dictates its
  allowed imports (atoms import nothing, molecules import
  atoms, organisms import molecules/atoms, templates import
  organisms).

### VIII. Code Quality & Testing Discipline

- **TypeScript Throughout**: All source files MUST use
  TypeScript (`.ts` / `.tsx`). No `.js` / `.jsx` files in `src/`.
  `any` type is prohibited except in explicitly justified
  escape hatches annotated with `// eslint-disable-next-line`.
- **Linting**: ESLint with TypeScript-aware rules MUST pass
  with zero errors before merge. Warnings are tracked and
  MUST NOT increase between commits.
- **Testing Coverage Minimums**:
  - Unit tests (Jest): 80% line coverage
  - Component tests (Testing Library): 70% line coverage
  - Integration tests (Jest): 75% line coverage
  - E2E tests (Playwright): Key flows — sign-in, import,
    assign, call popup completion, export, presence toggle
- **Singleton Mongoose Pattern**: The `connectDB()` function
  in `lib/db.ts` MUST use the global cache pattern to prevent
  multiple connections in serverless/hot-reload environments.
- **Query Key Convention**: All TanStack Query keys MUST be
  defined in `lib/queryKeys.ts` using the `QK` namespace
  object. Inline query keys are prohibited.
- **Zustand Store Convention**: UI stores MUST be defined in
  `store/` directory. Each store file exports a single Zustand
  hook. Stores MUST NOT contain async logic — that belongs in
  TanStack Query mutations.

## Technology Stack

The following dependency versions are locked for this project.
Version upgrades require a constitution amendment (MINOR bump).

| Layer | Technology | Version |
|-------|-----------|---------|
| Framework | Next.js (App Router) | 14.x |
| Routing | TanStack Router | v1 |
| Server State | TanStack Query | v5 |
| Client State | Zustand | v4 |
| Database | MongoDB | 7.x |
| ODM | Mongoose | 8.x |
| Auth | NextAuth.js (JWT) | v5 |
| Styling | Tailwind CSS + shadcn/ui | 3.x |
| Data Grid | AG Grid Community Edition | latest |
| Validation | Zod + React Hook Form | v3 / v7 |
| Excel I/O | SheetJS (xlsx) + ExcelJS | latest |
| API | Next.js Route Handlers (REST) | — |
| Language | TypeScript | 5.x |
| Unit Testing | Jest + Testing Library | latest |
| E2E Testing | Playwright | latest |

## Development Workflow & Quality Gates

- **Branch Strategy**: Feature branches off `main`. Branch
  naming: `###-feature-name` (issue number prefix).
- **Pre-Commit Gates**:
  1. ESLint MUST pass with zero errors
  2. TypeScript compilation MUST succeed (`tsc --noEmit`)
  3. All existing tests MUST pass
- **PR Requirements**:
  1. Constitution Check — verify the change does not violate
     any principle above
  2. New API endpoints MUST include Zod request/response schemas
  3. New components MUST be placed in the correct Atomic Design
     directory level
  4. Mutations MUST include audit log creation
  5. Test coverage MUST meet or exceed minimums
- **Commit Messages**: Conventional Commits format
  (`feat:`, `fix:`, `docs:`, `refactor:`, `test:`, `chore:`).
- **Database Migrations**: Schema changes MUST be documented.
  New indexes MUST be added to the MongoDB Indexes reference
  in project documentation. Mongoose model changes MUST
  match the documented schema.

## Governance

This constitution is the supreme authority for BizTrack CRM
development. All code, architecture, and process decisions MUST
comply with these principles.

- **Supremacy**: This constitution supersedes all other
  practices, conventions, or ad-hoc decisions. Conflicts are
  resolved in favour of the constitution.
- **Amendments**: Changes to this constitution require:
  1. A written proposal documenting the change and rationale
  2. Version bump following semantic versioning (see below)
  3. Update of all dependent templates and documentation
  4. A migration plan for existing code that conflicts
- **Versioning**: MAJOR for principle removals or redefinitions,
  MINOR for new principles or material expansions, PATCH for
  clarifications and wording fixes.
- **Compliance Reviews**: Every PR MUST include a constitution
  compliance self-check. Reviewers MUST verify that no
  NON-NEGOTIABLE principle is violated.
- **Complexity Justification**: Any deviation from the
  principles MUST be documented in the plan's Complexity
  Tracking table with the rejected simpler alternative.

**Version**: 1.0.0 | **Ratified**: 2026-03-12 | **Last Amended**: 2026-03-12
