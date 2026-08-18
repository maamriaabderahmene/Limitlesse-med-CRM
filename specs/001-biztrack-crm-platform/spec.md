# Feature Specification: BizTrack CRM — Enterprise Lead Management Platform

**Feature Branch**: `001-biztrack-crm-platform`
**Created**: 2026-03-12
**Status**: Draft
**Input**: User description: "Create a comprehensive feature specification for BizTrack CRM — a full-stack enterprise lead management platform centralizing scraped Google Maps business data for Algeria's 58 wilayas, with structured workflows for Call Centre Operators and Commercial Agents."

---

## User Scenarios & Testing *(mandatory)*

### User Story 1 — Admin Imports Business Data from Excel (Priority: P1)

An Admin user uploads an Excel file containing scraped Google Maps business data (business names, phone numbers, ratings, addresses, categories) for a selected wilaya. The system validates each row, rejects duplicates and invalid records, and presents an import report summarizing results.

**Why this priority**: Without business data in the system, no other feature (assignment, calling, analytics) can function. Data import is the foundational entry point for the entire platform.

**Independent Test**: Upload a sample Excel file for a specific wilaya and verify records appear in the business list, duplicates are rejected, and the import report shows correct counts.

**Acceptance Scenarios**:

1. **Given** an Admin is on the Import page, **When** they select a wilaya and upload a valid Excel file (≤10 MB, .xlsx/.xls), **Then** the system parses rows, maps columns, validates data, and displays an import report showing imported/skipped/duplicate/error counts.
2. **Given** an Excel file contains rows with missing phone numbers, **When** the file is imported, **Then** those rows are marked as errors and excluded from import while valid rows proceed.
3. **Given** an Excel file contains a phone number already existing for the same wilaya, **When** imported, **Then** that row is flagged as a duplicate and skipped.
4. **Given** an Admin uploads a file exceeding 10 MB or with a non-whitelisted MIME type, **When** the upload is attempted, **Then** the system rejects the file with a clear error message before processing begins.
5. **Given** a successful import, **When** the import completes, **Then** an import batch record is created tracking the file name, wilaya, timestamp, and per-row outcome statistics.

---

### User Story 2 — Admin Assigns Businesses to Workers (Priority: P1)

An Admin views the business data grid, selects one or more business rows, opens the assignment modal, picks a worker (CC or Commercial), and bulk-assigns the selected businesses. Assigned businesses become visible only to that worker.

**Why this priority**: Assignment is the bridge between raw data and worker productivity. Without it, workers have no records to act on.

**Independent Test**: Select multiple businesses in the grid, assign them to a specific worker, then log in as that worker and verify only assigned records are visible.

**Acceptance Scenarios**:

1. **Given** an Admin selects 5 business rows in the data grid, **When** they click "Assign" and choose a CC worker, **Then** all 5 businesses are assigned to that worker and an assignment record is created for each.
2. **Given** businesses are assigned to a CC worker, **When** that worker logs in and views their business list, **Then** they see only their assigned businesses.
3. **Given** a business is reassigned from Worker A to Worker B, **When** Worker A refreshes their list, **Then** the business no longer appears for Worker A and appears for Worker B.
4. **Given** businesses assigned to a CC worker are marked as TREATED, **When** 24 hours elapse after `treatedAt`, **Then** those treated records are filtered out from the CC worker's view (while remaining in the Admin panel permanently).
5. **Given** an Admin assigns businesses to a Commercial worker, **When** any amount of time passes, **Then** those records remain visible to the Commercial worker indefinitely.

---

### User Story 3 — Worker Logs a Call via the Call Popup (Priority: P1)

A worker (CC or Commercial) clicks the call action on a business record. A mandatory call popup appears that cannot be dismissed until the decision tree form is fully completed: response status → reason/existence → activity match → interest level → lead score → notes → submit.

**Why this priority**: The call popup is the core operational workflow. It captures the structured outcome of every lead interaction and is the primary way data flows through the system.

**Independent Test**: Trigger the call popup for a business, complete all steps of the decision tree, submit, and verify the call log is recorded, the business status updates, and session counters increment.

**Acceptance Scenarios**:

1. **Given** a worker clicks "Call" on a business, **When** the call popup opens, **Then** it displays Step 1 ("Did the contact respond?") and the popup cannot be closed or dismissed.
2. **Given** the worker selects "No" at Step 1, **When** they proceed, **Then** Step 2a appears asking for a `noResponseReason` (one of: OUT_OF_COVERAGE, NOT_RESPONDING, HUNG_UP, OTHER). If OTHER is selected, an `otherReasonNote` field (min 10 chars) is required.
3. **Given** the worker selects "Yes" at Step 1, **When** they proceed, **Then** Step 2b appears asking whether the business exists, followed by Step 3 (activity match), Step 3b (interest level), Step 4 (lead score 1-10), and Step 5 (notes).
4. **Given** the worker completes all required steps and submits, **When** submission succeeds, **Then** a call log is created, the business treatment status updates (e.g., UNTREATED → IN_PROGRESS or TREATED), the worker's session call counter increments, and an audit log entry is created.
5. **Given** the worker attempts to skip a required step, **When** they try to advance, **Then** validation errors appear and forward progress is blocked until the step is completed.
6. **Given** the worker is on a mobile device, **When** the call popup opens, **Then** it renders as a bottom sheet drawer.

---

### User Story 4 — Admin Views the Performance Dashboard (Priority: P2)

An Admin opens the Performance Dashboard to see key operational metrics: total businesses, treatment status breakdown, active worker count, calls per worker per day, outcome/interest distribution charts, and a ranked worker leaderboard.

**Why this priority**: The dashboard is the Admin's primary tool for monitoring operations, identifying bottlenecks, and making staffing decisions. It depends on call and session data being generated first.

**Independent Test**: Ensure sample call and session data exists, navigate to the dashboard, and verify KPI cards, charts, and rankings display correct values for a selected time range.

**Acceptance Scenarios**:

1. **Given** an Admin navigates to the Performance Dashboard, **When** the page loads, **Then** KPI cards display: Total Businesses, Treated, Untreated, In Progress, and Active Workers.
2. **Given** the Admin selects "This Week" from the time range picker, **When** the data refreshes, **Then** all charts and KPIs reflect only the selected week's data.
3. **Given** multiple workers have logged calls, **When** the bar chart renders, **Then** it shows calls per worker per day for the selected period.
4. **Given** call logs with various outcomes, **When** donut charts render, **Then** they accurately show outcome distribution and interest distribution.
5. **Given** workers have varying performance, **When** the top workers table renders, **Then** workers are ranked by treated count with average lead score displayed.

---

### User Story 5 — Worker Marks Presence and Starts a Session (Priority: P2)

A worker presses the "Present" button in the navigation bar, starting an active session. A green pulsing indicator and live timer appear. The system auto-marks the worker as absent after 10 minutes of inactivity. Workers must be present to view and act on assigned data.

**Why this priority**: The presence system gates worker access to data and enables accurate productivity tracking. It is required before workers can interact with assigned businesses.

**Independent Test**: Press "Present," verify the timer starts, perform no actions for 10+ minutes, and verify auto-absent triggers. While present, verify assigned data is visible; after going absent, verify data is hidden.

**Acceptance Scenarios**:

1. **Given** a worker is logged in and not yet present, **When** they click "Present," **Then** a session document is created, a green pulsing dot and HH:MM timer appear, and the worker can see assigned data.
2. **Given** a worker is present, **When** they perform no trackable actions for 10 minutes, **Then** a background process marks them as absent, ends their session (autoEnded=true), and hides assigned data.
3. **Given** a worker is present, **When** they manually click "Go Absent," **Then** the session ends (autoEnded=false), the timer stops, and assigned data is hidden.
4. **Given** a session ends (manually or automatically), **When** the session document is finalized, **Then** it records startedAt, endedAt, autoEnded flag, callsLogged count, and recordsTreated count.

---

### User Story 6 — User Authentication and Role-Based Access (Priority: P1)

Users sign in with email and password on a branded sign-in page. The system authenticates credentials, issues a session token, and enforces role-based access: Admins see all features, CC workers see call-related features, and Commercial agents see their commercial workflow.

**Why this priority**: Authentication and authorization are foundational. No user can access the system without login, and role enforcement protects data and feature boundaries.

**Independent Test**: Sign in with valid credentials and verify dashboard access. Attempt to access an Admin-only route as a CC user and verify access is denied.

**Acceptance Scenarios**:

1. **Given** a user navigates to the sign-in page, **When** they enter valid email and password, **Then** they are authenticated and redirected to their role-appropriate dashboard.
2. **Given** a user enters invalid credentials, **When** they submit the form, **Then** a generic error message appears (not revealing whether email or password is wrong).
3. **Given** a CC worker is authenticated, **When** they attempt to access an Admin-only route (e.g., User Management), **Then** they are redirected or shown an unauthorized message.
4. **Given** a session token expires (after 15 minutes of inactivity), **When** the user makes a request, **Then** they are prompted to re-authenticate.
5. **Given** the sign-in page loads, **When** viewed on any device, **Then** it displays a split layout with an animated background and a frosted-glass card interface.

---

### User Story 7 — Admin Manages Users (Priority: P2)

An Admin creates, edits, and deactivates CC and Commercial user accounts. Each worker can be scoped to specific wilayas. The Admin views worker cards showing presence status, session timer, and daily performance stats.

**Why this priority**: User management enables the Admin to onboard workers and control their access scope, which is required before assignment and operations.

**Independent Test**: Create a new CC user scoped to 2 wilayas, verify the user can log in, then deactivate the user and verify they can no longer sign in.

**Acceptance Scenarios**:

1. **Given** an Admin is on the User Management page, **When** they click "Create User" and fill in name, email, password, role (CC or COMMERCIAL), and wilaya scopes, **Then** the user account is created and the worker can sign in.
2. **Given** an Admin views the user list, **When** workers are present, **Then** their cards show a green indicator, live session timer, and today's call/treated stats.
3. **Given** an Admin edits a worker's wilaya scope, **When** saved, **Then** the worker only sees businesses in their assigned wilayas.
4. **Given** an Admin deactivates a user, **When** the user attempts to sign in, **Then** authentication is denied.
5. **Given** an Admin opens a worker's detail page, **When** they select a date range, **Then** the performance view shows call counts, treated counts, average lead score, and session hours for that period.

---

### User Story 8 — Admin and Workers Browse the Business Data Grid (Priority: P1)

Users see a paginated, filterable, sortable data grid of business records. The grid supports search (debounced), multi-filter panel, status badges, bulk row selection, and responsive card view on mobile.

**Why this priority**: The data grid is the primary interface for browsing, searching, and selecting business records. It underpins assignment, calling, and export workflows.

**Independent Test**: Load the business grid with sample data, apply filters (e.g., wilaya + status), search by phone number, sort by rating, and verify results are correct. On a mobile viewport, verify card view renders.

**Acceptance Scenarios**:

1. **Given** a user navigates to the Business List page, **When** the page loads, **Then** a paginated data grid displays columns: Select, BIZ ID, Business Name, Phone, Category, District, Wilaya, Rating, Status, Assigned To, Lead Score, Last Call, Actions.
2. **Given** the user types in the search bar, **When** they pause typing for 300ms, **Then** a debounced search filters results by business name or phone number.
3. **Given** the user opens the filter panel, **When** they apply multiple filters (e.g., wilaya=Algiers, status=UNTREATED, rating>=4), **Then** results update to match all applied filters.
4. **Given** business records have different statuses, **When** displayed, **Then** each status shows a distinct colored badge (UNTREATED, IN_PROGRESS, TREATED, ARCHIVED).
5. **Given** the user changes pagination to 50 per page, **When** the grid reloads, **Then** up to 50 records display per page with correct total page count.
6. **Given** the viewport is below 768px, **When** the page renders, **Then** the data grid switches to a card list view.

---

### User Story 9 — User Views Business Details (Priority: P2)

A user clicks on a business record to view its full detail page showing a split layout: business metadata on the left and activity tabs (Call History, Comments, Notes) on the right.

**Why this priority**: The detail page provides context for decision-making during calls and provides a full history of interactions with a business.

**Independent Test**: Navigate to a business with existing calls, comments, and notes. Verify all tabs display correctly and metadata is accurate. On mobile, verify click-to-call.

**Acceptance Scenarios**:

1. **Given** a user clicks a business row in the grid, **When** the detail page loads, **Then** the left panel shows business name, phone, address, wilaya, district, categories, Google rating, assignment info, and treatment status.
2. **Given** the business has call history, **When** the "Call History" tab is opened, **Then** a timeline of calls appears showing date, outcome, interest level, lead score, and operator name.
3. **Given** a user switches to the "Comments" tab, **When** it loads, **Then** a threaded comment list appears and the user can add new comments.
4. **Given** a user switches to the "Notes" tab, **When** it loads, **Then** a notes board displays all notes and the user can create new notes.
5. **Given** the user is on a mobile device, **When** viewing the phone number, **Then** a click-to-call action is available.

---

### User Story 10 — Admin Views and Filters the Audit Log (Priority: P3)

An Admin accesses an immutable audit log capturing every system action (imports, assignments, calls, comments, notes, user management, exports, sessions, logins). The audit log is displayed in a full-screen data grid with filters and an expandable JSON payload viewer.

**Why this priority**: Audit logging is a compliance and accountability feature. While not needed for core operations, it provides essential transparency and traceability.

**Independent Test**: Perform several actions (import, assign, call), then open the audit log and verify each action appears with correct actor, target, timestamp, and payload data.

**Acceptance Scenarios**:

1. **Given** an Admin opens the Audit Log page, **When** it loads, **Then** a full-screen data grid shows columns: Actor, Action, Target, Timestamp.
2. **Given** the Admin filters by action type "CALL_LOG," **When** the filter applies, **Then** only call log entries are shown.
3. **Given** the Admin filters by actor and date range, **When** the filter applies, **Then** results match the combined criteria.
4. **Given** the Admin clicks on an audit entry, **When** it expands, **Then** the full JSON payload of the action is displayed in a viewer.
5. **Given** any tracked action occurs in the system (IMPORT, ASSIGN, CALL_LOG, COMMENT, NOTE_CREATE, USER_CREATE, EXPORT, SESSION_START, SESSION_END, LOGIN), **When** the action completes, **Then** an immutable audit log entry is created with actor ID, action type, target reference, timestamp, and payload.

---

### User Story 11 — Admin Exports Business Data to Excel (Priority: P3)

An Admin exports filtered business data as an Excel workbook. They can select which fields to include, apply the current filter scope, and download the generated .xlsx file. An import template is also available for download.

**Why this priority**: Export provides data portability and reporting. It enhances the Admin's ability to share data with stakeholders but is not required for core call-center operations.

**Independent Test**: Apply filters to the business grid, open the export dialog, select fields, download the Excel file, and verify its contents match the filtered data.

**Acceptance Scenarios**:

1. **Given** an Admin clicks "Export" on the business list, **When** the export dialog opens, **Then** it shows field selection checkboxes, format picker, and a preview of the current filter scope.
2. **Given** the Admin selects specific fields and initiates export, **When** the workbook is generated, **Then** the downloaded .xlsx file contains only the selected fields for records matching the current filters.
3. **Given** the Admin clicks "Download Import Template," **When** the download starts, **Then** an Excel template with correct column headers for data import is downloaded.

---

### User Story 12 — Responsive Navigation Across Devices (Priority: P2)

All users navigate the application through a fixed navbar (with breadcrumbs, present button, session timer, profile dropdown) and a fixed sidebar (with role-conditional menu items). On mobile, the sidebar becomes a hamburger menu and a bottom navigation bar appears.

**Why this priority**: Navigation is essential for usability across devices. Workers in the field use mobile devices, so responsive navigation directly impacts their productivity.

**Independent Test**: Load the app on desktop and verify navbar + sidebar render. Resize to mobile and verify hamburger menu and bottom nav appear. Log in as different roles and verify menu items differ.

**Acceptance Scenarios**:

1. **Given** a user is on desktop, **When** the page loads, **Then** a fixed navbar (64px height) with breadcrumbs, present button, session timer, and profile dropdown is displayed, alongside a fixed sidebar (260px expanded / 64px collapsed).
2. **Given** a CC worker is logged in, **When** they view the sidebar, **Then** only CC-relevant menu items appear (not Admin items like User Management or Import).
3. **Given** the viewport is below 768px, **When** the page renders, **Then** the sidebar is replaced by a hamburger menu and a bottom navigation bar appears.

---

### Edge Cases

- **Auto-absent during active call popup**: If a worker's session is auto-ended while the call popup is open, the popup remains functional. Upon submission, the system auto-starts a new session to record the call.
- **Concurrent assignment conflict**: If two Admins assign the same business to different workers simultaneously, the last write wins. Both assignment events are recorded in the assignment history.
- **Interrupted Excel import**: If a browser crash interrupts an import, partially imported records from the batch are flagged. The Admin can re-import the file and existing records will be detected as duplicates.
- **24-hour window expiry mid-call**: If a CC worker's 24-hour treatment window expires while the call popup is open, the popup remains functional. The record becomes unavailable on the next page load after submission.
- **Empty state handling**: When the system has zero businesses (or zero matching a filter), empty state views display instructional prompts guiding the Admin to import data or adjust filters.
- **Worker scoped to empty wilaya**: If a worker is scoped to a wilaya with no imported businesses, an empty state message indicates no data is available for their assigned wilayas.
- **Deactivation of present worker**: If an Admin deactivates a worker who is currently present, the worker's session is immediately ended and they are signed out on their next request.
- **Duplicate wilayas across imports**: If an Admin imports the same Excel file twice for the same wilaya, all records with matching phone numbers are detected as duplicates and skipped.
- **Maximum file size boundary**: A file at exactly 10 MB is accepted; a file at 10 MB + 1 byte is rejected.

---

## Requirements *(mandatory)*

### Functional Requirements

#### Authentication & Authorization

- **FR-001**: System MUST authenticate users via email and password credentials.
- **FR-002**: System MUST enforce three roles: ADMIN, CC (Call Centre), and COMMERCIAL, with distinct feature access per role.
- **FR-003**: System MUST issue session tokens that expire after 15 minutes of inactivity, requiring re-authentication.
- **FR-004**: System MUST hash all passwords before storage using an industry-standard one-way hashing algorithm.
- **FR-005**: System MUST protect all dashboard routes with role-based access control middleware; unauthorized access attempts MUST be rejected.
- **FR-006**: Sign-in page MUST display a split layout with an animated background and a frosted-glass card form.
- **FR-007**: System MUST return generic error messages on failed authentication, not revealing whether the email or password was incorrect.

#### Excel Import System

- **FR-008**: System MUST allow Admins to upload Excel files (.xlsx and .xls formats only).
- **FR-009**: System MUST require wilaya selection before any file upload is initiated.
- **FR-010**: System MUST map incoming Excel columns to internal fields (title→businessName, phone→phoneNumber, totalScore→googleRating, address→fullAddress, category→categories).
- **FR-011**: System MUST reject rows missing required fields (phoneNumber, businessName).
- **FR-012**: System MUST reject duplicate phone numbers within the same wilaya.
- **FR-012a**: System MUST clamp `googleRating` values to the range 1–5 (values below 1 are set to 1; values above 5 are set to 5).
- **FR-012b**: System MUST enforce a maximum of 10 categories per business record; additional categories beyond 10 MUST be truncated.
- **FR-013**: System MUST enforce a maximum file size of 10 MB and only accept whitelisted MIME types for Excel files.
- **FR-014**: System MUST create an import batch record for each upload, tracking: file name, wilaya, timestamp, imported count, skipped count, duplicate count, and error count.
- **FR-015**: System MUST display an import report modal upon completion showing per-row outcomes.

#### Business Data Grid

- **FR-016**: System MUST display business records in a paginated, filterable, sortable data grid with columns: Select, BIZ ID, Business Name, Phone, Category, District, Wilaya, Rating, Status, Assigned To, Lead Score, Last Call, Actions.
- **FR-017**: System MUST support debounced search (300ms delay) on business name and phone number fields.
- **FR-018**: System MUST provide a filter panel drawer with 12+ filter types including wilaya, category, status, rating range, assignment status, and date ranges.
- **FR-019**: System MUST display treatment status as colored badges: UNTREATED, IN_PROGRESS, TREATED, ARCHIVED.
- **FR-019a**: System MUST enforce the following business status transition flow: `UNTREATED` → `IN_PROGRESS` (automatically on first call logged) → `TREATED` (Admin marks complete) → `ARCHIVED` (Admin archives). Admin can reset any status back to `UNTREATED`. No other transitions are permitted.
- **FR-020**: System MUST support row selection for bulk operations (assignment, export).
- **FR-021**: System MUST switch to a card list view on viewports below 768px.
- **FR-022**: System MUST support pagination with configurable page sizes: 10, 25, or 50 records per page.

#### Business Detail Page

- **FR-023**: System MUST display a split layout with business metadata on the left and activity tabs on the right.
- **FR-024**: System MUST provide three activity tabs: Call History (timeline), Comments (thread), and Notes (board).
- **FR-025**: System MUST display all business metadata including Google rating, categories, address, wilaya, district, and assignment information.
- **FR-026**: System MUST provide click-to-call functionality on mobile devices.

#### Call Popup State Machine

- **FR-027**: System MUST present a call popup modal that CANNOT be dismissed until the form is fully completed and submitted. The close (X) button MUST be hidden until after successful submission.
- **FR-028**: System MUST enforce the following decision tree with exact field names and options:
  - **Step 1**: `didRespond` (required boolean) — "Did the contact respond?"
  - **Step 2a** (when didRespond=No): `noResponseReason` (required enum) — one of: `OUT_OF_COVERAGE`, `NOT_RESPONDING`, `HUNG_UP`, `OTHER`. When `OTHER` is selected, `otherReasonNote` is required (minimum 10 characters).
  - **Step 2b** (when didRespond=Yes): `businessExistence` (required enum) — one of: `EXISTS`, `WRONG_NUMBER`, `WRONG_BUSINESS`. When `WRONG_NUMBER` or `WRONG_BUSINESS` is selected, `wrongNote` is required (minimum 10 characters).
  - **Step 3** (when businessExistence=`EXISTS`): `activityMatch` (required enum) — values: `SAME_ACTIVITY`, `DIFFERENT_ACTIVITY`.
  - **Step 3b** (when activityMatch=`SAME_ACTIVITY`): `interest` (required enum) — the contact's interest level.
  - **Step 4** (when businessExistence=`EXISTS`): `leadScore` (required integer, 1–10).
  - **Step 5**: General note (optional free text).
  - Submit button MUST be disabled until all required fields per the current conditional path pass Zod schema validation.
- **FR-029**: System MUST validate each step using Zod schemas before allowing progression. Submit button MUST remain disabled until the complete conditional path is valid. Fields not on the current path are excluded from validation.
- **FR-030**: On successful submission, the system MUST: create a call log record, update the business treatment status (UNTREATED → IN_PROGRESS on first call), increment the worker's session call counter, and create an audit log entry.
- **FR-031**: System MUST render the call popup as a bottom sheet drawer on mobile devices (below 768px).

#### Assignment System

- **FR-032**: System MUST allow Admins to bulk-assign selected business records to a specific worker via an assignment modal. Workflow: Admin selects business rows in the data grid → opens Assign modal → picks a worker (CC or Commercial) → confirms. Assignment creates an assignment record containing all selected businessIds and updates each business's `assignedTo`, `assignedRole`, `assignedAt`, and `assignedBy` fields. Reassigning a business to a different worker is permitted (overwrites `assignedTo`). Assigning to an inactive/deactivated user MUST return HTTP 422 (UNPROCESSABLE).
- **FR-033**: System MUST track assignment history, including assigner, assignee, timestamp, and the business records involved.
- **FR-034**: System MUST ensure workers see ONLY their assigned records. Unassigned records MUST NOT be visible to any worker role.
- **FR-035**: System MUST automatically hide treated records from CC workers after 24 hours. Mechanism: when a business status moves to `TREATED`, the `treatedAt` timestamp is recorded. The server-side query filters out records where `treatedAt + 24h < now`. The record remains permanently visible in the Admin panel and in the businesses collection.
- **FR-036**: System MUST keep Commercial-assigned records visible indefinitely regardless of treatment time. Commercial agents retain treated records forever.

#### Data Visibility Rules

- **FR-036a**: ADMIN role sees all business records at all times, regardless of assignment or treatment status.
- **FR-036b**: CC Worker sees: assigned untreated records always; assigned treated records for 24 hours only (from `treatedAt`); never other workers' records; never unassigned records.
- **FR-036c**: COMMERCIAL role sees: assigned untreated records always; assigned treated records forever; never other workers' records; never unassigned records.
- **FR-036d**: Workers (CC and Commercial) MUST have an active session (`isPresent=true`) to see any data. When not present, the data grid MUST display: "No data available — press Present to start your session."

#### Presence & Session System

- **FR-037**: System MUST provide a "Present" button in the navigation bar for workers to start an active session.
- **FR-038**: System MUST display a green pulsing indicator and a live HH:MM timer while a worker is present.
- **FR-039**: System MUST auto-mark workers as absent after 10 minutes of no API calls. Inactivity is tracked via the `lastActionAt` timestamp on the session document, updated on every authenticated API call. A server-side cron job running every 2 minutes checks all active sessions; when `now - lastActionAt > 10 minutes`, the cron sets `isPresent=false`, ends the session (`endedAt=now`, `autoEnded=true`), and the worker's data grid clears. The worker must press "Present" again to start a new session.
- **FR-040**: System MUST create session documents tracking: userId, startedAt, endedAt, autoEnded flag, callsLogged count, recordsTreated count, lastActionAt timestamp, and isPresent flag.
- **FR-041**: System MUST require workers to be in "present" state to view and act on assigned data. When not present, the business data grid MUST display: "No data available — press Present to start your session."

#### User Management

- **FR-042**: System MUST allow Admins to create, edit, and deactivate CC and Commercial user accounts.
- **FR-043**: System MUST support wilaya scope assignment per worker, restricting their data access to specific wilayas.
- **FR-044**: System MUST display worker cards showing presence status, session timer, and daily performance statistics.
- **FR-045**: System MUST provide a worker detail page with date-based performance views (calls, treated records, lead scores, session hours).

#### Performance Dashboard

- **FR-046**: System MUST display KPI cards showing: Total Businesses, Treated, Untreated, In Progress, and Active Workers.
- **FR-047**: System MUST support time range filtering: Today, This Week, This Month, and Custom date range.
- **FR-048**: System MUST display a bar chart showing calls per worker per day for the selected time range.
- **FR-049**: System MUST display donut charts for call outcome distribution and interest level distribution.
- **FR-050**: System MUST display a ranked top workers table sorted by treated count with average lead score.

#### Audit Log System

- **FR-051**: System MUST create an immutable audit log entry for every tracked action: IMPORT, ASSIGN, CALL_LOG, COMMENT, NOTE_CREATE, USER_CREATE, EXPORT, SESSION_START, SESSION_END, LOGIN.
- **FR-052**: System MUST display audit logs in a full-screen data grid with columns: Actor, Action, Target, Timestamp.
- **FR-053**: System MUST support filtering audit logs by actor, action type, and date range.
- **FR-054**: System MUST provide an expandable JSON payload viewer for each audit entry.

#### Export System

- **FR-055**: System MUST allow Admins to export filtered business data as .xlsx Excel files.
- **FR-056**: System MUST provide field selection for export (choose which columns to include).
- **FR-057**: System MUST apply the current grid filter scope to exports.
- **FR-058**: System MUST provide an import template download for data ingestion.

#### Design System & Navigation

- **FR-059**: System MUST follow atomic design architecture (atoms, molecules, organisms, templates) for UI components.
- **FR-060**: System MUST be mobile-first responsive with breakpoints: xs, sm, md, lg, xl, 2xl.
- **FR-061**: System MUST meet WCAG AA accessibility standards.
- **FR-062**: System MUST use a 4px base grid for spacing consistency.
- **FR-063**: System MUST provide a fixed navbar (64px) with breadcrumbs, present button, session timer, and profile dropdown.
- **FR-064**: System MUST provide a fixed sidebar (260px expanded / 64px collapsed) with role-conditional menu items.
- **FR-065**: System MUST provide hamburger menu and bottom navigation bar on mobile viewports.
- **FR-066**: System MUST maintain a consistent component library including: Button, Input, Badge, Avatar, Select, and other core UI primitives with defined color tokens, typography scale, spacing scale, shadows, and border radii.

#### API Response Format & Error Handling

- **FR-067**: All API endpoints MUST return a unified response envelope: success responses as `{ success: true, data: <payload>, meta: <pagination/counts> }` and error responses as `{ success: false, error: { code: <string>, message: <string>, fields: <validation details> } }`.
- **FR-068**: System MUST use standardized HTTP error codes: `VALIDATION_ERROR` (400), `UNAUTHORIZED` (401), `FORBIDDEN` (403), `NOT_FOUND` (404), `CONFLICT` (409), `FILE_TOO_LARGE` (413), `UNPROCESSABLE` (422), `SERVER_ERROR` (500).
- **FR-069**: All API endpoints MUST enforce role-based authentication. Unauthorized requests MUST return 401; requests with insufficient role permissions MUST return 403.

---

### Key Entities

- **User**: Represents a platform user (Admin, CC worker, or Commercial agent). Key attributes: name, email, hashed password, role, assigned wilayas, active/deactivated status.
- **Business**: A scraped Google Maps business record. Key attributes: business name, phone number, wilaya, district, full address, categories, Google rating, treatment status (UNTREATED / IN_PROGRESS / TREATED / ARCHIVED), treatedAt, lead score, assignedTo (worker reference), assignedRole, assignedAt, assignedBy, import batch reference.
- **CallLog**: A single call interaction record. Key attributes: business reference, worker reference, didRespond (boolean), noResponseReason (enum: OUT_OF_COVERAGE | NOT_RESPONDING | HUNG_UP | OTHER), otherReasonNote, businessExistence (enum: EXISTS | WRONG_NUMBER | WRONG_BUSINESS), wrongNote, activityMatch, interest, leadScore (1–10), note, timestamp.
- **Comment**: A threaded comment on a business. Key attributes: business reference, author reference, content, timestamp.
- **Note**: A note attached to a business. Key attributes: business reference, author reference, content, timestamp.
- **Assignment**: A record of a business being assigned to a worker. Key attributes: business reference, assigned-by (Admin) reference, assigned-to (worker) reference, timestamp.
- **AuditLog**: An immutable action record. Key attributes: actor reference, action type, target reference, payload (action-specific data), timestamp.
- **Session**: A worker presence session. Key attributes: worker reference, startedAt, endedAt, autoEnded flag, callsLogged count, recordsTreated count, lastActionAt timestamp, isPresent flag.
- **ImportBatch**: A record of an Excel import operation. Key attributes: file name, wilaya, uploader reference, imported count, skipped count, duplicate count, error count, timestamp.

---

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Admins can import an Excel file of 1,000 business records and receive a complete import report in under 30 seconds.
- **SC-002**: Workers can complete the full call popup decision tree (all steps) and submit a call log in under 2 minutes per business.
- **SC-003**: The business data grid loads and renders the first page of results in under 2 seconds for datasets of up to 100,000 records.
- **SC-004**: Search and filter operations return updated results in under 1 second after debounce completes.
- **SC-005**: The performance dashboard loads all KPI cards and charts in under 3 seconds for a 30-day window.
- **SC-006**: 100% of tracked system actions produce an immutable audit log entry with no data loss.
- **SC-007**: Workers scoped to specific wilayas never see businesses outside their assigned wilayas (zero data leakage across scopes).
- **SC-008**: CC-assigned records are hidden within 2 minutes after the 24-hour treatment window expires (10-minute threshold + 2-minute cron interval).
- **SC-009**: Worker inactivity detection triggers auto-absent within 12 minutes of last activity (10-minute threshold + 2-minute check interval).
- **SC-010**: The application is fully usable on mobile devices (screens 320px wide and above) with all core workflows accessible.
- **SC-011**: All forms provide inline validation feedback before submission, preventing invalid submissions.
- **SC-012**: Exported Excel files accurately contain 100% of the records matching the applied filters with all selected fields.
- **SC-013**: The system supports at least 50 concurrent users without performance degradation.
- **SC-014**: All pages meet WCAG AA accessibility standards, verified by automated accessibility testing.

---

## Assumptions

- Algeria's 58 wilayas are a fixed, known dataset and will be seeded in the system as reference data.
- Google Maps business data is scraped externally and provided to Admins as Excel files; the CRM does not perform scraping itself.
- Workers have a single active role (no dual CC + Commercial roles on the same account).
- Each business record belongs to exactly one wilaya.
- The application operates in a single timezone (Algeria, UTC+1).
- Internet connectivity is required for all platform usage; no offline mode is needed.
- The system is single-tenant per deployment (one organization per instance), though the architecture supports multi-tenant expansion.
- Password reset is handled by Admins (setting new passwords for workers), not via self-service password recovery.
- The "10-minute inactivity" threshold counts from the last server-side action (API call), not client-side activity like mouse movement.
- Excel column mapping follows a fixed, predefined schema; dynamic user-driven column mapping is not required.
- The platform language is English for the interface, though business data may contain French and Arabic content.

---

## Clarifications

### Session 2026-03-12

- Q: What happens when a worker's session auto-ends due to inactivity? → A: After 10 minutes of no API calls (tracked via lastActionAt), a cron job (runs every 2 min) sets isPresent=false, ends the session (endedAt=now, autoEnded=true), and the worker's data grid clears. The worker must press "Present" again to resume.
- Q: How exactly does the 24-hour disappear rule work for CC workers? → A: When a business status moves to TREATED, a timer starts. After 24 hours, the record is filtered out from the CC worker's dashboard query server-side (treatedAt + 24h < now). The record stays permanently in the admin panel and in the businesses collection. Commercial agents keep their treated records forever.
- Q: What is the exact call popup validation flow? → A: Step 1: didRespond (required boolean). If No → noResponseReason required (OUT_OF_COVERAGE, NOT_RESPONDING, HUNG_UP, OTHER; OTHER requires otherReasonNote min 10 chars). If Yes → businessExistence required (EXISTS, WRONG_NUMBER, WRONG_BUSINESS; WRONG_* requires wrongNote min 10 chars). activityMatch required only when EXISTS. interest required only when SAME_ACTIVITY. leadScore (1-10) required when EXISTS. General note optional. Submit disabled until Zod validation passes. Modal X button hidden until after successful submission.
- Q: How does the assignment system handle edge cases? → A: Admin selects rows → Assign modal → picks worker → confirms. Creates assignment record with all businessIds. Updates assignedTo, assignedRole, assignedAt, assignedBy. Workers see only assigned records. Assigning to inactive user returns HTTP 422. Reassignment to a different worker is allowed.
- Q: What are the exact data visibility rules across roles? → A: ADMIN sees all records always. CC Worker sees assigned untreated always, treated for 24h only, never other workers' or unassigned records. Commercial sees assigned untreated always, treated forever, never other workers' or unassigned records. Workers must be present (active session) to see any data; grid shows "No data available — press Present to start your session" otherwise.
