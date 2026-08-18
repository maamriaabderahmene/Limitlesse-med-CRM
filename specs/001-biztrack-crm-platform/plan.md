# Implementation Plan: BizTrack CRM — Enterprise Lead Management Platform

**Branch**: `001-biztrack-crm-platform` | **Date**: 2026-03-12 | **Spec**: [spec.md](spec.md)
**Input**: Feature specification from `/specs/001-biztrack-crm-platform/spec.md`

## Summary

BizTrack CRM is a full-stack enterprise lead management platform centralising scraped Google Maps business data for Algeria's 58 wilayas. It provides structured call-center workflows for CC Operators and Commercial Agents with full audit trail, presence tracking, performance analytics, and role-based access control. Built on Next.js 14 App Router with MongoDB, the platform supports Excel import/export, a mandatory call popup state machine, worker presence sessions, and a responsive mobile-first design system.

## Technical Context

**Language/Version**: TypeScript 5.x  
**Primary Dependencies**: Next.js 14 (App Router), TanStack Router v1, TanStack Query v5, Zustand v4, Mongoose 8, NextAuth.js v5, Tailwind CSS 3, shadcn/ui, AG Grid Community, Zod v3, React Hook Form v7, SheetJS (xlsx), ExcelJS, recharts  
**Storage**: MongoDB 7 (single database `biztrack_db`, 9 collections)  
**Testing**: Jest + Testing Library (unit/component/integration), Playwright (E2E)  
**Target Platform**: Web application (Node.js server, browser client), mobile-responsive  
**Project Type**: web-service (full-stack monolith)  
**Performance Goals**: Grid first-page render <2s for 100K records, import 1K rows <30s, dashboard load <3s, search/filter <1s post-debounce  
**Constraints**: 15-min JWT token lifetime, 10-min inactivity auto-absent, 24-hour CC treated record window, 50 concurrent users, WCAG AA, 10MB max file upload  
**Scale/Scope**: 100K business records, 50 concurrent users, 12+ pages, 40+ API endpoints, 9 database collections

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| # | Principle | Status | Notes |
|---|-----------|--------|-------|
| I | Platform Purpose & Domain Scope | ✅ PASS | All records linked to wilayas, 3 roles, Excel-only import, full lifecycle UNTREATED→IN_PROGRESS→TREATED→ARCHIVED |
| II | Role-Based Access Control (NON-NEGOTIABLE) | ✅ PASS | ADMIN/CC/COM enforced at middleware + API handler levels, client gating cosmetic only |
| III | Architecture & Technology Stack | ✅ PASS | All locked dependencies match constitution table, App Router file-based routes, Atomic Design, two-layer state (TanStack Query + Zustand), singleton Mongoose |
| IV | Data Integrity & Audit Trail (NON-NEGOTIABLE) | ✅ PASS | BIZ-XXXXXXXX IDs via nanoid, compound unique index (phone, wilaya), all mutations audited, auditLogs immutable, Zod before Mongoose, bcrypt 12 rounds, centralised ID gen |
| V | Worker Experience & Call Compliance (NON-NEGOTIABLE) | ✅ PASS | Mandatory non-dismissable call popup, 5-step decision tree with Zod, presence system with 2-min cron, 24-hour CC disappear, commercial persistence, atomic cascade on submit |
| VI | Security & Authentication | ✅ PASS | NextAuth.js v5 JWT 15-min, role middleware on all routes, Zod on all inputs, MIME whitelist + 10MB limit, unified error envelope, env vars for secrets |
| VII | Design System & Accessibility | ✅ PASS | Mobile-first Tailwind breakpoints, 4px grid, WCAG AA, AG Grid card view <768px, shadcn/ui base, Atomic Design directories, design tokens |
| VIII | Code Quality & Testing Discipline | ✅ PASS | TypeScript throughout, ESLint zero errors, coverage minimums (80/70/75%), Playwright E2E, singleton Mongoose, QK namespace, Zustand store convention |

**Gate result: ALL PASS — no violations. Proceeding to Phase 0.**

## Project Structure

### Documentation (this feature)

```text
specs/001-biztrack-crm-platform/
├── plan.md              # This file
├── research.md          # Phase 0 output
├── data-model.md        # Phase 1 output
├── quickstart.md        # Phase 1 output
├── contracts/           # Phase 1 output (API contracts)
│   ├── auth.md
│   ├── businesses.md
│   ├── users.md
│   ├── call-logs.md
│   ├── assignments.md
│   ├── import-export.md
│   ├── sessions.md
│   ├── comments-notes.md
│   ├── analytics.md
│   └── audit.md
├── checklists/
│   └── requirements.md
└── tasks.md             # Phase 2 output (/speckit.tasks)
```

### Source Code (repository root)

```text
biztrack/
├── app/
│   ├── (auth)/
│   │   └── signin/
│   │       └── page.tsx
│   ├── (dashboard)/
│   │   ├── layout.tsx                    # Navbar + Sidebar shell
│   │   ├── businesses/
│   │   │   ├── page.tsx                  # AG Grid business list
│   │   │   └── [id]/
│   │   │       └── page.tsx              # Business detail (split layout)
│   │   ├── treated/
│   │   │   └── page.tsx                  # Treated businesses view
│   │   ├── untreated/
│   │   │   └── page.tsx                  # Untreated businesses view
│   │   ├── workers/
│   │   │   ├── page.tsx                  # Worker management (Admin)
│   │   │   └── [id]/
│   │   │       └── page.tsx              # Worker detail + performance
│   │   ├── commercials/
│   │   │   ├── page.tsx                  # Commercial management (Admin)
│   │   │   └── [id]/
│   │   │       └── page.tsx              # Commercial detail
│   │   ├── performance/
│   │   │   └── page.tsx                  # Analytics dashboard
│   │   ├── audit/
│   │   │   └── page.tsx                  # Audit log viewer
│   │   └── settings/
│   │       └── page.tsx                  # System settings
│   └── api/
│       ├── auth/
│       │   ├── [...nextauth]/route.ts    # NextAuth handler
│       │   └── presence/route.ts         # CLOCK_IN / CLOCK_OUT
│       ├── businesses/
│       │   ├── route.ts                  # GET (list+filter), POST
│       │   └── [id]/
│       │       ├── route.ts              # GET, PATCH, DELETE
│       │       ├── comments/route.ts     # GET, POST
│       │       └── notes/route.ts        # GET, POST, PATCH, DELETE
│       ├── users/
│       │   ├── route.ts                  # GET (list), POST (create)
│       │   └── [id]/route.ts             # GET, PATCH (edit/deactivate)
│       ├── call-logs/
│       │   └── route.ts                  # GET, POST
│       ├── assignments/
│       │   └── route.ts                  # GET, POST (bulk assign)
│       ├── import/
│       │   ├── route.ts                  # POST (upload Excel)
│       │   └── template/route.ts         # GET (download template)
│       ├── export/
│       │   └── route.ts                  # POST (generate Excel)
│       ├── sessions/
│       │   └── route.ts                  # GET (list sessions)
│       ├── analytics/
│       │   └── route.ts                  # GET (dashboard data)
│       ├── audit/
│       │   └── route.ts                  # GET (audit log list)
│       └── cron/
│           └── presence/route.ts         # POST (auto-absent check)
├── components/
│   ├── atoms/
│   │   ├── Button.tsx
│   │   ├── Input.tsx
│   │   ├── Badge.tsx
│   │   ├── Avatar.tsx
│   │   ├── Select.tsx
│   │   ├── Checkbox.tsx
│   │   ├── Spinner.tsx
│   │   └── StatusBadge.tsx
│   ├── molecules/
│   │   ├── SearchInput.tsx
│   │   ├── FilterChip.tsx
│   │   ├── StatCard.tsx
│   │   ├── WorkerCard.tsx
│   │   ├── FormField.tsx
│   │   ├── ConfirmDialog.tsx
│   │   ├── EmptyState.tsx
│   │   └── FileUpload.tsx
│   ├── organisms/
│   │   ├── Navbar.tsx
│   │   ├── Sidebar.tsx
│   │   ├── BusinessDataGrid.tsx
│   │   ├── BusinessCardList.tsx
│   │   ├── CallPopup.tsx
│   │   ├── FilterPanel.tsx
│   │   ├── AssignModal.tsx
│   │   ├── ImportWizard.tsx
│   │   ├── ExportDialog.tsx
│   │   ├── AuditLogGrid.tsx
│   │   ├── PerformanceCharts.tsx
│   │   └── SessionTimer.tsx
│   └── templates/
│       ├── DashboardLayout.tsx
│       └── AuthLayout.tsx
├── lib/
│   ├── db.ts                             # Singleton Mongoose connection
│   ├── auth.ts                           # NextAuth config + helpers
│   ├── audit.ts                          # createAuditLog() utility
│   ├── queryKeys.ts                      # QK namespace (TanStack Query keys)
│   ├── validators/
│   │   ├── auth.ts                       # Login/user Zod schemas
│   │   ├── business.ts                   # Business Zod schemas
│   │   ├── callLog.ts                    # Call popup Zod schemas (superRefine)
│   │   ├── import.ts                     # Import validation schemas
│   │   ├── assignment.ts                 # Assignment Zod schemas
│   │   └── common.ts                     # Shared schemas (pagination, etc.)
│   └── utils/
│       ├── idGen.ts                      # genBizId, genUserId, genCallId, genBatchId
│       ├── apiResponse.ts                # Unified envelope helpers
│       ├── roleGuard.ts                  # Role-based API middleware
│       ├── wilayas.ts                    # Algeria 58 wilayas reference data
│       └── dates.ts                      # date-fns wrappers
├── models/
│   ├── User.ts
│   ├── Business.ts
│   ├── CallLog.ts
│   ├── Comment.ts
│   ├── Note.ts
│   ├── Assignment.ts
│   ├── AuditLog.ts
│   ├── Session.ts
│   └── ImportBatch.ts
├── hooks/
│   ├── useBusinesses.ts                  # TanStack Query: list, detail, mutations
│   ├── useCallLogs.ts                    # TanStack Query: call log mutations
│   ├── useUsers.ts                       # TanStack Query: user CRUD
│   ├── useAssignments.ts                 # TanStack Query: assign mutation
│   ├── useImport.ts                      # TanStack Query: import mutation
│   ├── useExport.ts                      # TanStack Query: export mutation
│   ├── useSessions.ts                    # TanStack Query: session data
│   ├── useAnalytics.ts                   # TanStack Query: dashboard data
│   ├── useAudit.ts                       # TanStack Query: audit log data
│   ├── useComments.ts                    # TanStack Query: comments
│   └── useNotes.ts                       # TanStack Query: notes
├── store/
│   ├── useGridStore.ts                   # selectedBusinessIds, gridFilters
│   ├── useModalStore.ts                  # Modal open/close states
│   ├── useSidebarStore.ts                # Sidebar collapsed state
│   └── usePresenceStore.ts               # isPresent, sessionTimer state
├── middleware.ts                          # NextAuth + role-based route protection
├── types/
│   └── index.ts                          # Shared TypeScript types/interfaces
├── __tests__/
│   ├── unit/
│   ├── integration/
│   └── e2e/
├── next.config.js
├── tailwind.config.ts
├── tsconfig.json
├── jest.config.ts
├── playwright.config.ts
├── package.json
└── .env.example
```

**Structure Decision**: Full-stack monolith using Next.js 14 App Router. Frontend and backend colocated in a single project following Next.js conventions. Route Handlers serve as the API layer. This matches the constitution's requirement for Next.js App Router file-based routes and avoids unnecessary complexity of separate backend/frontend projects.

## Complexity Tracking

> No constitution violations detected. Table left empty.

| Violation | Why Needed | Simpler Alternative Rejected Because |
|-----------|------------|-------------------------------------|
| — | — | — |

---

## Constitution Re-Check (Post Phase 1 Design)

| # | Principle | Status | Post-Design Notes |
|---|-----------|--------|-------------------|
| I | Platform Purpose & Domain Scope | ✅ PASS | Data model enforces wilaya linkage, status lifecycle modelled, no manual record creation |
| II | Role-Based Access Control (NON-NEGOTIABLE) | ✅ PASS | API contracts enforce role guards on every endpoint, data visibility rules embedded in query logic |
| III | Architecture & Technology Stack | ✅ PASS | Project structure matches App Router conventions, Atomic Design directories defined, two-layer state architecture documented |
| IV | Data Integrity & Audit Trail (NON-NEGOTIABLE) | ✅ PASS | All 9 entity models include proper indexes, compound unique on (phone, wilaya), every contract documents audit log side effects, AuditLog model is immutable |
| V | Worker Experience & Call Compliance (NON-NEGOTIABLE) | ✅ PASS | Call log contract documents full cascade (7 atomic operations), popup state machine fully specified, presence cron endpoint defined |
| VI | Security & Authentication | ✅ PASS | Auth contract specifies JWT claims, middleware validates on all routes, Zod validation on all request bodies, bcrypt 12 rounds in user creation |
| VII | Design System & Accessibility | ✅ PASS | Component tree respects Atomic Design hierarchy, responsive breakpoints planned, z-index scale documented |
| VIII | Code Quality & Testing Discipline | ✅ PASS | TypeScript throughout, test directories structured, QK namespace pattern documented, Zustand store conventions followed |

**Post-design gate: ALL PASS.**

---

## Implementation Phases

### Phase 1: Foundation & Infrastructure

**Goal**: Project scaffolding, database layer, authentication, core utilities.  
**Dependencies**: None (starting point).  
**Delivers**: Bootable app with auth, DB connection, and utility layer.

| # | Task | Files | FR Coverage |
|---|------|-------|-------------|
| 1.1 | Next.js 14 project initialisation with TypeScript, Tailwind CSS, ESLint | `package.json`, `tsconfig.json`, `tailwind.config.ts`, `next.config.js`, `.env.example` | — |
| 1.2 | shadcn/ui setup and design token configuration | `tailwind.config.ts`, `globals.css` | FR-066 |
| 1.3 | Singleton MongoDB connection (`lib/db.ts`) | `lib/db.ts` | Constitution III |
| 1.4 | ID generation utilities | `lib/utils/idGen.ts` | Constitution IV |
| 1.5 | Unified API response helpers | `lib/utils/apiResponse.ts` | FR-067, FR-068 |
| 1.6 | Role guard middleware utility | `lib/utils/roleGuard.ts` | FR-069, Constitution II |
| 1.7 | Algeria wilayas reference data | `lib/utils/wilayas.ts` | Assumptions |
| 1.8 | Date utility wrappers | `lib/utils/dates.ts` | — |
| 1.9 | Shared TypeScript types and interfaces | `types/index.ts` | — |
| 1.10 | All 9 Mongoose models with indexes | `models/*.ts` | Data model |
| 1.11 | Zod validation schemas (all domains) | `lib/validators/*.ts` | FR-029, Constitution IV |
| 1.12 | NextAuth.js v5 config with JWT strategy | `lib/auth.ts`, `app/api/auth/[...nextauth]/route.ts` | FR-001–007 |
| 1.13 | Route protection middleware | `middleware.ts` | FR-005, Constitution VI |
| 1.14 | Audit log utility (`createAuditLog`) | `lib/audit.ts` | FR-051, Constitution IV |
| 1.15 | TanStack Query key factory | `lib/queryKeys.ts` | Constitution VIII |
| 1.16 | Jest + Testing Library configuration | `jest.config.ts` | Constitution VIII |
| 1.17 | Playwright configuration | `playwright.config.ts` | Constitution VIII |
| 1.18 | Admin seed script | `scripts/seed-admin.ts` | — |

**Exit Criteria**: `npm run dev` boots, admin can sign in, MongoDB connects, `tsc --noEmit` passes.

---

### Phase 2: Core Data & Import System

**Goal**: Excel import pipeline, business data CRUD, import batch tracking.  
**Dependencies**: Phase 1 (models, auth, utilities).  
**Delivers**: Admin can import Excel data and view business records.

| # | Task | Files | FR Coverage |
|---|------|-------|-------------|
| 2.1 | `POST /api/import` — Excel upload with SheetJS parsing | `app/api/import/route.ts` | FR-008–015 |
| 2.2 | Column mapping and row validation | `app/api/import/route.ts` | FR-010–012b |
| 2.3 | Deduplication by phone+wilaya | `app/api/import/route.ts` | FR-012 |
| 2.4 | BIZ-ID generation and bulk insert | `app/api/import/route.ts` | Constitution IV |
| 2.5 | ImportBatch creation and report response | `app/api/import/route.ts` | FR-014, FR-015 |
| 2.6 | `GET /api/import/template` — template download | `app/api/import/template/route.ts` | FR-058 |
| 2.7 | `GET /api/businesses` — list with 18 query params | `app/api/businesses/route.ts` | FR-016–022 |
| 2.8 | `GET /api/businesses/[id]` — detail endpoint | `app/api/businesses/[id]/route.ts` | FR-023–025 |
| 2.9 | `PATCH /api/businesses/[id]` — status transitions | `app/api/businesses/[id]/route.ts` | FR-019a |
| 2.10 | Data visibility rules (server-side query filters) | `app/api/businesses/route.ts` | FR-036a–036d |
| 2.11 | `useBusinesses` TanStack Query hook | `hooks/useBusinesses.ts` | — |
| 2.12 | Unit tests: import validation, deduplication, ID generation | `__tests__/unit/import.test.ts` | SC-001 |

**Exit Criteria**: Admin can upload an Excel file, see an import report, and query businesses via API.

---

### Phase 3: Assignment & User Management

**Goal**: Worker CRUD, bulk assignment, wilaya scoping.  
**Dependencies**: Phase 2 (business data exists).  
**Delivers**: Admin can create workers and assign businesses.

| # | Task | Files | FR Coverage |
|---|------|-------|-------------|
| 3.1 | `POST /api/users` — create worker | `app/api/users/route.ts` | FR-042 |
| 3.2 | `GET /api/users` — list workers | `app/api/users/route.ts` | FR-044 |
| 3.3 | `GET /api/users/[id]` — worker detail + stats | `app/api/users/[id]/route.ts` | FR-045 |
| 3.4 | `PATCH /api/users/[id]` — edit/deactivate | `app/api/users/[id]/route.ts` | FR-042, FR-043 |
| 3.5 | `POST /api/assignments` — bulk assign | `app/api/assignments/route.ts` | FR-032–034 |
| 3.6 | `GET /api/assignments` — assignment history | `app/api/assignments/route.ts` | FR-033 |
| 3.7 | 24-hour CC treated record filtering | `app/api/businesses/route.ts` | FR-035 |
| 3.8 | Commercial permanent record persistence | `app/api/businesses/route.ts` | FR-036 |
| 3.9 | `useUsers` and `useAssignments` TanStack Query hooks | `hooks/useUsers.ts`, `hooks/useAssignments.ts` | — |
| 3.10 | Unit tests: assignment validation, wilaya scoping, deactivation | `__tests__/unit/` | SC-007 |

**Exit Criteria**: Admin creates workers, assigns businesses, workers see only their data.

---

### Phase 4: Presence & Session System

**Goal**: Presence toggle, session tracking, auto-absent cron, lastActionAt updates.  
**Dependencies**: Phase 3 (workers exist).  
**Delivers**: Workers can clock in/out, sessions tracked, auto-absent works.

| # | Task | Files | FR Coverage |
|---|------|-------|-------------|
| 4.1 | `POST /api/auth/presence` — CLOCK_IN/CLOCK_OUT | `app/api/auth/presence/route.ts` | FR-037, FR-040 |
| 4.2 | `POST /api/cron/presence` — auto-absent check | `app/api/cron/presence/route.ts` | FR-039 |
| 4.3 | `lastActionAt` update in middleware on every auth'd API call | `middleware.ts` | FR-039, FR-041 |
| 4.4 | `GET /api/sessions` — session history | `app/api/sessions/route.ts` | FR-040 |
| 4.5 | `useSessions` TanStack Query hook | `hooks/useSessions.ts` | — |
| 4.6 | `usePresenceStore` Zustand store | `store/usePresenceStore.ts` | — |
| 4.7 | Presence gate on business queries (empty result when not present) | `app/api/businesses/route.ts` | FR-036d, FR-041 |
| 4.8 | Unit tests: clock in/out, auto-absent logic, session finalization | `__tests__/unit/` | SC-009 |

**Exit Criteria**: Workers toggle presence, sessions track calls/treated, auto-absent triggers within 12 minutes.

---

### Phase 5: Call Logging System

**Goal**: Call popup API, atomic cascade, call log recording.  
**Dependencies**: Phase 4 (presence/sessions active).  
**Delivers**: Full call logging pipeline working end-to-end.

| # | Task | Files | FR Coverage |
|---|------|-------|-------------|
| 5.1 | `POST /api/call-logs` — submit call log with atomic cascade | `app/api/call-logs/route.ts` | FR-027–030 |
| 5.2 | Zod superRefine schema for conditional call popup validation | `lib/validators/callLog.ts` | FR-028, FR-029 |
| 5.3 | Business status transition (UNTREATED → IN_PROGRESS on first call) | `app/api/call-logs/route.ts` | FR-019a, FR-030 |
| 5.4 | Session counter increment and recordsTreated update | `app/api/call-logs/route.ts` | FR-030 |
| 5.5 | Auto-create session if worker not present during popup submit | `app/api/call-logs/route.ts` | Edge case |
| 5.6 | `GET /api/call-logs` — call history for a business | `app/api/call-logs/route.ts` | FR-024 |
| 5.7 | `useCallLogs` TanStack Query hook | `hooks/useCallLogs.ts` | — |
| 5.8 | Unit tests: conditional validation paths, cascade atomicity | `__tests__/unit/` | SC-002, SC-006 |

**Exit Criteria**: All 5 call popup paths validated, cascade completes atomically, audit log created.

---

### Phase 6: Comments, Notes & Export

**Goal**: Secondary data endpoints — comments, notes, export.  
**Dependencies**: Phase 2 (businesses exist).  
**Delivers**: Full CRUD for comments/notes, Excel export.

| # | Task | Files | FR Coverage |
|---|------|-------|-------------|
| 6.1 | `GET/POST /api/businesses/[id]/comments` | `app/api/businesses/[id]/comments/route.ts` | FR-024 |
| 6.2 | `GET/POST/PATCH/DELETE /api/businesses/[id]/notes` | `app/api/businesses/[id]/notes/route.ts` | FR-024 |
| 6.3 | `POST /api/export` — Excel generation with ExcelJS | `app/api/export/route.ts` | FR-055–057 |
| 6.4 | `useComments`, `useNotes`, `useExport` TanStack Query hooks | `hooks/useComments.ts`, `hooks/useNotes.ts`, `hooks/useExport.ts` | — |
| 6.5 | Unit tests: comment validation, note CRUD, export field selection | `__tests__/unit/` | SC-012 |

**Exit Criteria**: Comments and notes CRUD works, export generates correct Excel files.

---

### Phase 7: Analytics & Audit

**Goal**: Performance dashboard API, audit log API.  
**Dependencies**: Phase 5 (call data exists for meaningful analytics).  
**Delivers**: Dashboard KPIs, charts data, audit log browsing.

| # | Task | Files | FR Coverage |
|---|------|-------|-------------|
| 7.1 | `GET /api/analytics` — aggregated dashboard data | `app/api/analytics/route.ts` | FR-046–050 |
| 7.2 | MongoDB aggregation pipeline for KPIs | `app/api/analytics/route.ts` | SC-005 |
| 7.3 | Calls per worker per day aggregation | `app/api/analytics/route.ts` | FR-048 |
| 7.4 | Outcome and interest distribution aggregation | `app/api/analytics/route.ts` | FR-049 |
| 7.5 | Top workers ranking aggregation | `app/api/analytics/route.ts` | FR-050 |
| 7.6 | `GET /api/audit` — audit log listing with filters | `app/api/audit/route.ts` | FR-051–054 |
| 7.7 | `useAnalytics` and `useAudit` TanStack Query hooks | `hooks/useAnalytics.ts`, `hooks/useAudit.ts` | — |
| 7.8 | Unit tests: aggregation correctness, time range filtering | `__tests__/unit/` | SC-005 |

**Exit Criteria**: Dashboard API returns correct KPIs for time ranges, audit log is filterable and immutable.

---

### Phase 8: Design System & Atom Components

**Goal**: Build the foundational UI component library.  
**Dependencies**: Phase 1 (Tailwind + shadcn/ui configured).  
**Delivers**: Complete atoms and molecules library.

| # | Task | Files | FR Coverage |
|---|------|-------|-------------|
| 8.1 | Design tokens: colour palette, typography, spacing, shadows, radii, z-index | `tailwind.config.ts`, `globals.css` | FR-066, Constitution VII |
| 8.2 | Atom: Button (variants: primary, secondary, destructive, ghost, outline) | `components/atoms/Button.tsx` | FR-066 |
| 8.3 | Atom: Input (text, email, password, number variants) | `components/atoms/Input.tsx` | FR-066 |
| 8.4 | Atom: Badge (generic + StatusBadge with colour mapping) | `components/atoms/Badge.tsx`, `components/atoms/StatusBadge.tsx` | FR-019 |
| 8.5 | Atom: Avatar, Select, Checkbox, Spinner | `components/atoms/*.tsx` | FR-066 |
| 8.6 | Molecule: SearchInput (debounced, 300ms) | `components/molecules/SearchInput.tsx` | FR-017 |
| 8.7 | Molecule: FilterChip, StatCard, WorkerCard | `components/molecules/*.tsx` | FR-044 |
| 8.8 | Molecule: FormField, ConfirmDialog, EmptyState, FileUpload | `components/molecules/*.tsx` | FR-041 |
| 8.9 | Zustand stores: `useGridStore`, `useModalStore`, `useSidebarStore` | `store/*.ts` | — |
| 8.10 | Component tests with Testing Library | `__tests__/unit/components/` | Constitution VIII |

**Exit Criteria**: All atoms and molecules render correctly, accessible, responsive.

---

### Phase 9: Layout & Navigation

**Goal**: App shell — navbar, sidebar, layouts, routing.  
**Dependencies**: Phase 8 (atoms/molecules), Phase 1 (auth).  
**Delivers**: Navigable app shell with role-based menu.

| # | Task | Files | FR Coverage |
|---|------|-------|-------------|
| 9.1 | AuthLayout template (split layout, animated background, frosted card) | `components/templates/AuthLayout.tsx` | FR-006 |
| 9.2 | Sign-in page | `app/(auth)/signin/page.tsx` | FR-001, FR-006, FR-007 |
| 9.3 | DashboardLayout template (navbar + sidebar slots) | `components/templates/DashboardLayout.tsx` | FR-063–065 |
| 9.4 | Navbar organism (breadcrumbs, present button, session timer, profile dropdown) | `components/organisms/Navbar.tsx` | FR-038, FR-063 |
| 9.5 | SessionTimer organism (live HH:MM, pulsing green dot) | `components/organisms/SessionTimer.tsx` | FR-038 |
| 9.6 | Sidebar organism (role-conditional menu items, collapse toggle) | `components/organisms/Sidebar.tsx` | FR-064 |
| 9.7 | Mobile: hamburger menu + bottom navigation bar | `components/organisms/Sidebar.tsx`, `components/organisms/BottomNav.tsx` | FR-065 |
| 9.8 | Dashboard layout route with slot composition | `app/(dashboard)/layout.tsx` | — |
| 9.9 | TanStack Router search params integration | `lib/searchParams.ts` | Constitution III |
| 9.10 | Component + E2E tests: navigation, role menu visibility | `__tests__/` | SC-010 |

**Exit Criteria**: App shell renders on desktop and mobile, role-based menu items work, session timer displays.

---

### Phase 10: Business Grid & Detail Pages

**Goal**: AG Grid integration, card view, business detail page.  
**Dependencies**: Phase 9 (layout), Phase 2 (business API).  
**Delivers**: Fully interactive business browsing experience.

| # | Task | Files | FR Coverage |
|---|------|-------|-------------|
| 10.1 | AG Grid setup with column definitions | `components/organisms/BusinessDataGrid.tsx` | FR-016 |
| 10.2 | Search (debounced), filter panel drawer, pagination | `components/organisms/FilterPanel.tsx` | FR-017, FR-018, FR-022 |
| 10.3 | Status badges (coloured: UNTREATED, IN_PROGRESS, TREATED, ARCHIVED) | Uses `StatusBadge` atom | FR-019 |
| 10.4 | Row selection for bulk operations | `components/organisms/BusinessDataGrid.tsx` | FR-020 |
| 10.5 | Mobile card list view (<768px) | `components/organisms/BusinessCardList.tsx` | FR-021 |
| 10.6 | URL search params sync (filters ↔ TanStack Router) | Uses `lib/searchParams.ts` | Constitution III |
| 10.7 | Businesses page (grid + filters) | `app/(dashboard)/businesses/page.tsx` | FR-016–022 |
| 10.8 | Treated and untreated shortcut pages | `app/(dashboard)/treated/page.tsx`, `app/(dashboard)/untreated/page.tsx` | — |
| 10.9 | Business detail page (split layout, metadata + tabs) | `app/(dashboard)/businesses/[id]/page.tsx` | FR-023–026 |
| 10.10 | Call History tab (timeline) | `app/(dashboard)/businesses/[id]/page.tsx` | FR-024 |
| 10.11 | Comments tab (thread) | `app/(dashboard)/businesses/[id]/page.tsx` | FR-024 |
| 10.12 | Notes tab (board) | `app/(dashboard)/businesses/[id]/page.tsx` | FR-024 |
| 10.13 | Click-to-call on mobile | `app/(dashboard)/businesses/[id]/page.tsx` | FR-026 |
| 10.14 | Empty state handling | Uses `EmptyState` molecule | Edge case |
| 10.15 | E2E tests: grid load, search, filter, pagination, mobile card view | `__tests__/e2e/` | SC-003, SC-004, SC-010 |

**Exit Criteria**: Grid loads <2s for 100K records, search/filter <1s, mobile card view works.

---

### Phase 11: Call Popup UI

**Goal**: The mandatory call popup wizard modal.  
**Dependencies**: Phase 5 (call log API), Phase 10 (business grid for triggering).  
**Delivers**: Full call popup workflow on desktop and mobile.

| # | Task | Files | FR Coverage |
|---|------|-------|-------------|
| 11.1 | CallPopup organism (React Portal, z-index 60, non-dismissable) | `components/organisms/CallPopup.tsx` | FR-027, FR-031 |
| 11.2 | Step 1: didRespond (Yes/No) | `components/organisms/CallPopup.tsx` | FR-028 |
| 11.3 | Step 2a: noResponseReason (conditional) | `components/organisms/CallPopup.tsx` | FR-028 |
| 11.4 | Step 2b: businessExistence + wrongNote (conditional) | `components/organisms/CallPopup.tsx` | FR-028 |
| 11.5 | Step 3/3b: activityMatch + interest (conditional) | `components/organisms/CallPopup.tsx` | FR-028 |
| 11.6 | Step 4: leadScore (1–10 slider/input) | `components/organisms/CallPopup.tsx` | FR-028 |
| 11.7 | Step 5: note (optional free text) | `components/organisms/CallPopup.tsx` | FR-028 |
| 11.8 | Zod integration with React Hook Form (submit disabled until valid) | `components/organisms/CallPopup.tsx` | FR-029 |
| 11.9 | Mobile bottom sheet drawer rendering | `components/organisms/CallPopup.tsx` | FR-031 |
| 11.10 | Integration with `useCallLogs` mutation hook | `components/organisms/CallPopup.tsx` | FR-030 |
| 11.11 | E2E tests: all 5 decision paths, validation blocking, mobile rendering | `__tests__/e2e/` | SC-002, SC-011 |

**Exit Criteria**: All decision tree paths work, popup cannot be dismissed, submit creates call log + cascade.

---

### Phase 12: Import/Export & Assignment UI

**Goal**: Import wizard, export dialog, assignment modal.  
**Dependencies**: Phase 2 (import API), Phase 3 (assignment API), Phase 10 (grid for triggering).  
**Delivers**: Admin can import, export, and assign via UI.

| # | Task | Files | FR Coverage |
|---|------|-------|-------------|
| 12.1 | ImportWizard organism (file upload, wilaya select, progress, report modal) | `components/organisms/ImportWizard.tsx` | FR-008–015 |
| 12.2 | ExportDialog organism (field checkboxes, filter preview, download) | `components/organisms/ExportDialog.tsx` | FR-055–058 |
| 12.3 | AssignModal organism (worker picker, bulk assign) | `components/organisms/AssignModal.tsx` | FR-032–034 |
| 12.4 | Import page (Admin) | `app/(dashboard)/import/page.tsx` or modal | FR-008 |
| 12.5 | E2E tests: import flow, export download, assignment flow | `__tests__/e2e/` | SC-001, SC-012 |

**Exit Criteria**: Full import→report, export→download, assign→worker sees data flows work end-to-end.

---

### Phase 13: Worker Management & Performance UI

**Goal**: Worker/commercial management pages, performance dashboard.  
**Dependencies**: Phase 3 (user API), Phase 7 (analytics API).  
**Delivers**: Admin panels for managing workers and viewing performance.

| # | Task | Files | FR Coverage |
|---|------|-------|-------------|
| 13.1 | Workers list page (worker cards with presence, timer, stats) | `app/(dashboard)/workers/page.tsx` | FR-042–044 |
| 13.2 | Worker detail page (date-range performance view) | `app/(dashboard)/workers/[id]/page.tsx` | FR-045 |
| 13.3 | Commercials list and detail pages | `app/(dashboard)/commercials/page.tsx`, `[id]/page.tsx` | FR-042 |
| 13.4 | Create/edit user modal or form | Worker pages | FR-042, FR-043 |
| 13.5 | Performance dashboard page (KPI cards, charts, rankings) | `app/(dashboard)/performance/page.tsx` | FR-046–050 |
| 13.6 | PerformanceCharts organism (recharts: bar, donut) | `components/organisms/PerformanceCharts.tsx` | FR-048, FR-049 |
| 13.7 | Time range picker (Today, This Week, This Month, Custom) | `components/molecules/TimeRangePicker.tsx` | FR-047 |
| 13.8 | Top workers table (ranked by treated count) | Performance page | FR-050 |
| 13.9 | E2E tests: dashboard load, time range filtering, worker CRUD | `__tests__/e2e/` | SC-005 |

**Exit Criteria**: Dashboard loads <3s, charts display correct data, worker CRUD works.

---

### Phase 14: Audit Log & Settings UI

**Goal**: Audit log viewer, settings page.  
**Dependencies**: Phase 7 (audit API).  
**Delivers**: Admin can browse and filter audit logs.

| # | Task | Files | FR Coverage |
|---|------|-------|-------------|
| 14.1 | AuditLogGrid organism (full-screen AG Grid, filters) | `components/organisms/AuditLogGrid.tsx` | FR-052, FR-053 |
| 14.2 | Expandable JSON payload viewer | `components/organisms/AuditLogGrid.tsx` | FR-054 |
| 14.3 | Audit page | `app/(dashboard)/audit/page.tsx` | FR-051–054 |
| 14.4 | Settings page (placeholder for system config) | `app/(dashboard)/settings/page.tsx` | — |
| 14.5 | E2E tests: audit log filtering, JSON viewer | `__tests__/e2e/` | SC-006 |

**Exit Criteria**: Audit log shows all tracked actions, filters work, JSON payload expandable.

---

### Phase 15: Testing, Polish & Accessibility

**Goal**: Coverage targets, accessibility audit, performance optimization, edge cases.  
**Dependencies**: All previous phases.  
**Delivers**: Production-ready quality.

| # | Task | Files | FR Coverage |
|---|------|-------|-------------|
| 15.1 | Unit test coverage to 80% line | `__tests__/unit/` | Constitution VIII |
| 15.2 | Component test coverage to 70% line | `__tests__/unit/components/` | Constitution VIII |
| 15.3 | Integration test coverage to 75% line | `__tests__/integration/` | Constitution VIII |
| 15.4 | E2E tests for key flows (sign-in, import, assign, call popup, export, presence) | `__tests__/e2e/` | Constitution VIII |
| 15.5 | WCAG AA audit and fixes (ARIA labels, contrast, keyboard nav) | All component files | FR-061 |
| 15.6 | Edge case: auto-absent during active call popup | CallPopup + call-logs route | Edge case |
| 15.7 | Edge case: concurrent assignment conflict (last write wins) | Assignment route | Edge case |
| 15.8 | Edge case: interrupted import (partial batch flagging) | Import route | Edge case |
| 15.9 | Edge case: deactivation of present worker (force session end) | User PATCH route | Edge case |
| 15.10 | Edge case: 24-hour window expiry mid-call | CallPopup + business query | Edge case |
| 15.11 | Empty state views for all grid/list pages | All page files | Edge case |
| 15.12 | Performance optimization: query indexes, pagination, prefetching | Models + hooks | SC-003, SC-013 |
| 15.13 | ESLint zero errors, tsc --noEmit pass | — | Constitution VIII |

**Exit Criteria**: All coverage targets met, WCAG AA compliant, all edge cases handled, 50 concurrent users supported.

---

## Phase Dependency Graph

```
Phase 1 (Foundation)
  ├── Phase 2 (Core Data & Import)
  │     ├── Phase 3 (Assignment & Users)
  │     │     ├── Phase 4 (Presence & Sessions)
  │     │     │     └── Phase 5 (Call Logging)
  │     │     │           └── Phase 7 (Analytics & Audit)
  │     │     │                 ├── Phase 13 (Performance UI)
  │     │     │                 └── Phase 14 (Audit UI)
  │     │     └── Phase 12 (Import/Export/Assign UI) [also depends Phase 10]
  │     └── Phase 6 (Comments, Notes, Export)
  ├── Phase 8 (Design System)
  │     └── Phase 9 (Layout & Navigation)
  │           └── Phase 10 (Business Grid & Detail)
  │                 └── Phase 11 (Call Popup UI) [also depends Phase 5]
  └── Phase 15 (Testing & Polish) [depends ALL]
```

**Parallelisation opportunities**:
- Phases 2–7 (backend) can run in parallel with Phases 8–9 (frontend design system)
- Phase 6 can run in parallel with Phases 3–5
- Phases 13 and 14 can run in parallel

---

## Generated Artifacts

| Artifact | Path | Phase |
|----------|------|-------|
| Implementation Plan | `specs/001-biztrack-crm-platform/plan.md` | — |
| Research | `specs/001-biztrack-crm-platform/research.md` | 0 |
| Data Model | `specs/001-biztrack-crm-platform/data-model.md` | 1 |
| Quickstart | `specs/001-biztrack-crm-platform/quickstart.md` | 1 |
| Auth Contract | `specs/001-biztrack-crm-platform/contracts/auth.md` | 1 |
| Businesses Contract | `specs/001-biztrack-crm-platform/contracts/businesses.md` | 1 |
| Users Contract | `specs/001-biztrack-crm-platform/contracts/users.md` | 1 |
| Call Logs Contract | `specs/001-biztrack-crm-platform/contracts/call-logs.md` | 1 |
| Assignments Contract | `specs/001-biztrack-crm-platform/contracts/assignments.md` | 1 |
| Import/Export Contract | `specs/001-biztrack-crm-platform/contracts/import-export.md` | 1 |
| Sessions Contract | `specs/001-biztrack-crm-platform/contracts/sessions.md` | 1 |
| Comments/Notes Contract | `specs/001-biztrack-crm-platform/contracts/comments-notes.md` | 1 |
| Analytics Contract | `specs/001-biztrack-crm-platform/contracts/analytics.md` | 1 |
| Audit Contract | `specs/001-biztrack-crm-platform/contracts/audit.md` | 1 |
| Agent Context | `.github/agents/copilot-instructions.md` | 1 |
