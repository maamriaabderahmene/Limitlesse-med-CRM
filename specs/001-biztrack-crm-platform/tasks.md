# Tasks: BizTrack CRM — Enterprise Lead Management Platform

**Input**: Design documents from `/specs/001-biztrack-crm-platform/`
**Prerequisites**: plan.md ✅, spec.md ✅, research.md ✅, data-model.md ✅, contracts/ ✅, quickstart.md ✅

**Tests**: Tests are included per Phase 15 of the implementation plan (Jest + Testing Library, Playwright). Test tasks appear within their relevant user story phases and in the final polish phase.

**Organization**: Tasks are grouped by user story to enable independent implementation and testing of each story. Backend and frontend phases are interleaved following the plan's dependency graph.

## Format: `[ID] [P?] [Story?] Description`

- **[P]**: Can run in parallel (different files, no dependencies on incomplete tasks)
- **[Story]**: Which user story this task belongs to (e.g., US1, US6, US8)
- Exact file paths included in every task description

## Path Conventions

- **Project root**: `biztrack/` (Next.js 14 App Router monolith)
- **API routes**: `app/api/`
- **Pages**: `app/(auth)/`, `app/(dashboard)/`
- **Components**: `components/atoms/`, `components/molecules/`, `components/organisms/`, `components/templates/`
- **Models**: `models/`
- **Utilities**: `lib/`, `lib/utils/`, `lib/validators/`
- **Hooks**: `hooks/`
- **Stores**: `store/`
- **Tests**: `__tests__/unit/`, `__tests__/integration/`, `__tests__/e2e/`

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Project scaffolding — Next.js 14, TypeScript, Tailwind, MongoDB, tooling config, environment setup.

- [x] T001 Initialize Next.js 14 App Router project with TypeScript, ESLint, and Tailwind CSS 3 in `package.json`, `tsconfig.json`, `next.config.js`, `tailwind.config.ts`
- [x] T002 Configure environment variables in `.env.example` (MONGODB_URI, NEXTAUTH_SECRET, NEXTAUTH_URL, CRON_SECRET)
- [ ] T003 [P] Configure Jest + Testing Library in `jest.config.ts` with path aliases and TypeScript transform
- [ ] T004 [P] Configure Playwright in `playwright.config.ts` with base URL and browser settings
- [x] T005 [P] Set up shadcn/ui and design token configuration in `tailwind.config.ts` and `app/globals.css` (colour palette, typography scale, 4px spacing grid, shadows, radii, z-index scale 0–70)

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Core infrastructure that MUST be complete before ANY user story can be implemented — database, auth, models, validators, utilities.

**⚠️ CRITICAL**: No user story work can begin until this phase is complete.

### Database & Connection

- [x] T006 Create singleton MongoDB connection with Mongoose 8 in `lib/db.ts` (cached connection for serverless/hot-reload)
- [x] T007 [P] Create shared TypeScript types and interfaces in `types/index.ts` (User, Business, CallLog, Comment, Note, Assignment, AuditLog, Session, ImportBatch, Role enum, Status enum, all sub-schemas)

### Mongoose Models (9 collections)

- [x] T008 [P] Create User model with indexes (email unique, userId unique, role+isActive compound) in `models/User.ts`
- [x] T009 [P] Create Business model with indexes (phoneNumber+wilayaCode compound unique, assignedTo+status, wilayaCode, status, text index on businessName+phoneNumber) in `models/Business.ts`
- [x] T010 [P] Create CallLog model with indexes (businessId+createdAt, calledBy+sessionId, calledBy+createdAt) and outcome sub-schema in `models/CallLog.ts`
- [x] T011 [P] Create Comment model with index (businessId+createdAt) in `models/Comment.ts`
- [x] T012 [P] Create Note model with index (businessId+createdAt) in `models/Note.ts`
- [x] T013 [P] Create Assignment model with indexes (assignedTo, createdAt) in `models/Assignment.ts`
- [x] T014 [P] Create AuditLog model (IMMUTABLE — no update/delete methods) with indexes (createdAt, actorId+action, targetType+targetId) in `models/AuditLog.ts`
- [x] T015 [P] Create Session model with indexes (userId+isPresent, lastActionAt, userId+startedAt) in `models/Session.ts`
- [x] T016 [P] Create ImportBatch model with indexes (batchId unique, wilayaCode+createdAt) in `models/ImportBatch.ts`

### Core Utilities

- [x] T017 [P] Create ID generation utility (genBizId, genUserId, genCallId, genBatchId using nanoid 8-char with prefixes BIZ-, USR-, CALL-, IMP-) in `lib/utils/idGen.ts`
- [x] T018 [P] Create unified API response helpers (success envelope, error envelope, paginated response) in `lib/utils/apiResponse.ts`
- [x] T019 [P] Create role guard middleware utility (ADMIN, CC, COMMERCIAL role checks) in `lib/utils/roleGuard.ts`
- [x] T020 [P] Create Algeria 58 wilayas reference data (code, name, mapping) in `lib/utils/wilayas.ts`
- [x] T021 [P] Create date utility wrappers (date-fns for formatting, diffing, timezone) in `lib/utils/dates.ts`
- [x] T022 [P] Create audit log utility function `createAuditLog()` in `lib/audit.ts` (actorId, action enum, targetType, targetId, payload, ip)

### Zod Validation Schemas

- [x] T023 [P] Create common Zod schemas (pagination, objectId, dateRange, wilayaCode) in `lib/validators/common.ts`
- [x] T024 [P] Create auth Zod schemas (login, createUser, updateUser) in `lib/validators/auth.ts`
- [x] T025 [P] Create business Zod schemas (create, update, query filters with 18 params) in `lib/validators/business.ts`
- [x] T026 [P] Create call log Zod schema with superRefine conditional validation (didRespond→noResponseReason→businessExistence→activityMatch→interest→leadScore) in `lib/validators/callLog.ts`
- [x] T027 [P] Create import Zod schemas (row validation, wilaya selection) in `lib/validators/import.ts`
- [x] T028 [P] Create assignment Zod schemas (bulk assign, businessIds array) in `lib/validators/assignment.ts`

### Authentication

- [x] T029 Configure NextAuth.js v5 with Credentials provider, JWT strategy (15-min lifetime), JWT callback (enrich with userId, role, wilayaScope, isActive), session callback in `lib/auth.ts`
- [x] T030 Create NextAuth route handler in `app/api/auth/[...nextauth]/route.ts`
- [x] T031 Create route protection middleware with role-based ACL map (ADMIN-only routes, ALL authenticated routes, public routes) in `middleware.ts`

### State Management & Query Infrastructure

- [x] T032 [P] Create TanStack Query key factory with QK namespace (businesses, callLogs, users, sessions, analytics, audit, comments, notes, assignments, import) in `lib/queryKeys.ts`
- [x] T033 [P] Create TanStack Query provider wrapper component in `components/Providers.tsx`

### Seed Script

- [x] T034 Create admin seed script (admin@biztrack.com / BizTrack2026!, bcrypt 12 rounds) in `scripts/seed-admin.ts`

**Checkpoint**: `npm run dev` boots, admin can sign in, MongoDB connects, `tsc --noEmit` passes. Foundation ready — user story implementation can now begin.

---

## Phase 3: User Story 6 — User Authentication and Role-Based Access (Priority: P1)

**Goal**: Users sign in with email/password, system enforces role-based access (ADMIN/CC/COMMERCIAL).

**Independent Test**: Sign in with valid credentials → dashboard access. Access Admin-only route as CC → denied.

### Implementation

- [ ] T035 [US6] Create AuthLayout template (split layout, animated background, frosted-glass card) in `components/templates/AuthLayout.tsx`
- [ ] T036 [US6] Create sign-in page with email/password form, generic error messages, and redirect logic in `app/(auth)/signin/page.tsx`
- [x] T037 [US6] Implement lastActionAt update on every authenticated API call in middleware for inactivity tracking in `middleware.ts`

**Checkpoint**: Users can sign in, role-based route protection enforced, generic auth error messages.

---

## Phase 4: User Story 1 — Admin Imports Business Data from Excel (Priority: P1) 🎯 MVP

**Goal**: Admin uploads Excel file for a selected wilaya, system validates/deduplicates/imports, and displays import report.

**Independent Test**: Upload sample Excel → records appear in DB, duplicates rejected, import report shows correct counts.

### Implementation

- [x] T038 [US1] Implement POST /api/import — Excel upload with FormData, SheetJS parsing, column mapping (title→businessName, phone→phoneNumber, totalScore→googleRating, address→fullAddress, category→categories), 10MB limit, MIME whitelist in `app/api/import/route.ts`
- [x] T039 [US1] Implement per-row Zod validation (require phoneNumber+businessName), googleRating clamping (1–5), categories truncation (max 10), BIZ-ID generation, deduplication by (phoneNumber, wilayaCode) in `app/api/import/route.ts`
- [x] T040 [US1] Implement bulk insert with insertMany (ordered: false), ImportBatch document creation, audit log (IMPORT), and import report response in `app/api/import/route.ts`
- [x] T041 [P] [US1] Implement GET /api/import/template — download Excel template with headers (title, phone, totalScore, address, category) in `app/api/import/template/route.ts`
- [ ] T042 [P] [US1] Create useImport TanStack Query hook (upload mutation, batch queries) in `hooks/useImport.ts`

**Checkpoint**: Admin can upload Excel, records imported with dedup, import report returned.

---

## Phase 5: User Story 8 — Admin and Workers Browse the Business Data Grid (Priority: P1)

**Goal**: Paginated, filterable, sortable business data grid with search, status badges, bulk selection, and mobile card view.

**Independent Test**: Load grid with sample data, apply filters (wilaya+status), search by phone, sort by rating, verify results. Mobile viewport → card view.

### Backend

- [x] T043 [US8] Implement GET /api/businesses — paginated list with 18 query params (wilayaCode, status, assignedTo, category, ratingMin, ratingMax, search, sortBy, sortOrder, page, limit, district, hasCallLogs, dateFrom, dateTo, importBatchId, leadScoreMin, leadScoreMax), data visibility rules (ADMIN sees all, CC/COM see only assigned, presence gate) in `app/api/businesses/route.ts`
- [x] T044 [US8] Implement GET /api/businesses/[id] — single business detail with populated assignedTo and import batch info in `app/api/businesses/[id]/route.ts`
- [x] T045 [P] [US8] Implement PATCH /api/businesses/[id] — status transitions (ADMIN only: UNTREATED→IN_PROGRESS→TREATED→ARCHIVED, reset to UNTREATED), audit log in `app/api/businesses/[id]/route.ts`
- [x] T046 [P] [US8] Create useBusinesses TanStack Query hook (list with filters, detail, status mutation, prefetch on hover) in `hooks/useBusinesses.ts`

**Checkpoint**: Business CRUD API works, visibility rules enforced, hooks ready.

---

## Phase 6: User Story 2 — Admin Assigns Businesses to Workers (Priority: P1)

**Goal**: Admin selects business rows, picks a worker, bulk-assigns. Workers see only assigned records. CC treated records disappear after 24h. Commercial records persist forever.

**Independent Test**: Select businesses → assign to CC worker → log in as worker → only assigned records visible. After 24h treated, records hidden for CC.

### Backend

- [x] T047 [US2] Implement POST /api/users — create worker (name, email, password bcrypt 12 rounds, role CC/COMMERCIAL, wilayaScope, audit log USER_CREATE) in `app/api/users/route.ts`
- [x] T048 [US2] Implement GET /api/users — list workers with presence status and stats in `app/api/users/route.ts`
- [x] T049 [P] [US2] Implement GET /api/users/[id] — worker detail with performance stats in `app/api/users/[id]/route.ts`
- [x] T050 [P] [US2] Implement PATCH /api/users/[id] — edit fields, deactivate (if present: force session end), audit log USER_UPDATE/USER_DEACTIVATE in `app/api/users/[id]/route.ts`
- [x] T051 [US2] Implement POST /api/assignments — bulk assign businessIds to worker (update assignedTo, assignedRole, assignedAt, assignedBy on each business; reject if target user inactive HTTP 422; create Assignment record; audit log ASSIGN) in `app/api/assignments/route.ts`
- [x] T052 [P] [US2] Implement GET /api/assignments — assignment history with assigner, assignee, timestamp, business count in `app/api/assignments/route.ts`
- [x] T053 [US2] Implement 24-hour CC treated record filtering (server-side query: exclude where assignedRole=CC AND treatedAt + 24h < now) in `app/api/businesses/route.ts`
- [x] T054 [US2] Implement Commercial permanent record persistence (no time-based filtering for COMMERCIAL role) in `app/api/businesses/route.ts`
- [x] T055 [P] [US2] Create useUsers and useAssignments TanStack Query hooks in `hooks/useUsers.ts` and `hooks/useAssignments.ts`

**Checkpoint**: Admin creates workers, bulk-assigns businesses, workers see only assigned data, CC 24h rule works.

---

## Phase 7: User Story 5 — Worker Marks Presence and Starts a Session (Priority: P2)

**Goal**: Workers press "Present" to start session, green indicator + live timer, auto-absent after 10min inactivity. Must be present to see data.

**Independent Test**: Press Present → timer starts → no actions for 10+ min → auto-absent triggers. While present: data visible. After absent: data hidden.

### Backend

- [x] T056 [US5] Implement POST /api/auth/presence — CLOCK_IN (create Session doc, set user.isPresent=true, user.currentSessionId, audit log SESSION_START) and CLOCK_OUT (end session with autoEnded=false, set user.isPresent=false, audit log SESSION_END) in `app/api/auth/presence/route.ts`
- [x] T057 [US5] Implement POST /api/cron/presence — find sessions where isPresent=true AND lastActionAt < now-10min, auto-end each (autoEnded=true), set user.isPresent=false, audit log per user, cron secret header validation in `app/api/cron/presence/route.ts`
- [x] T058 [P] [US5] Implement GET /api/sessions — list sessions with userId filter, date range, pagination in `app/api/sessions/route.ts`
- [x] T059 [US5] Implement presence gate — business queries return empty with message "No data available — press Present to start your session" when worker isPresent=false in `app/api/businesses/route.ts`
- [ ] T060 [P] [US5] Create useSessions TanStack Query hook in `hooks/useSessions.ts`
- [x] T061 [P] [US5] Create usePresenceStore Zustand store (isPresent, sessionStartedAt, currentSessionId) in `store/usePresenceStore.ts`

**Checkpoint**: Presence toggle works, sessions tracked, auto-absent triggers within 12min, data gated by presence.

---

## Phase 8: User Story 3 — Worker Logs a Call via the Call Popup (Priority: P1)

**Goal**: Mandatory non-dismissable call popup with 5-step decision tree, Zod validation, atomic server-side cascade on submit.

**Independent Test**: Trigger popup → complete all steps → submit → call log recorded, business status updated, session counters incremented, audit log created.

### Backend

- [x] T062 [US3] Implement POST /api/call-logs — atomic cascade: insert callLog → update business.treatmentStatus → update business.status (UNTREATED→IN_PROGRESS on first call) → update business.leadScore + lastCallAt → increment session.callsLogged → push to session.recordsTreated → update user.lastActionAt → insert auditLog (CALL_LOG). Edge case: auto-start session if worker not present in `app/api/call-logs/route.ts`
- [x] T063 [P] [US3] Implement GET /api/call-logs — list call logs with businessId filter, calledBy filter, sessionId filter, date range, pagination in `app/api/call-logs/route.ts`
- [x] T064 [P] [US3] Create useCallLogs TanStack Query hook (list, submit mutation with optimistic updates) in `hooks/useCallLogs.ts`

**Checkpoint**: All 5 decision tree paths validated, cascade completes atomically, audit log created.

---

## Phase 9: User Story 9 — User Views Business Details (Priority: P2)

**Goal**: Business detail page with split layout (metadata left, activity tabs right: Call History, Comments, Notes).

**Independent Test**: Navigate to business with calls/comments/notes → all tabs display correctly, metadata accurate. Mobile: click-to-call.

### Backend

- [x] T065 [US9] Implement GET /api/businesses/[id]/comments — list comments for business (threaded, paginated) and POST for adding comments (audit log COMMENT_CREATE) in `app/api/businesses/[id]/comments/route.ts`
- [x] T066 [US9] Implement GET/POST/PATCH/DELETE /api/businesses/[id]/notes — full CRUD for notes (title, body, colour, audit logs NOTE_CREATE/NOTE_UPDATE/NOTE_DELETE) in `app/api/businesses/[id]/notes/route.ts`
- [ ] T067 [P] [US9] Create useComments and useNotes TanStack Query hooks in `hooks/useComments.ts` and `hooks/useNotes.ts`

**Checkpoint**: Comments and notes CRUD works via API with audit logging.

---

## Phase 10: User Story 4 — Admin Views the Performance Dashboard (Priority: P2)

**Goal**: Dashboard with KPI cards, time range selector, calls/worker/day bar chart, outcome/interest donut charts, top workers ranking.

**Independent Test**: Sample call/session data exists → dashboard KPIs, charts, rankings display correct values for selected time range.

### Backend

- [x] T068 [US4] Implement GET /api/analytics — MongoDB aggregation pipeline for KPI summary (totalBusinesses, treated, untreated, inProgress, activeWorkers), calls per worker per day, outcome distribution, interest distribution, top workers ranked by treated count with avg lead score, with time range filter (today, thisWeek, thisMonth, custom dateRange) in `app/api/analytics/route.ts`
- [x] T069 [P] [US4] Create useAnalytics TanStack Query hook (dashboard data with time range param) in `hooks/useAnalytics.ts`

**Checkpoint**: Dashboard API returns correct aggregated KPIs for all time ranges.

---

## Phase 11: User Story 10 — Admin Views and Filters the Audit Log (Priority: P3)

**Goal**: Immutable audit log in full-screen data grid with actor, action, target, timestamp columns, filters, and expandable JSON viewer.

**Independent Test**: Perform actions (import, assign, call) → audit log shows each action with correct actor, target, timestamp, payload.

### Backend

- [x] T070 [US10] Implement GET /api/audit — paginated audit log with filters (actorId, action type enum, targetType, dateRange), sorted by createdAt desc, ADMIN only in `app/api/audit/route.ts`
- [x] T071 [P] [US10] Create useAudit TanStack Query hook (list with filters, pagination) in `hooks/useAudit.ts`

**Checkpoint**: Audit log API returns filtered, paginated results. Immutability enforced (no PUT/PATCH/DELETE).

---

## Phase 12: User Story 11 — Admin Exports Business Data to Excel (Priority: P3)

**Goal**: Export filtered business data as .xlsx with field selection. Import template downloadable.

**Independent Test**: Apply filters → export dialog → select fields → download → Excel contents match filtered data.

### Backend

- [x] T072 [US11] Implement POST /api/export — Excel generation with ExcelJS (accept fields[] array and current filter params, stream .xlsx response with styled headers) and audit log (EXPORT) in `app/api/export/route.ts`
- [ ] T073 [P] [US11] Create useExport TanStack Query hook (export mutation, template download) in `hooks/useExport.ts`

**Checkpoint**: Export generates correct Excel files matching applied filters and selected fields.

---

## Phase 13: Design System & Atom Components

**Purpose**: Build foundational UI component library independent of backend. Can run in parallel with Phases 4–12.

### Design Tokens

- [x] T074 Finalize design tokens in `tailwind.config.ts` and `app/globals.css` — colour palette (status-untreated amber, status-in-progress blue, status-treated green, status-archived gray), typography scale, 4px spacing grid, shadow levels, border radii, z-index scale (base 0, dropdown 10, sticky 20, fixed 30, modal-backdrop 40, modal 50, call-popup 60, toast 70)

### Atoms

- [ ] T075 [P] Create Button atom (variants: primary, secondary, destructive, ghost, outline; sizes: sm, md, lg; loading state with Spinner) in `components/atoms/Button.tsx`
- [ ] T076 [P] Create Input atom (text, email, password, number variants; error/disabled states; label integration) in `components/atoms/Input.tsx`
- [ ] T077 [P] Create Badge atom (generic) and StatusBadge atom (colour-mapped: UNTREATED=amber, IN_PROGRESS=blue, TREATED=green, ARCHIVED=gray) in `components/atoms/Badge.tsx` and `components/atoms/StatusBadge.tsx`
- [ ] T078 [P] Create Avatar atom (image/initials fallback, sizes sm/md/lg) in `components/atoms/Avatar.tsx`
- [ ] T079 [P] Create Select atom (options, placeholder, error state) in `components/atoms/Select.tsx`
- [ ] T080 [P] Create Checkbox atom (checked, indeterminate, disabled states) in `components/atoms/Checkbox.tsx`
- [ ] T081 [P] Create Spinner atom (sizes sm/md/lg, colour variants) in `components/atoms/Spinner.tsx`

### Molecules

- [ ] T082 [P] Create SearchInput molecule (debounced 300ms, clear button, search icon) in `components/molecules/SearchInput.tsx`
- [ ] T083 [P] Create FilterChip molecule (label, removable, active state) in `components/molecules/FilterChip.tsx`
- [ ] T084 [P] Create StatCard molecule (title, value, trend indicator, icon) in `components/molecules/StatCard.tsx`
- [ ] T085 [P] Create WorkerCard molecule (avatar, name, role badge, presence indicator, session timer, daily stats) in `components/molecules/WorkerCard.tsx`
- [ ] T086 [P] Create FormField molecule (label, input, error message, required indicator) in `components/molecules/FormField.tsx`
- [ ] T087 [P] Create ConfirmDialog molecule (title, message, confirm/cancel buttons, destructive variant) in `components/molecules/ConfirmDialog.tsx`
- [ ] T088 [P] Create EmptyState molecule (icon, title, description, action button) in `components/molecules/EmptyState.tsx`
- [ ] T089 [P] Create FileUpload molecule (drag-and-drop, file type filter, size limit display, progress) in `components/molecules/FileUpload.tsx`

### Zustand Stores

- [x] T090 [P] Create useGridStore Zustand store (selectedBusinessIds: Set, gridView: 'grid'|'card') in `store/useGridStore.ts`
- [x] T091 [P] Create useModalStore Zustand store (callPopupOpen, assignModalOpen, importWizardOpen, exportDialogOpen, activeBusinessId) in `store/useModalStore.ts`
- [x] T092 [P] Create useSidebarStore Zustand store (collapsed: boolean) in `store/useSidebarStore.ts`

**Checkpoint**: All atoms and molecules render correctly, are accessible, and responsive.

---

## Phase 14: User Story 12 — Responsive Navigation Across Devices (Priority: P2)

**Goal**: Fixed navbar (breadcrumbs, present button, session timer, profile dropdown), fixed sidebar (role-conditional menu), mobile hamburger + bottom nav.

**Independent Test**: Desktop: navbar + sidebar render. Mobile: hamburger menu + bottom nav. Different roles see different menu items.

### Layout & Navigation

- [ ] T093 [US12] Create DashboardLayout template (navbar + sidebar slots, content area, responsive breakpoints) in `components/templates/DashboardLayout.tsx`
- [ ] T094 [US12] Create Navbar organism (breadcrumbs, Present/Absent button, SessionTimer, profile dropdown with sign-out) in `components/organisms/Navbar.tsx`
- [ ] T095 [US12] Create SessionTimer organism (live HH:MM display with setInterval(1000), green pulsing dot CSS animation, reads from usePresenceStore) in `components/organisms/SessionTimer.tsx`
- [ ] T096 [US12] Create Sidebar organism (role-conditional menu items — ADMIN sees all, CC/COM see subset; collapse toggle 260px↔64px; active route highlighting) in `components/organisms/Sidebar.tsx`
- [ ] T097 [US12] Create mobile hamburger menu and BottomNav organism (bottom navigation bar below 768px) in `components/organisms/BottomNav.tsx`
- [x] T098 [US12] Wire DashboardLayout into dashboard route group in `app/(dashboard)/layout.tsx`
- [ ] T099 [P] [US12] Create TanStack Router search params integration for URL-based filter persistence with Zod validation in `lib/searchParams.ts`

**Checkpoint**: App shell renders on desktop and mobile, role-based menu items work, session timer displays.

---

## Phase 15: User Story 8 (UI) — Business Grid & Detail Pages

**Purpose**: AG Grid integration, filter panel, card view, detail page with activity tabs. Depends on Phase 13 (atoms/molecules), Phase 14 (layout), Phase 5 (business API).

### Grid & List

- [ ] T100 [US8] Create BusinessDataGrid organism with AG Grid Community — column definitions (Select, BIZ ID, Business Name, Phone, Category, District, Wilaya, Rating, Status badge, Assigned To, Lead Score, Last Call, Actions), row selection, pagination in `components/organisms/BusinessDataGrid.tsx`
- [ ] T101 [US8] Create FilterPanel organism — drawer with 12+ filter types (wilaya multi-select, category, status checkboxes, rating range slider, assignment status, date range pickers, lead score range, district, search), connected to URL search params in `components/organisms/FilterPanel.tsx`
- [ ] T102 [US8] Create BusinessCardList organism — mobile card list view for viewports below 768px, sharing data and selection state with grid via useGridStore in `components/organisms/BusinessCardList.tsx`
- [x] T103 [US8] Create Businesses list page (grid header bar with search, filter toggle, import/export/assign action buttons; grid/card responsive toggle; pagination controls) in `app/(dashboard)/businesses/page.tsx`
- [ ] T104 [P] [US8] Create Treated and Untreated shortcut pages (pre-filtered business views) in `app/(dashboard)/treated/page.tsx` and `app/(dashboard)/untreated/page.tsx`

### Detail Page

- [ ] T105 [US8] Create business detail page — split layout: left panel (business name, phone, address, wilaya, district, categories, Google rating, assignment info, treatment status, StatusBadge); right panel (tabbed: Call History, Comments, Notes) in `app/(dashboard)/businesses/[id]/page.tsx`
- [ ] T106 [US8] Implement Call History tab — chronological timeline component showing date, outcome, interest level, lead score, operator name for each call in `app/(dashboard)/businesses/[id]/page.tsx`
- [ ] T107 [US8] Implement Comments tab — threaded comment list with add comment form in `app/(dashboard)/businesses/[id]/page.tsx`
- [ ] T108 [US8] Implement Notes tab — notes board with create/edit/delete, colour tokens in `app/(dashboard)/businesses/[id]/page.tsx`
- [ ] T109 [P] [US8] Implement click-to-call on mobile (tel: link on phone number) in `app/(dashboard)/businesses/[id]/page.tsx`
- [ ] T110 [P] [US8] Implement empty state handling for grid (no data), detail tabs (no calls/comments/notes), and filter results (no matches) using EmptyState molecule

**Checkpoint**: Grid loads correctly, search/filter/pagination work, mobile card view renders, detail page with all tabs functional.

---

## Phase 16: User Story 3 (UI) — Call Popup

**Purpose**: Mandatory non-dismissable call popup wizard modal. Depends on Phase 8 (call log API), Phase 15 (business grid for triggering).

- [x] T111 [US3] Create CallPopup organism — React Portal at z-index 60, non-dismissable (X button hidden until after submission), 5-step wizard layout in `components/organisms/CallPopup.tsx`
- [x] T112 [US3] Implement Step 1: didRespond (Yes/No radio buttons) in `components/organisms/CallPopup.tsx`
- [x] T113 [US3] Implement Step 2a: noResponseReason (OUT_OF_COVERAGE, NOT_RESPONDING, HUNG_UP, OTHER) with conditional otherReasonNote field (min 10 chars) when OTHER selected in `components/organisms/CallPopup.tsx`
- [x] T114 [US3] Implement Step 2b: businessExistence (EXISTS, WRONG_NUMBER, WRONG_BUSINESS) with conditional wrongNote field (min 10 chars) for WRONG_* in `components/organisms/CallPopup.tsx`
- [x] T115 [US3] Implement Step 3/3b: activityMatch (SAME_ACTIVITY, DIFFERENT_ACTIVITY) and conditional interest field when SAME_ACTIVITY in `components/organisms/CallPopup.tsx`
- [x] T116 [US3] Implement Step 4: leadScore (1–10 input, required when businessExistence=EXISTS) in `components/organisms/CallPopup.tsx`
- [x] T117 [US3] Implement Step 5: general note (optional free text, max 2000 chars) and submit button in `components/organisms/CallPopup.tsx`
- [x] T118 [US3] Integrate Zod schema with React Hook Form (@hookform/resolvers/zod), disable submit until complete conditional path passes validation in `components/organisms/CallPopup.tsx`
- [x] T119 [US3] Implement mobile bottom sheet drawer rendering below 768px in `components/organisms/CallPopup.tsx`
- [x] T120 [US3] Connect CallPopup to useCallLogs mutation hook — on success: close popup, invalidate business queries, show success toast in `components/organisms/CallPopup.tsx`

**Checkpoint**: All 5 decision tree paths work, popup cannot be dismissed, submit creates call log + cascade, mobile bottom sheet renders.

---

## Phase 17: User Story 1 (UI) — Import/Export & Assignment UI

**Purpose**: Import wizard, export dialog, assignment modal. Depends on Phase 4 (import API), Phase 6 (assignment API), Phase 15 (grid for triggering).

- [x] T121 [US1] Create ImportWizard organism — Step 1: wilaya select; Step 2: file upload (drag-drop, 10MB limit, .xlsx/.xls filter); Step 3: progress bar; Step 4: import report modal (imported/skipped/duplicate/error counts, per-row error list) in `components/organisms/ImportWizard.tsx`
- [x] T122 [US11] Create ExportDialog organism — field selection checkboxes, current filter scope preview, format confirmation, download trigger in `components/organisms/ExportDialog.tsx`
- [x] T123 [US2] Create AssignModal organism — worker picker (search, filter by role CC/COM), selected businesses count, bulk confirm button, loading state in `components/organisms/AssignModal.tsx`

**Checkpoint**: Full import→report, export→download, assign→worker-sees-data flows work end-to-end.

---

## Phase 18: User Story 7 — Admin Manages Users (Priority: P2)

**Goal**: Worker/Commercial management pages with presence, timers, stats, create/edit/deactivate.

**Independent Test**: Create CC user scoped to 2 wilayas → user can log in → deactivate → user cannot sign in.

- [x] T124 [US7] Create Workers list page (WorkerCard grid, search bar, status filter, create user button) in `app/(dashboard)/workers/page.tsx`
- [ ] T125 [US7] Create Worker detail page (date range picker, stats cards: calls/treated/avg lead score/session hours, session history table, assigned businesses grid) in `app/(dashboard)/workers/[id]/page.tsx`
- [x] T126 [US7] Create Commercials list page and detail page (same layout as workers, persistent records) in `app/(dashboard)/commercials/page.tsx` and `app/(dashboard)/commercials/[id]/page.tsx`
- [ ] T127 [US7] Create/edit user modal form (name, email, password, role select, wilaya scope multi-select, active toggle) integrated with useUsers hook

**Checkpoint**: Admin can create/edit/deactivate workers, view worker cards with presence/stats.

---

## Phase 19: User Story 4 (UI) — Performance Dashboard

**Purpose**: KPI cards, charts, time range picker, top workers table. Depends on Phase 10 (analytics API).

- [x] T128 [US4] Create Performance dashboard page with KPI cards (Total Businesses, Treated, Untreated, In Progress, Active Workers) using StatCard molecules in `app/(dashboard)/performance/page.tsx`
- [ ] T129 [US4] Create PerformanceCharts organism — recharts bar chart (calls per worker per day) and donut charts (outcome distribution, interest distribution) in `components/organisms/PerformanceCharts.tsx`
- [ ] T130 [P] [US4] Create TimeRangePicker molecule (Today, This Week, This Month, Custom date range) in `components/molecules/TimeRangePicker.tsx`
- [x] T131 [US4] Create top workers table (ranked by treated count, avg lead score column) in `app/(dashboard)/performance/page.tsx`

**Checkpoint**: Dashboard loads <3s, charts display correct data for selected time range.

---

## Phase 20: User Story 10 (UI) — Audit Log Viewer

**Purpose**: Full-screen audit log data grid with filters and JSON payload viewer. Depends on Phase 11 (audit API).

- [ ] T132 [US10] Create AuditLogGrid organism — full-screen AG Grid with columns (Actor, Action, Target, Timestamp), filters (actor search, action type dropdown, date range) in `components/organisms/AuditLogGrid.tsx`
- [ ] T133 [US10] Implement expandable JSON payload viewer for each audit entry row in `components/organisms/AuditLogGrid.tsx`
- [x] T134 [US10] Create Audit log page wiring AuditLogGrid with useAudit hook in `app/(dashboard)/audit/page.tsx`

**Checkpoint**: Audit log shows all tracked actions, filters work, JSON payloads expandable.

---

## Phase 21: Settings Page

- [x] T135 Create Settings page (profile view, password change form — bcrypt 12 rounds on server, ADMIN-only system settings placeholder) in `app/(dashboard)/settings/page.tsx`

---

## Phase 22: Polish & Cross-Cutting Concerns

**Purpose**: Testing coverage, accessibility, edge cases, performance. Depends on ALL previous phases.

### Unit Tests (80% coverage target)

- [ ] T136 [P] Unit tests for import validation, deduplication, ID generation in `__tests__/unit/import.test.ts`
- [ ] T137 [P] Unit tests for call log conditional validation (all 5 Zod superRefine paths) in `__tests__/unit/callLog.test.ts`
- [ ] T138 [P] Unit tests for assignment validation, wilaya scoping, deactivation logic in `__tests__/unit/assignment.test.ts`
- [ ] T139 [P] Unit tests for presence clock in/out, auto-absent logic, session finalization in `__tests__/unit/presence.test.ts`
- [ ] T140 [P] Unit tests for role guard middleware, API response helpers, ID generation in `__tests__/unit/utils.test.ts`

### Component Tests (70% coverage target)

- [ ] T141 [P] Component tests for atoms (Button, Input, Badge, StatusBadge, Select, Checkbox, Spinner) in `__tests__/unit/components/atoms.test.tsx`
- [ ] T142 [P] Component tests for molecules (SearchInput debounce, FilterChip, StatCard, WorkerCard, FormField, ConfirmDialog, EmptyState, FileUpload) in `__tests__/unit/components/molecules.test.tsx`
- [ ] T143 [P] Component tests for CallPopup wizard (step progression, validation blocking, mobile rendering) in `__tests__/unit/components/CallPopup.test.tsx`

### Integration Tests (75% coverage target)

- [ ] T144 [P] Integration tests for import pipeline (upload → parse → validate → dedup → insert → report) in `__tests__/integration/import.test.ts`
- [ ] T145 [P] Integration tests for call log cascade (insert → status update → session increment → audit) in `__tests__/integration/callLog.test.ts`
- [ ] T146 [P] Integration tests for assignment flow (assign → visibility check → 24h CC rule → Commercial persistence) in `__tests__/integration/assignment.test.ts`

### E2E Tests (Playwright — key flows)

- [ ] T147 [P] E2E test: sign-in flow (valid credentials, invalid credentials, role redirect) in `__tests__/e2e/auth.spec.ts`
- [ ] T148 [P] E2E test: import flow (upload Excel, view report, verify records in grid) in `__tests__/e2e/import.spec.ts`
- [ ] T149 [P] E2E test: assignment flow (select businesses, assign to worker, verify worker sees records) in `__tests__/e2e/assignment.spec.ts`
- [ ] T150 [P] E2E test: call popup full flow (all 5 decision paths, validation blocking, mobile bottom sheet) in `__tests__/e2e/callPopup.spec.ts`
- [ ] T151 [P] E2E test: presence flow (clock in, timer display, clock out, auto-absent) in `__tests__/e2e/presence.spec.ts`
- [ ] T152 [P] E2E test: export flow (apply filters, select fields, download, verify contents) in `__tests__/e2e/export.spec.ts`

### Edge Cases

- [x] T153 Handle auto-absent during active call popup — popup remains functional, auto-start new session on submit in `app/api/call-logs/route.ts` and `components/organisms/CallPopup.tsx`
- [x] T154 [P] Handle concurrent assignment conflict — last write wins, both assignment events recorded in `app/api/assignments/route.ts`
- [x] T155 [P] Handle interrupted import — partial batch flagging, re-import detects duplicates in `app/api/import/route.ts`
- [x] T156 [P] Handle deactivation of present worker — force session end, sign out on next request in `app/api/users/[id]/route.ts`
- [x] T157 [P] Handle 24-hour window expiry mid-call — popup remains functional, record unavailable on next load in `components/organisms/CallPopup.tsx`
- [ ] T158 Implement empty state views for all grid/list pages (no businesses, no filter matches, no calls, no comments, no notes, no workers for wilaya) across all page files

### Accessibility & Performance

- [ ] T159 WCAG AA audit and fixes — ARIA labels, focus management, contrast ratios, keyboard navigation across all component files
- [ ] T160 Mobile responsiveness testing — verify all pages usable at 320px–768px widths, card views render, bottom sheet popups work
- [ ] T161 Performance optimization — verify query indexes in MongoDB, pagination efficiency, TanStack Query prefetching on hover, AG Grid <2s first-page render for 100K records
- [ ] T162 ESLint zero errors and `tsc --noEmit` pass across entire codebase
- [ ] T163 Run quickstart.md validation — verify setup steps produce working application end-to-end

**Checkpoint**: All coverage targets met (80/70/75%), WCAG AA compliant, all edge cases handled, 50 concurrent users supported, performance goals met.

---

## Dependencies & Execution Order

### Phase Dependencies

```
Phase 1 (Setup)                → No dependencies
Phase 2 (Foundational)         → Phase 1
Phase 3 (US6: Auth UI)         → Phase 2
Phase 4 (US1: Import API)      → Phase 2
Phase 5 (US8: Business API)    → Phase 2
Phase 6 (US2: Assignment API)  → Phase 5 (businesses must exist)
Phase 7 (US5: Presence API)    → Phase 6 (workers must exist)
Phase 8 (US3: Call Log API)    → Phase 7 (sessions must exist)
Phase 9 (US9: Comments/Notes)  → Phase 5 (businesses must exist)
Phase 10 (US4: Analytics API)  → Phase 8 (call data for meaningful analytics)
Phase 11 (US10: Audit API)     → Phase 2 (audit utility exists)
Phase 12 (US11: Export API)    → Phase 5 (businesses must exist)
Phase 13 (Design System)       → Phase 1 (Tailwind configured) — CAN PARALLEL with 4–12
Phase 14 (US12: Navigation UI) → Phase 13
Phase 15 (US8: Grid UI)        → Phase 13, Phase 14, Phase 5
Phase 16 (US3: Call Popup UI)  → Phase 8, Phase 15
Phase 17 (US1/2/11: Modal UIs) → Phase 4, Phase 6, Phase 15
Phase 18 (US7: Worker Mgmt UI) → Phase 6, Phase 14
Phase 19 (US4: Dashboard UI)   → Phase 10, Phase 13
Phase 20 (US10: Audit UI)      → Phase 11, Phase 14
Phase 21 (Settings)            → Phase 14
Phase 22 (Polish & Testing)    → ALL previous phases
```

### Parallel Opportunities

**Backend parallel track** (Phases 4–12): All API work after Phase 2 foundation.
**Frontend parallel track** (Phases 13–14): Design system + layout independent of backend.

Within each phase, tasks marked `[P]` can run in parallel.

```
                                   ┌─ Phase 4 (Import API) ────┐
                                   ├─ Phase 5 (Business API) ──┤
Phase 1 → Phase 2 ────────────────┤                            ├─ Phase 6 (Assignment) → Phase 7 (Presence) → Phase 8 (Call Log) → Phase 10 (Analytics)
           │                       ├─ Phase 9 (Comments/Notes) │
           │                       ├─ Phase 11 (Audit API) ────┤
           │                       └─ Phase 12 (Export API) ───┘
           │
           └─ Phase 13 (Design System) → Phase 14 (Navigation) → Phase 15 (Grid UI) → Phase 16 (Call Popup UI)
                                          │                       │
                                          ├─ Phase 18 (Workers)   ├─ Phase 17 (Modals)
                                          ├─ Phase 19 (Dashboard) └─ Phase 20 (Audit UI)
                                          └─ Phase 21 (Settings)
```

### User Story Dependencies

| User Story | Phase(s) | Can Start After | Independent? |
|-----------|----------|-----------------|--------------|
| US6: Auth | 3 | Phase 2 | ✅ Yes |
| US1: Import | 4, 17 | Phase 2 (API), Phase 15 (UI) | ✅ Yes (API testable independently) |
| US8: Business Grid | 5, 15 | Phase 2 (API), Phase 14 (UI) | ✅ Yes (API testable independently) |
| US2: Assignment | 6, 17 | Phase 5 | ⚠️ Needs businesses |
| US5: Presence | 7 | Phase 6 | ⚠️ Needs workers |
| US3: Call Popup | 8, 16 | Phase 7 (API), Phase 15 (UI) | ⚠️ Needs presence/sessions |
| US9: Business Detail | 9, 15 | Phase 5 | ✅ Yes (API testable independently) |
| US4: Dashboard | 10, 19 | Phase 8 | ⚠️ Needs call data |
| US10: Audit Log | 11, 20 | Phase 2 | ✅ Yes |
| US11: Export | 12, 17 | Phase 5 | ✅ Yes (API testable independently) |
| US12: Navigation | 14 | Phase 13 | ✅ Yes |
| US7: User Mgmt | 18 | Phase 6, Phase 14 | ⚠️ Needs user API + layout |

### Within Each User Story

1. Backend API tasks → before frontend UI tasks
2. Models → Services/Routes → Hooks → UI Components → Pages
3. Core implementation → Edge cases → Tests

---

## Implementation Strategy

### MVP Scope (Recommended)

**MVP = US6 (Auth) + US1 (Import) + US8 (Business Grid) + US2 (Assignment)**

This delivers: Admin sign-in → import Excel data → browse businesses in grid → assign to workers → workers see assigned data.

**Phase order for MVP**: 1 → 2 → 3 → 4 → 5 → 6 → 13 → 14 → 15 → 17

### Incremental Delivery

| Increment | User Stories | Cumulative Capability |
|-----------|------------|----------------------|
| MVP | US1, US2, US6, US8 | Auth, import, browse, assign |
| +Presence | US5, US12 | Session tracking, navigation |
| +Calling | US3, US9 | Call popup, business detail |
| +Analytics | US4, US7 | Dashboard, worker management |
| +Audit/Export | US10, US11 | Audit trail, data export |
| +Polish | — | Testing, accessibility, edge cases |

---

## Summary

| Metric | Count |
|--------|-------|
| **Total Tasks** | 163 |
| **Phase 1 (Setup)** | 5 |
| **Phase 2 (Foundation)** | 29 |
| **US1 (Import)** | 6 (API) + 1 (UI) = 7 |
| **US2 (Assignment)** | 9 (API) + 1 (UI) = 10 |
| **US3 (Call Popup)** | 3 (API) + 10 (UI) = 13 |
| **US4 (Dashboard)** | 2 (API) + 4 (UI) = 6 |
| **US5 (Presence)** | 6 |
| **US6 (Auth)** | 3 |
| **US7 (User Mgmt)** | 4 |
| **US8 (Business Grid)** | 4 (API) + 11 (UI) = 15 |
| **US9 (Business Detail)** | 3 |
| **US10 (Audit Log)** | 2 (API) + 3 (UI) = 5 |
| **US11 (Export)** | 2 (API) + 1 (UI) = 3 |
| **US12 (Navigation)** | 7 |
| **Design System** | 19 |
| **Settings** | 1 |
| **Testing & Polish** | 28 |
| **Parallel Opportunities** | 89 tasks marked [P] |
| **Suggested MVP** | US1 + US2 + US6 + US8 (40 tasks) |
