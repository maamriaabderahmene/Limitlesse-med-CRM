# Comprehensive Requirements Quality Checklist: BizTrack CRM — Enterprise Lead Management Platform

**Purpose**: Validate completeness, clarity, consistency, and measurability of all BizTrack CRM requirements across authentication, data integrity, import, call popup, presence, visibility, UI/UX, analytics, testing, and database domains.
**Created**: 2026-03-12
**Feature**: [spec.md](../spec.md)
**Depth**: Exhaustive
**Audience**: Reviewer (PR / pre-implementation gate)
**Focus Areas**: Authentication & Security, Data Integrity, Excel Import, Call Popup State Machine, Presence System, Data Visibility, UI/UX, Data Grid, Performance & Analytics, Testing, Database

---

## Authentication & Security

- [ ] CHK001 — Are the authentication provider and strategy (NextAuth.js v5, credentials, JWT) explicitly specified with version constraints? [Completeness, Spec §FR-001, §FR-003]
- [ ] CHK002 — Is the JWT token expiry duration (15 minutes) unambiguously defined, and is it clear whether this is sliding or absolute? [Clarity, Spec §FR-003]
- [ ] CHK003 — Is the password hashing algorithm and cost factor (bcrypt, 12 rounds) specified, and is the minimum password length defined? [Completeness, Spec §FR-004]
- [ ] CHK004 — Are all route categories (public, authenticated, ADMIN-only) enumerated for the middleware protection layer? [Coverage, Spec §FR-005]
- [ ] CHK005 — Are role-based access control guards specified for every API endpoint, including which roles are permitted for each? [Completeness, Spec §FR-069]
- [ ] CHK006 — Is the record-level access constraint (workers can only access their own assigned records) explicitly defined as a server-side filter, not just client-side? [Clarity, Spec §FR-034]
- [ ] CHK007 — Is the constraint that workers can only POST call logs for businesses assigned to them explicitly documented? [Coverage, Spec §FR-034, Gap]
- [ ] CHK008 — Are ownership rules for comments and notes (workers can only edit/delete their own) specified? [Coverage, Gap]
- [ ] CHK009 — Is input validation with Zod on all request bodies specified as a requirement before any database operation? [Completeness, Spec §FR-029]
- [ ] CHK010 — Are file upload security constraints (MIME whitelist restricted to xlsx/xls, max 10 MB) quantified and unambiguous? [Clarity, Spec §FR-013]
- [ ] CHK011 — Is MongoDB ObjectId parameter validation specified as a requirement before query execution? [Coverage, Gap]
- [ ] CHK012 — Are pagination parameter constraints (page >= 1, limit restricted to {10, 25, 50}) explicitly defined in the spec? [Clarity, Spec §FR-022]
- [ ] CHK013 — Is the generic error message requirement for failed authentication (not revealing whether email or password is wrong) explicitly stated? [Completeness, Spec §FR-007]
- [ ] CHK014 — Are CORS, CSP, or other HTTP security header requirements specified? [Gap, Non-Functional]
- [ ] CHK015 — Is the requirement for never returning password hashes in API responses documented? [Coverage, Spec §E-001]

---

## Data Integrity

- [ ] CHK016 — Is the unique business ID format (BIZ-XXXXXXXX via nanoid) specified with exact prefix and length? [Clarity, Spec §FR-016, Data Model §E-002]
- [ ] CHK017 — Is the compound uniqueness constraint (phoneNumber + wilayaCode) documented as a database-level index, not just application logic? [Clarity, Spec §FR-012, Data Model §E-002]
- [ ] CHK018 — Is the immutability requirement for audit log entries (no update/delete operations) explicitly stated? [Completeness, Spec §FR-051]
- [ ] CHK019 — Is the unified API response envelope format explicitly defined with exact structure for success and error responses? [Clarity, Spec §FR-067]
- [ ] CHK020 — Are all HTTP error codes (400, 401, 403, 404, 409, 413, 422, 500) enumerated with their corresponding semantic meanings? [Completeness, Spec §FR-068]
- [ ] CHK021 — Is the requirement that every mutating operation creates an audit log entry scoped to a specific list of tracked actions? [Completeness, Spec §FR-051]
- [ ] CHK022 — Are all 10 tracked audit actions (IMPORT, ASSIGN, CALL_LOG, COMMENT, NOTE_CREATE, USER_CREATE, EXPORT, SESSION_START, SESSION_END, LOGIN) enumerated? [Completeness, Spec §FR-051]
- [ ] CHK023 — Is the audit log payload structure (actorId, action, targetType, targetId, payload, timestamp) fully specified? [Clarity, Data Model §E-007]
- [ ] CHK024 — Are referential integrity rules between collections (e.g., businessId in CallLog must reference existing Business) documented? [Gap]
- [ ] CHK025 — Is the ID generation scheme consistent across all entities (USR-, BIZ-, CALL-, IMP- prefixes with nanoid 8-char)? [Consistency]

---

## Excel Import

- [ ] CHK026 — Is the upload mechanism (FormData with file + wilayaCode) explicitly specified? [Completeness, Spec §FR-008, §FR-009]
- [ ] CHK027 — Is the column mapping (title→businessName, phone→phoneNumber, totalScore→googleRating, address→fullAddress, category→categories) complete and unambiguous? [Clarity, Spec §FR-010]
- [ ] CHK028 — Are the required fields for import row validation (phoneNumber, businessName) explicitly listed? [Completeness, Spec §FR-011]
- [ ] CHK029 — Is the deduplication rule (duplicate phone per same wilaya rejected, different wilaya allowed) clearly stated? [Clarity, Spec §FR-012]
- [ ] CHK030 — Is the googleRating clamping range (1.0–5.0) and clamping behavior (below 1 → 1, above 5 → 5) specified? [Clarity, Spec §FR-012a]
- [ ] CHK031 — Is the categories truncation limit (max 10 kept, additional truncated) defined? [Completeness, Spec §FR-012b]
- [ ] CHK032 — Is the requirement that wilaya selection is mandatory before upload explicitly stated as a UI gate? [Completeness, Spec §FR-009]
- [ ] CHK033 — Are import batch tracking fields (fileName, wilaya, timestamp, importedCount, skippedCount, duplicateCount, errorCount) fully enumerated? [Completeness, Spec §FR-014]
- [ ] CHK034 — Is the import report structure (per-row outcomes, summary counts, error details) specified? [Clarity, Spec §FR-015]
- [ ] CHK035 — Is the behavior for re-importing the same file defined (duplicate detection on subsequent uploads)? [Edge Case, Spec §Edge Cases]
- [ ] CHK036 — Is the behavior for partially failed imports (some rows succeed, some fail) clearly defined? [Coverage, Spec §Edge Cases]
- [ ] CHK037 — Is the exact 10 MB file size boundary behavior specified (10 MB accepted, 10 MB + 1 byte rejected)? [Edge Case, Spec §Edge Cases]

---

## Call Popup State Machine

- [ ] CHK038 — Is the non-dismissable modal requirement (cannot be closed until form submitted) unambiguously specified? [Clarity, Spec §FR-027]
- [ ] CHK039 — Is the X button visibility rule (hidden until after successful submission) explicitly stated? [Completeness, Spec §FR-027]
- [ ] CHK040 — Is Step 1 (`didRespond` as required boolean) clearly defined as the entry point? [Completeness, Spec §FR-028]
- [ ] CHK041 — Is Step 2a (`noResponseReason` required when didRespond=false) with all enum values (OUT_OF_COVERAGE, NOT_RESPONDING, HUNG_UP, OTHER) enumerated? [Completeness, Spec §FR-028]
- [ ] CHK042 — Is the `otherReasonNote` conditional requirement (min 10 chars when reason=OTHER) quantified? [Clarity, Spec §FR-028]
- [ ] CHK043 — Is Step 2b (`businessExistence` required when didRespond=true) with all enum values (EXISTS, WRONG_NUMBER, WRONG_BUSINESS) enumerated? [Completeness, Spec §FR-028]
- [ ] CHK044 — Is the `wrongNote` conditional requirement (min 10 chars when WRONG_NUMBER or WRONG_BUSINESS) quantified? [Clarity, Spec §FR-028]
- [ ] CHK045 — Is Step 3 (`activityMatch` required when businessExistence=EXISTS) with enum values (SAME_ACTIVITY, DIFFERENT_ACTIVITY) specified? [Completeness, Spec §FR-028]
- [ ] CHK046 — Is Step 3b (`interest` required when activityMatch=SAME_ACTIVITY) defined, and are the interest level enum values enumerated? [Clarity, Spec §FR-028, Ambiguity]
- [ ] CHK047 — Is Step 4 (`leadScore` 1–10 integer required when businessExistence=EXISTS) specified with exact range and type? [Clarity, Spec §FR-028]
- [ ] CHK048 — Is the submit button disabled state rule (disabled until current conditional path validates via Zod) specified for all branching paths? [Completeness, Spec §FR-029]
- [ ] CHK049 — Is the atomic cascade on submit (callLog → business status update → session counter increment → lastActionAt update → auditLog) documented as a requirement? [Completeness, Spec §FR-030]
- [ ] CHK050 — Are all business status transitions triggered by call submission (UNTREATED→IN_PROGRESS on first call) defined? [Consistency, Spec §FR-030, §FR-019a]
- [ ] CHK051 — Is the mobile rendering requirement (bottom sheet drawer below 768px) specified for the call popup? [Completeness, Spec §FR-031]
- [ ] CHK052 — Is the edge case of auto-absent during active call popup addressed in requirements? [Edge Case, Spec §Edge Cases]
- [ ] CHK053 — Is the edge case of 24-hour window expiry mid-call addressed in requirements? [Edge Case, Spec §Edge Cases]
- [ ] CHK054 — Are the interest level enum values explicitly listed, or is this left ambiguous? [Ambiguity, Spec §FR-028]

---

## Presence System

- [ ] CHK055 — Is the CLOCK_IN behavior (create Session document, set isPresent=true) fully specified? [Completeness, Spec §FR-037, §FR-040]
- [ ] CHK056 — Is the CLOCK_OUT behavior (end session with autoEnded=false) specified distinctly from auto-absent? [Clarity, Spec §FR-040]
- [ ] CHK057 — Is the cron job interval (every 2 minutes) and inactivity threshold (10 minutes) for auto-absent quantified? [Clarity, Spec §FR-039]
- [ ] CHK058 — Is the auto-absent behavior (autoEnded=true, isPresent=false, session ended) distinguished from manual clock-out? [Consistency, Spec §FR-039, §FR-040]
- [ ] CHK059 — Is the requirement that every authenticated API call from a present worker updates `lastActionAt` explicitly stated? [Completeness, Spec §FR-039]
- [ ] CHK060 — Is the presence gate for data visibility (workers must be present to see data grid) clearly specified with the exact empty-state message? [Clarity, Spec §FR-041, §FR-036d]
- [ ] CHK061 — Are all session document fields (userId, startedAt, endedAt, autoEnded, callsLogged, recordsTreated, lastActionAt, isPresent) enumerated? [Completeness, Spec §FR-040]
- [ ] CHK062 — Is the worst-case detection latency (10 min threshold + 2 min cron = ~12 min) documented so stakeholders understand the tolerance? [Measurability, Spec §SC-009]
- [ ] CHK063 — Is the edge case of deactivation of a present worker addressed (immediate session end, sign-out on next request)? [Edge Case, Spec §Edge Cases]
- [ ] CHK064 — Is cron job authentication (secret header validation) specified as a security requirement? [Coverage, Gap]

---

## Data Visibility

- [ ] CHK065 — Are CC worker visibility rules (assigned only, treated disappears after 24h from `treatedAt`) precisely defined with the time calculation? [Clarity, Spec §FR-035, §FR-036b]
- [ ] CHK066 — Are Commercial agent visibility rules (assigned only, treated persists forever) explicitly stated as distinct from CC rules? [Consistency, Spec §FR-036, §FR-036c]
- [ ] CHK067 — Is the Admin visibility rule (all records always visible regardless of assignment/treatment) specified? [Completeness, Spec §FR-036a]
- [ ] CHK068 — Is the rule that unassigned records are only visible to Admin explicitly stated? [Completeness, Spec §FR-034, §FR-036a]
- [ ] CHK069 — Is the inter-worker isolation rule (workers can never see other workers' records) specified as a security boundary? [Coverage, Spec §FR-036b, §FR-036c]
- [ ] CHK070 — Are data visibility rules specified as server-side query filters, not merely client-side UI hiding? [Clarity, Spec §FR-034]
- [ ] CHK071 — Is the 24-hour treatment window clearly defined as starting from `treatedAt` timestamp, not from assignment or call time? [Clarity, Spec §FR-035]
- [ ] CHK072 — Is the visibility behavior for reassigned businesses (worker A loses visibility, worker B gains it) defined? [Coverage, Spec §US2 Acceptance Scenario 3]
- [ ] CHK073 — Is the wilaya scope constraint (workers only see businesses in their assigned wilayas) specified as a data filter? [Coverage, Spec §FR-043, §SC-007]

---

## UI/UX — Data Grid

- [ ] CHK074 — Are all required data grid columns (Select, BIZ ID, Business Name, Phone, Category, District, Wilaya, Rating, Status, Assigned To, Lead Score, Last Call, Actions) enumerated? [Completeness, Spec §FR-016]
- [ ] CHK075 — Are column sorting requirements specified (which columns are sortable, default sort order)? [Gap]
- [ ] CHK076 — Are all 12+ filter types in the filter panel enumerated and defined? [Completeness, Spec §FR-018]
- [ ] CHK077 — Is the mobile card view breakpoint (below 768px) and card content layout specified? [Clarity, Spec §FR-021]
- [ ] CHK078 — Are pagination options (10, 25, 50 per page) and default page size defined? [Completeness, Spec §FR-022]
- [ ] CHK079 — Is the debounced search (300ms delay) on businessName and phoneNumber quantified? [Clarity, Spec §FR-017]
- [ ] CHK080 — Are status badge color mappings (UNTREATED=amber, IN_PROGRESS=blue, TREATED=green, ARCHIVED=gray) specified? [Completeness, Spec §FR-019]
- [ ] CHK081 — Is row selection for bulk assignment explicitly linked to the assignment workflow? [Consistency, Spec §FR-020, §FR-032]
- [ ] CHK082 — Are URL search params for shareable/persistent filters specified as a requirement? [Gap]
- [ ] CHK083 — Is the empty state behavior when no businesses match filters defined? [Edge Case, Spec §Edge Cases]

---

## UI/UX — Layout & Navigation

- [ ] CHK084 — Is the business detail split layout (metadata left, activity tabs right) specified with column proportions? [Clarity, Spec §FR-023]
- [ ] CHK085 — Are all three activity tabs (Call History timeline, Comments thread, Notes board) defined with their display format? [Completeness, Spec §FR-024]
- [ ] CHK086 — Is the navbar specification (64px height, present button, session timer, profile dropdown, breadcrumbs) complete? [Completeness, Spec §FR-063]
- [ ] CHK087 — Is the sidebar specification (260px expanded, 64px collapsed, role-conditional menu items) defined with collapse behavior? [Completeness, Spec §FR-064]
- [ ] CHK088 — Are the role-conditional sidebar items specified (which items appear for ADMIN vs CC vs COMMERCIAL)? [Coverage, Spec §FR-064]
- [ ] CHK089 — Is the mobile navigation pattern (hamburger menu + bottom navigation bar) specified with breakpoint? [Completeness, Spec §FR-065]
- [ ] CHK090 — Is the 4px spacing grid requirement applied consistently throughout the design system? [Consistency, Spec §FR-062]
- [ ] CHK091 — Are WCAG AA compliance requirements specified with concrete testing criteria? [Measurability, Spec §FR-061, §SC-014]
- [ ] CHK092 — Are minimum touch target dimensions (48px height) specified for all interactive elements? [Gap, Accessibility]
- [ ] CHK093 — Is click-to-call functionality on mobile devices specified for the business detail page? [Completeness, Spec §FR-026]
- [ ] CHK094 — Are the design tokens (color palette, typography scale, shadow levels, border radii, z-index scale) fully enumerated? [Completeness, Spec §FR-066]
- [ ] CHK095 — Is the z-index scale (base 0 through toast 70) specified with named layers? [Clarity, Plan §Design Tokens]

---

## Performance & Analytics Dashboard

- [ ] CHK096 — Are all KPI dashboard cards (Total Businesses, Treated, Untreated, In Progress, Active Workers) enumerated? [Completeness, Spec §FR-046]
- [ ] CHK097 — Are time range selector options (Today, This Week, This Month, Custom) specified? [Completeness, Spec §FR-047]
- [ ] CHK098 — Is the bar chart requirement (calls per worker per day) specified with axis definitions? [Clarity, Spec §FR-048]
- [ ] CHK099 — Are both donut chart requirements (outcome distribution, interest distribution) defined with their data sources? [Completeness, Spec §FR-049]
- [ ] CHK100 — Is the top workers table ranking criterion (sorted by treated count with average lead score) specified? [Clarity, Spec §FR-050]
- [ ] CHK101 — Is the worker detail performance view (date-based: calls, treated, lead scores, session hours) specified? [Completeness, Spec §FR-045]
- [ ] CHK102 — Is the dashboard load time target (<3 seconds for 30-day window) quantified? [Measurability, Spec §SC-005]
- [ ] CHK103 — Are empty-state requirements for the dashboard (no data for selected time range) defined? [Gap, Edge Case]

---

## Testing Requirements

- [ ] CHK104 — Are unit test coverage requirements (80% with Jest + Testing Library) specified with pass criteria? [Measurability, Plan §Testing]
- [ ] CHK105 — Are component test coverage requirements (70%) specified separately from unit tests? [Clarity, Plan §Testing]
- [ ] CHK106 — Are integration test coverage requirements (75% with Jest + Supertest) specified? [Measurability, Plan §Testing]
- [ ] CHK107 — Are E2E test requirements (Playwright, key flows) specified with which flows must be covered? [Coverage, Gap]
- [ ] CHK108 — Are call popup validation path tests specified for all branching decision tree paths? [Coverage, Spec §FR-028]
- [ ] CHK109 — Are role-based access tests specified (403 for unauthorized access across all endpoint categories)? [Coverage, Spec §FR-069]
- [ ] CHK110 — Are import deduplication tests specified (same wilaya duplicate rejected, different wilaya allowed)? [Coverage, Spec §FR-012]
- [ ] CHK111 — Is the 24-hour CC treated record disappear rule testable with defined input/output criteria? [Measurability, Spec §FR-035]
- [ ] CHK112 — Is the auto-absent detection (10 min inactivity + 2 min cron) testable with timing assertions? [Measurability, Spec §FR-039]
- [ ] CHK113 — Are the "key flows" for E2E testing enumerated, or left undefined? [Ambiguity, Plan §Testing]
- [ ] CHK114 — Are performance test requirements (grid <2s for 100K records, import 1K rows <30s, dashboard <3s) specified as testable assertions? [Measurability, Spec §SC-001, §SC-003, §SC-005]

---

## Database Schema & Indexing

- [ ] CHK115 — Are all 9 collections (users, businesses, callLogs, comments, notes, assignments, auditLogs, sessions, importBatches) enumerated with their schemas? [Completeness, Data Model]
- [ ] CHK116 — Is the compound unique index (businesses.phoneNumber + wilayaCode) specified at database level? [Completeness, Data Model §E-002]
- [ ] CHK117 — Is the unique index on businesses.bizId specified? [Completeness, Data Model §E-002]
- [ ] CHK118 — Is the text index on businesses (businessName + phoneNumber) specified for search? [Completeness, Data Model §E-002]
- [ ] CHK119 — Are compound indexes for filtered queries (assignedTo+status, wilayaCode, status) specified? [Completeness, Data Model §E-002]
- [ ] CHK120 — Is the singleton Mongoose connection pattern specified as an architectural requirement? [Completeness, Plan §Architecture]
- [ ] CHK121 — Are all entity field types, constraints, and defaults documented in the data model? [Completeness, Data Model]
- [ ] CHK122 — Are index specifications consistent between data-model.md and plan.md references? [Consistency]
- [ ] CHK123 — Are the AuditLog model constraints (no update/delete methods) specified at the model level? [Completeness, Data Model §E-007]
- [ ] CHK124 — Are all CallLog outcome sub-schema conditional validation rules (didRespond branches) fully documented? [Completeness, Data Model §E-003]

---

## Assignment System

- [ ] CHK125 — Is the bulk assignment workflow (select rows → modal → pick worker → confirm) fully specified? [Completeness, Spec §FR-032]
- [ ] CHK126 — Is the HTTP 422 rejection for assigning to inactive/deactivated users specified? [Completeness, Spec §FR-032]
- [ ] CHK127 — Is the reassignment behavior (overwrite assignedTo, both assignments recorded in history) defined? [Clarity, Spec §FR-032, §FR-033]
- [ ] CHK128 — Are assignment history tracking fields (assigner, assignee, timestamp, businessIds) specified? [Completeness, Spec §FR-033]
- [ ] CHK129 — Is the concurrent assignment conflict resolution (last write wins, both events recorded) defined? [Edge Case, Spec §Edge Cases]

---

## User Management

- [ ] CHK130 — Are all Admin user management capabilities (create, edit, deactivate) specified? [Completeness, Spec §FR-042]
- [ ] CHK131 — Is the wilaya scope assignment per worker specified as a data access filter? [Clarity, Spec §FR-043]
- [ ] CHK132 — Are worker card display fields (presence status, session timer, daily performance stats) enumerated? [Completeness, Spec §FR-044]
- [ ] CHK133 — Is the worker detail page performance view specified with which metrics are shown? [Completeness, Spec §FR-045]
- [ ] CHK134 — Is the deactivated user sign-in denial behavior specified? [Completeness, Spec §US7 Acceptance Scenario 4]
- [ ] CHK135 — Is the password reset mechanism (Admin-only, no self-service) explicitly documented? [Completeness, Spec §Assumptions]

---

## Export System

- [ ] CHK136 — Is the export format (.xlsx) and field selection capability specified? [Completeness, Spec §FR-055, §FR-056]
- [ ] CHK137 — Is the filter scope application to exports (exported data matches current grid filters) specified? [Consistency, Spec §FR-057]
- [ ] CHK138 — Is the import template download requirement specified with expected column headers? [Completeness, Spec §FR-058]
- [ ] CHK139 — Is the export accuracy criteria (100% of matching records with selected fields) measurable? [Measurability, Spec §SC-012]

---

## Cross-Cutting Concerns

- [ ] CHK140 — Are all 14 success criteria measurable and technology-agnostic? [Measurability, Spec §SC-001 through §SC-014]
- [ ] CHK141 — Are all 9 edge cases addressed with defined system behavior? [Coverage, Spec §Edge Cases]
- [ ] CHK142 — Are all 11 assumptions documented and validated against requirements? [Completeness, Spec §Assumptions]
- [ ] CHK143 — Is the concurrent user capacity (50 users) specified with performance degradation criteria? [Measurability, Spec §SC-013]
- [ ] CHK144 — Are mobile-first responsive breakpoints (xs, sm, md, lg, xl, 2xl) enumerated with pixel values? [Clarity, Spec §FR-060]
- [ ] CHK145 — Is the atomic design architecture (atoms, molecules, organisms, templates) specified with component categorization? [Completeness, Spec §FR-059]
- [ ] CHK146 — Are the interest level enum values fully enumerated in the spec, or only referenced without listing? [Ambiguity, Spec §FR-028]
- [ ] CHK147 — Is the business status transition flow (UNTREATED→IN_PROGRESS→TREATED→ARCHIVED) consistent between spec, data model, and plan? [Consistency, Spec §FR-019a, Data Model §E-002]
- [ ] CHK148 — Are error handling requirements for API failures (network errors, timeouts, server errors) defined for the client-side? [Gap, Non-Functional]
- [ ] CHK149 — Is the timezone requirement (Algeria UTC+1) specified for all date/time operations? [Completeness, Spec §Assumptions]
- [ ] CHK150 — Is rate limiting or request throttling specified as a security/performance requirement? [Gap, Non-Functional]

---

## Notes

- Check items off as completed: `[x]`
- Items marked `[Gap]` indicate requirements that may be missing from the spec entirely
- Items marked `[Ambiguity]` indicate requirements that exist but lack specificity
- Items marked `[Edge Case]` verify that boundary conditions are addressed
- Cross-reference traceability: `Spec §FR-XXX` = spec.md, `Data Model §E-XXX` = data-model.md, `Plan §XXX` = plan.md
- 150 items across 14 categories; ≥80% include traceability references
