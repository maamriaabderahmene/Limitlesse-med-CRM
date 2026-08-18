# Prompt 11 — Full Survey Flow Audit: Scrape, Document, and Diagnose All Layers

## Purpose
This is a **pure diagnostic prompt**. It makes **zero code changes**.
Its only output is a structured audit report (`AUDIT_REPORT.md`) that
documents every file, every bug, every missing piece, and every
inconsistency found across the entire survey system. The fix prompts
(12–N) will be generated from this report.

## Known Reported Symptoms
These are the symptoms that triggered this audit. The audit must
find and document the **root cause** of each one, not just acknowledge it.

| # | Symptom |
|---|---------|
| S1 | Clients page shows "Something went wrong" on load |
| S2 | Creating a survey with no client — responses are not assigned to any client and don't appear in the client's survey tab |
| S3 | The public survey link (branded, no-auth) is not working correctly |
| S4 | Answer auto-assignment via phone matching is not working |
| S5 | Clicking "Preview" on a survey type — questions do not appear |

---

## Instructions for the Agent

Read every file listed in each section fully. Do not skim.
After reading, fill in the `AUDIT_REPORT.md` template at the end.
Do not fix anything. Do not suggest fixes inline. Only document findings.

---

## Section 1 — Data Layer Audit

### 1.1 MongoDB Models

Read each model fully. For each field, note: name, type, required,
default, index, ref, and whether it matches what the UI/API expects.

**Files to read:**
```
models/Client.ts
models/Business.ts
models/Survey.ts
models/SurveyType.ts
models/SurveyResponse.ts
models/User.ts
```

**Check for each model:**
- [ ] Does `phoneNumber` still exist as a string field anywhere? (should be `phoneNumbers: string[]` after Prompt 07)
- [ ] Does `SurveyResponse` have `clientId` and `respondentPhone` fields? (added in Prompt 08)
- [ ] Does `Survey` have a `clientId` field? What is its type and is it nullable?
- [ ] Does `SurveyType` question schema include `PHONE` in the type enum? (added in Prompt 06)
- [ ] Does `Client` model have `phoneNumbers: string[]` with pre-save normalization hook?
- [ ] Does `Survey` model have `publicSlug` field?
- [ ] Does `SurveyResponse` have a `surveyId` ref that populates correctly?
- [ ] Check ALL index definitions — are there any unique index conflicts after the phoneNumber→phoneNumbers migration?
- [ ] Does the `ISurvey` interface in `models/Survey.ts` use `SurveyStatus` enum (not the removed string union)?
- [ ] Does `models/Survey.ts` still have the removed `export type SurveyStatus` alias or was it properly deleted?

**Document in report:**
- Exact field name, type, index for every field that differs from expected
- Any `phoneNumber` (singular) references still in model files
- Any TypeScript compilation error you would expect from the model files alone

---

### 1.2 Mongoose Schema vs TypeScript Interface Alignment

For each model, check that the Mongoose schema fields match the TypeScript interface exactly (same field names, no extra fields in schema that aren't in interface, no missing fields).

**Pay special attention to:**
- `Client`: interface `phoneNumbers` vs schema field name
- `SurveyResponse`: interface `clientId`, `respondentPhone` vs schema
- `Survey`: interface `clientId` optional vs schema required
- `SurveyType`: `IQuestion.type` union vs schema enum array

---

## Section 2 — API Routes Audit

Read every API route file in the survey system.

**Files to read:**
```
app/api/survey-types/route.ts
app/api/survey-types/[id]/route.ts
app/api/surveys/route.ts
app/api/surveys/[id]/route.ts
app/api/surveys/[id]/publish/route.ts
app/api/surveys/[id]/close/route.ts
app/api/survey-results/route.ts
app/api/survey-analytics/route.ts
app/api/survey-responses/export/route.ts
app/api/survey-responses/export/excel/route.ts
app/api/survey-responses/[id]/assign-client/route.ts
app/api/public/surveys/[slug]/route.ts
app/api/public/surveyclient/[id]/route.ts
app/api/clients/route.ts
app/api/clients/[id]/route.ts
```

**For each route, check:**

#### survey-types/route.ts (GET, POST)
- [ ] GET: does it query `isActive: true` or return all including archived?
- [ ] POST: is `surveyTypeSchema` from `lib/validators/survey.ts` actually imported and used?
- [ ] POST: does `genQuestionId()` exist and is it imported?
- [ ] POST: does `genSurveyTypeId()` exist and is it imported?
- [ ] POST: does `createAuditLog` use correct `AuditAction.SURVEY_TYPE_CREATE` and `TargetType`?

#### survey-types/[id]/route.ts (GET, PATCH, DELETE)
- [ ] Does this file EXIST? (it was created in Prompt 01 — verify it's actually there)
- [ ] GET: queries by `surveyTypeId` (custom field) not `_id`?
- [ ] PATCH: uses `surveyTypeSchema.safeParse`?
- [ ] DELETE: soft-deletes (`isActive: false`) — does NOT remove from DB?
- [ ] All three handlers: `requireRole(Role.ADMIN)` present?

#### surveys/route.ts (GET, POST)
- [ ] POST: does it handle `clientId: null` (optional client from Prompt 06)?
- [ ] POST: `genSurveyId()` and `genPublicSlug()` — do both exist?
- [ ] GET: does it populate `clientId` on the survey for the list view?
- [ ] GET: does it populate `surveyTypeId` (for the title)?
- [ ] GET for COMMERCIAL role: does it filter to only show surveys created by that user?
- [ ] POST: is the newly created survey returned with the `publicUrl`?

#### surveys/[id]/publish/route.ts and close/route.ts
- [ ] Ownership check added (Prompt 01 Fix 3): `Role.ADMIN || createdBy === user.id`?
- [ ] `Role` imported from `@/types`?
- [ ] `requireAuth()` destructures `user`?

#### public/surveys/[slug]/route.ts
- [ ] GET: finds by `publicSlug` and populates `surveyTypeId`?
- [ ] GET: checks status is `PUBLISHED`?
- [ ] GET: checks `expiresAt`?
- [ ] POST: extracts PHONE answer and calls `normalizePhone`? (added Prompt 08)
- [ ] POST: tries `Client.findOne({ phoneNumbers: normalizedPhone })`? (Prompt 08)
- [ ] POST: sets `respondentPhone` and `clientId` on `SurveyResponse.create()`? (Prompt 08)
- [ ] POST: rate limiting implemented?
- [ ] POST: increments `survey.responsesCount`?

#### public/surveyclient/[id]/route.ts
- [ ] Does this file EXIST? (created in Prompt 09)
- [ ] GET: validates `mongoose.Types.ObjectId.isValid(params.id)`?
- [ ] GET: finds by `_id` (not slug)?
- [ ] POST: is the POST handler fully implemented or is it a stub/comment?
- [ ] POST: does it include Prompt 08's phone matching logic?

#### survey-results/route.ts
- [ ] Populates response-level `clientId` on `SurveyResponse`? (added Prompt 08)
- [ ] Populates `surveyId` with nested `clientId`, `createdBy`, `surveyTypeId`?

#### clients/route.ts and clients/[id]/route.ts
- [ ] GET list: any reference to `phoneNumber` (singular) instead of `phoneNumbers`?
- [ ] POST create: validates `phoneNumbers` array (Prompt 07)?
- [ ] PATCH update: validates `phoneNumbers` array?
- [ ] Does the Clients GET route have any aggregation or join that could cause "Something went wrong" (S1)?
- [ ] Check for any `$lookup`, `.populate()`, or index that might fail after the phoneNumber migration
- [ ] Check error handling — is there a try/catch, and what does it return on DB error?

#### survey-responses/[id]/assign-client/route.ts
- [ ] Does this file EXIST? (created in Prompt 08)
- [ ] POST: finds response by `responseId` (custom field) not `_id`?
- [ ] POST: adds phone to `client.phoneNumbers` only if not already present?
- [ ] POST: bulk-updates other unmatched responses with same phone?

**Document in report:**
- For each missing file: state it's missing
- For each missing logic block: quote the line(s) around where it should be and what's absent
- For any import that doesn't exist: flag it

---

## Section 3 — Utility & Service Layer Audit

**Files to read:**
```
lib/utils/phone.ts
lib/utils/roleGuard.ts
lib/utils/apiResponse.ts
lib/utils/idGen.ts
lib/audit.ts
lib/validators/survey.ts
lib/validators/client.ts
lib/validators/import.ts
lib/services/surveyAnalytics.ts
lib/db.ts
lib/rateLimit.ts
```

**Check:**
- [ ] `lib/utils/phone.ts` EXISTS with `normalizePhone`, `phonesMatch`, `findPhoneInArray`, `formatPhoneDisplay`?
- [ ] `normalizePhone` handles `+213 0772...` → `+213772...` (remove leading 0 after country code)?
- [ ] `lib/validators/survey.ts`: `surveyTypeSchema` exported? Does it include `PHONE` in question type enum?
- [ ] `lib/validators/client.ts`: uses `phoneNumbers: z.array(...)` (not `phoneNumber: z.string()`)?
- [ ] `lib/validators/import.ts`: import row validator still uses `phoneNumber` (single) and notes conversion to array?
- [ ] `lib/utils/idGen.ts`: exports `genSurveyTypeId`, `genQuestionId`, `genSurveyId`, `genPublicSlug`, `genResponseId`?
- [ ] `lib/audit.ts`: `createAuditLog` accepts `SURVEY_TYPE_CREATE`, `SURVEY_TYPE_UPDATE`, `SURVEY_TYPE_DELETE`, `SURVEY_CREATE`, `SURVEY_RESPONSE_SUBMIT`?
- [ ] `lib/rateLimit.ts`: exists and is importable in edge/api routes?

---

## Section 4 — Frontend Pages Audit

**Files to read:**
```
app/(dashboard)/surveys/page.tsx
app/(dashboard)/surveys/new/page.tsx
app/(dashboard)/surveys/results/page.tsx
app/(dashboard)/surveys/results/[id]/page.tsx
app/(dashboard)/surveys/analytics/page.tsx
app/(dashboard)/survey-types/page.tsx
app/(dashboard)/survey-types/[id]/edit/page.tsx
app/(dashboard)/clients/page.tsx
app/(dashboard)/clients/[id]/page.tsx
app/(dashboard)/businesses/page.tsx
app/(dashboard)/businesses/[id]/page.tsx
app/surveys/[slug]/page.tsx
app/surveys/[slug]/layout.tsx
app/surveyclient/[id]/page.tsx
app/surveyclient/[id]/layout.tsx
```

**For each page, check:**

#### surveys/page.tsx
- [ ] `statusColors` uses `DRAFT | PUBLISHED | CLOSED | EXPIRED` (not old values)?

#### surveys/new/page.tsx
- [ ] Client field is optional (Prompt 06 Fix 2)?
- [ ] Submit only requires `surveyTypeId` (not client)?
- [ ] `clientId: selectedClient?._id ?? null` in payload?

#### survey-types/page.tsx
- [ ] Archive button passes `params.row.surveyTypeId` (not `params.id`)?
- [ ] DataGrid `getRowId` confirmed — what field does it use?

#### survey-types/[id]/edit/page.tsx
- [ ] `loadQuestions` and `loadSteps` called in `useEffect`? (Prompt 02 Fix 2)
- [ ] `reset()` called on cleanup?

#### surveys/results/page.tsx
- [ ] Shows "No Client" when `clientId` is null? (Prompt 08 Fix 4)
- [ ] `respondentPhone` column present?
- [ ] `clientName` valueGetter navigates both direct `row.clientId` AND nested `row.surveyId.clientId`?

#### surveys/results/[id]/page.tsx
- [ ] Client assignment section renders when `!response?.clientId`? (Prompt 08 Fix 5)
- [ ] Calls `POST /api/survey-responses/${responseId}/assign-client`?
- [ ] Shows warning alert with respondent phone?

#### clients/page.tsx
- [ ] Column uses `phoneNumbers` array (Prompt 07)?
- [ ] `valueGetter` joins array correctly (`phoneNumbers.join(', ')` or first element)?
- [ ] Any reference to `phoneNumber` (singular) in column definitions?

#### clients/[id]/page.tsx
- [ ] Detail page shows `phoneNumbers` array?
- [ ] Any reference to `phoneNumber` (singular)?

#### app/surveys/[slug]/page.tsx (public survey)
- [ ] PHONE question type renders `MuiTelInput`?
- [ ] `mui-tel-input` actually installed (check `package.json`)?
- [ ] Time estimate is dynamic (Prompt 04 Fix 2)?

#### app/surveyclient/[id]/page.tsx
- [ ] Does this file EXIST?
- [ ] If it exists: does it call `/api/public/surveyclient/${id}` (not slug)?
- [ ] Does it use `params.id`?
- [ ] PHONE question renders with `MuiTelInput`?

#### app/surveyclient/[id]/layout.tsx
- [ ] Does this file EXIST?
- [ ] MM Pharma branding present (logo, header, footer)?

**For S5 — Preview bug specifically:**
Read `components/organisms/survey/SurveyTypePreview.tsx` and `store/useSurveyBuilderStore.ts`:
- [ ] Does the store have `loadQuestions` and `loadSteps` methods? (Prompt 02 Step A)
- [ ] Does the preview component show placeholder when `questions.length === 0`? (Prompt 03 Fix 5)
- [ ] When viewing a survey type (not editing), where do the questions come from? Is there a `useSurveyTypeDetail` call that populates the store?
- [ ] On the survey-types LIST page (`/survey-types`), what triggers the preview? Does it actually fetch the full question list or just uses what's in the row data (which might not include questions)?

---

## Section 5 — Hooks Layer Audit

**Files to read:**
```
hooks/useSurveyTypes.ts
hooks/useSurveys.ts
hooks/useSurveyExport.ts
hooks/useClients.ts
hooks/useBusinesses.ts
```

**Check:**
- [ ] `useSurveyTypeDetail(id)` calls `GET /api/survey-types/${id}`?
- [ ] `useArchiveSurveyType` calls `DELETE /api/survey-types/${id}` where `id` is `surveyTypeId`?
- [ ] `useUpdateSurveyType` calls `PATCH /api/survey-types/${id}`?
- [ ] `useCreateSurvey` sends `clientId: null` when no client selected?
- [ ] `useSurveyExport` hooks use `credentials: 'include'`?
- [ ] `useClients()` — what query params does it pass? Does it call the right endpoint?
- [ ] `useClients()` — what error handling does it have? Could a 500 from the clients API cause S1?

---

## Section 6 — Store Layer Audit

**Files to read:**
```
store/useSurveyBuilderStore.ts
```

**Check:**
- [ ] `loadQuestions(questions: Question[])` method exists?
- [ ] `loadSteps(steps: QuestionStep[])` method exists?
- [ ] `reset()` method clears both `questions` and `steps`?
- [ ] `questions` initial state is `[]`?
- [ ] `addQuestion(type)` auto-generates `questionId`?

---

## Section 7 — Component Layer Audit

**Files to read:**
```
components/organisms/survey/SurveyTypeBuilder.tsx
components/organisms/survey/SurveyTypePreview.tsx
components/molecules/QuestionCard.tsx
components/atoms/QuestionTypeSelect.tsx
```

**Check:**
- [ ] `SurveyTypeBuilder.tsx`: quick-add chips include all 8 types including `PHONE` and `DATE`? (Prompt 04 + 06)
- [ ] `SurveyTypeBuilder.tsx`: no dead `mutation` variable?
- [ ] `SurveyTypePreview.tsx`: shows placeholder when `questions.length === 0`?
- [ ] `SurveyTypePreview.tsx`: PHONE renders `<TextField type="tel" />`?
- [ ] `QuestionCard.tsx`: includes PHONE as a selectable type?
- [ ] `QuestionTypeSelect.tsx`: includes PHONE in the options list?

---

## Section 8 — Routing & Middleware Audit

**Files to read:**
```
middleware.ts
app/surveyclient/[id]/page.tsx  (already read above)
```

**Check:**
- [ ] `/surveyclient/` path is in the public allowlist?
- [ ] `/api/public/surveyclient/` is in the public API allowlist?
- [ ] `/api/public/surveys/` is in the allowlist?
- [ ] Does middleware correctly skip auth for the new routes?

---

## Section 9 — Types Audit

**Files to read:**
```
types/index.ts
```

**Check:**
- [ ] `QuestionType` enum includes `PHONE`?
- [ ] `SurveyStatus` is an enum (not a removed type alias)?
- [ ] `AuditAction` includes all survey-related actions?
- [ ] `Role` enum values match what `requireRole` expects?
- [ ] `TargetType` enum includes survey-related targets?

---

## Section 10 — Package & Config Audit

**Files to read:**
```
package.json
tsconfig.json
next.config.js (or next.config.mjs)
```

**Check:**
- [ ] `mui-tel-input` in `dependencies`? (required by Prompt 06 Fix 3g)
- [ ] TypeScript `strict` mode on?
- [ ] Any `paths` aliases that could break imports (`@/lib/utils/phone`, `@/models/*`)?
- [ ] `next.config` — any rewrites that affect `/api/public/*` or `/surveyclient/*`?

---

## Section 11 — Migration Script Audit

**Files to read:**
```
scripts/migrate-phone-to-array.ts
```

**Check:**
- [ ] Script EXISTS?
- [ ] Has it been RUN? (Check if any document in DB still has `phoneNumber` singular — can be inferred by whether the Client model throws on load)
- [ ] Script drops old indexes safely (try/catch around `dropIndex`)?
- [ ] Script is idempotent (safe to run twice)?

---

## Output Template — AUDIT_REPORT.md

After reading all files above, produce the following report. Fill in every section. Do not leave sections blank — write "✅ OK" if no issues found, or describe the exact issue.

```markdown
# BizTrack CRM — Survey System Audit Report
**Date:** [today]
**Auditor:** Automated diagnostic (Prompt 11)

---

## PART 1: ROOT CAUSE ANALYSIS OF REPORTED SYMPTOMS

### S1 — Clients Page "Something Went Wrong"
**Root cause:**
**File(s):**
**Line(s):**
**Evidence:**

### S2 — Survey Without Client Not Appearing in Client's Survey Tab
**Root cause:**
**File(s):**
**Line(s):**
**Evidence:**
**Note:** Also document whether the "client's survey tab" feature even exists yet, or if it needs to be built.

### S3 — Public Branded Survey Link Not Working
**Root cause:**
**File(s):**
**Line(s):**
**Evidence:**
**Sub-issues:**
- API route exists? Y/N
- Frontend page exists? Y/N
- Layout/branding exists? Y/N
- Middleware allowlist correct? Y/N
- POST submission handler complete? Y/N

### S4 — Phone-Based Answer Assignment Not Working
**Root cause:**
**File(s):**
**Line(s):**
**Evidence:**
**Sub-issues:**
- `normalizePhone` utility exists? Y/N
- Migration from `phoneNumber` to `phoneNumbers` ran? Y/N (inferred)
- Client matching in POST handler implemented? Y/N
- `assign-client` route exists? Y/N

### S5 — Preview Questions Not Appearing
**Root cause:**
**File(s):**
**Line(s):**
**Evidence:**

---

## PART 2: COMPLETE BUG INVENTORY

List every bug found, even if not in the reported symptoms.

### Critical (Breaks core functionality)
| # | File | Line | Description | Severity |
|---|------|------|-------------|----------|
| C1 | | | | CRITICAL |

### Important (Feature doesn't work as intended)
| # | File | Line | Description | Severity |
|---|------|------|-------------|----------|
| I1 | | | | IMPORTANT |

### Minor (Visual, DX, or edge case)
| # | File | Line | Description | Severity |
|---|------|------|-------------|----------|
| M1 | | | | MINOR |

---

## PART 3: MISSING FILES INVENTORY

List every file that should exist (per Prompts 01–10) but does NOT.

| Expected File | Introduced In | Impact |
|---------------|---------------|--------|
| | | |

---

## PART 4: INCOMPLETE IMPLEMENTATIONS

List every file that EXISTS but has a stub, TODO, or partial implementation.

| File | Issue | Introduced In |
|------|-------|---------------|
| | | |

---

## PART 5: DATA LAYER INCONSISTENCIES

### phoneNumber → phoneNumbers Migration Status
- Client model updated: Y/N
- Business model updated: Y/N
- Migration script exists: Y/N
- Migration script has been run: [INFERRED: Y/N — reason]
- API routes updated: Y/N
- Frontend updated: Y/N
- Validators updated: Y/N

### SurveyResponse Schema Status
- `clientId` field present: Y/N
- `respondentPhone` field present: Y/N
- Index on `respondentPhone`: Y/N

### SurveyType Question Types
- `PHONE` in TypeScript enum: Y/N
- `PHONE` in Mongoose schema enum: Y/N
- `PHONE` in Zod validator: Y/N
- `PHONE` in builder quick-add: Y/N
- `PHONE` in public form renderer: Y/N

---

## PART 6: TYPESCRIPT ERRORS

List every TypeScript error you expect `npx tsc --noEmit` to surface,
based on the code you read. Format:

| File | Error | Cause |
|------|-------|-------|
| | | |

---

## PART 7: FIX PLAN OUTLINE

Based on all findings, list the minimum set of fix prompts needed:

| Prompt | Scope | Estimated Files |
|--------|-------|-----------------|
| 12 | [e.g. "Fix S1: clients API crash + migration completion"] | N |
| 13 | [e.g. "Fix S3+S4: complete /surveyclient route + phone matching"] | N |
| 14 | [e.g. "Fix S5: preview hydration + store methods"] | N |
| 15 | [e.g. "Fix S2: client survey tab feature + null-client survey display"] | N |
| 16 | [e.g. "Final verification"] | 0 |
```

---

## Final Instructions

1. Read every file listed. Do not skip any.
2. Fill in the `AUDIT_REPORT.md` template completely.
3. Save the report as `AUDIT_REPORT.md` in the project root.
4. Do NOT change any source file.
5. Do NOT fix any bug.
6. Your only output artifact is `AUDIT_REPORT.md`.

The fix prompts (12–N) will be written based on this report.