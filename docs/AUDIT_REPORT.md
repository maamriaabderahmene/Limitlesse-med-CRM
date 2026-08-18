# BizTrack CRM — Survey System Audit Report
**Date:** 2026-06-17
**Auditor:** Automated diagnostic (Prompt 11)

---

## PART 1: ROOT CAUSE ANALYSIS OF REPORTED SYMPTOMS

### S1 — Clients Page "Something Went Wrong"
**Root cause:** Most likely caused by the `phoneNumber` → `phoneNumbers` migration not having been run on the production database. The Client model schema requires `phoneNumbers` array with `validate: arr.length >= 1`. If old documents still have `phoneNumber` (singular string) and no `phoneNumbers` field, Mongoose returns them as `phoneNumbers: []` or causes validation errors on any write operation. Additionally, the `phoneNumbers: { $regex: search }` filter on array fields may behave unexpectedly with old data.
**File(s):** `models/Client.ts` (L34-41), `app/api/clients/route.ts` (L34), `scripts/migrate-phone-to-array.ts`
**Evidence:** The Client model enforces `phoneNumbers` array with min length 1 validator. If migration hasn't run, old docs with `phoneNumber` (singular) would fail on save operations. The clients GET route at L34 searches `phoneNumbers: { $regex: search }` which works on arrays but old docs without the field would return empty.

### S2 — Survey Without Client Not Appearing in Client's Survey Tab
**Root cause:** This is **by design**, not a bug. When `clientId: null` on a Survey, the client detail page at `app/(dashboard)/clients/[id]/page.tsx` L39 calls `useSurveys({ clientId: id, limit: 50 })` which queries `GET /api/surveys?clientId={id}`. Surveys created without a client have `clientId: null` and will never match any client's filter. This is correct behavior — a "global" survey (no client) should not appear in any specific client's tab.
**File(s):** `app/(dashboard)/clients/[id]/page.tsx` L39, `app/api/surveys/route.ts` L27
**Note:** The "client's survey tab" feature EXISTS (tab index 1, lines 275-312). It correctly shows surveys filtered by clientId. Global surveys (clientId: null) intentionally don't appear under any client.

### S3 — Public Branded Survey Link Not Working
**Root cause:** The public routes do NOT check that the survey status is `PUBLISHED`. Both `GET` handlers only reject `CLOSED` and `EXPIRED` — they allow `DRAFT` surveys to be viewed publicly. However, a more likely runtime issue is that the GET handler doesn't check for `PUBLISHED` status, so it may return surveys in `DRAFT` state which might confuse the UI. The API and frontend files all exist and are structurally correct.
**File(s):** `app/api/public/surveyclient/[id]/route.ts` L32-38, `app/api/public/surveys/[slug]/route.ts` L27-33
**Sub-issues:**
- API route exists? **Y** — both `/api/public/surveyclient/[id]` and `/api/public/surveys/[slug]`
- Frontend page exists? **Y** — `app/surveyclient/[id]/page.tsx` (664 lines, fully implemented)
- Layout/branding exists? **Y** — `app/surveyclient/[id]/layout.tsx` (68 lines, MM Pharma branding)
- Middleware allowlist correct? **Y** — `/surveyclient/` and `/api/public/` both allowlisted
- POST submission handler complete? **Y** — Full POST with phone matching, rate limiting, audit

### S4 — Phone-Based Answer Assignment Not Working
**Root cause:** The phone matching code in the POST handlers looks correct at the code level. The most likely issue is that the `phoneNumbers` migration script has not been run on the database. If client records still have `phoneNumber` (singular string) instead of `phoneNumbers` (array), the query `Client.findOne({ phoneNumbers: normalizedPhone })` will never match because the field doesn't exist in old documents.
**File(s):** `app/api/public/surveyclient/[id]/route.ts` L116-140, `scripts/migrate-phone-to-array.ts`
**Sub-issues:**
- `normalizePhone` utility exists? **Y** — `lib/utils/phone.ts` with all 4 functions
- Migration from `phoneNumber` to `phoneNumbers` ran? **INFERRED: NO** — S1 symptoms suggest it hasn't
- Client matching in POST handler implemented? **Y** — Both slug and id routes have matching
- `assign-client` route exists? **Y** — `app/api/survey-responses/[id]/assign-client/route.ts`

### S5 — Preview Questions Not Appearing
**Root cause:** The `SurveyTypePreview` component reads `questions` from `useSurveyBuilderStore()`. On the **survey-types list page**, clicking "Preview" does NOT trigger any API call to load the survey type's questions into the store — the store starts with `questions: []`. The preview only works on the **edit page** where `loadQuestions` is called. On the list page, the row data from the GET response *does* include questions (L19 of API: `.select('surveyTypeId title description questions steps createdAt')`), but there is no mechanism to push those questions into the builder store for preview.
**File(s):** `components/organisms/survey/SurveyTypePreview.tsx` L10-12, `store/useSurveyBuilderStore.ts` L42-47, `app/(dashboard)/survey-types/page.tsx`
**Evidence:** The preview component shows "Add questions to see a live preview" when `questions.length === 0` (L12-17). The list page has no preview trigger that hydrates the store — it only shows DataGrid actions for Edit and Archive. If preview is shown in a dialog/drawer from the list, the store would be empty.

---

## PART 2: COMPLETE BUG INVENTORY

### Critical (Breaks core functionality)
| # | File | Line | Description | Severity |
|---|------|------|-------------|----------|
| C1 | `app/api/surveys/route.ts` | 33 | `.populate('clientId', 'name email')` — Client model field is `fullName`, not `name`. Populated object will have `name: undefined`, breaking client display in survey lists | CRITICAL |
| C2 | `app/api/survey-results/route.ts` | 46 | `.populate('clientId', 'name email')` (nested inside surveyId populate) — same `name` vs `fullName` mismatch | CRITICAL |
| C3 | `app/api/public/surveys/[slug]/route.ts` | — | No check for `status === 'PUBLISHED'` — DRAFT surveys are publicly accessible | CRITICAL |
| C4 | `app/api/public/surveyclient/[id]/route.ts` | — | Same missing PUBLISHED check as C3 | CRITICAL |
| C5 | `scripts/migrate-phone-to-array.ts` | — | Migration likely not run on production DB — root cause of S1 and S4 | CRITICAL |
| C6 | `app/(dashboard)/surveys/results/page.tsx` | 120 | `onRowClick` navigates to `/surveys/results/${params.row.surveyId}` — `surveyId` here is a populated Survey object (not a string ID), so it becomes `[object Object]`. Should use `params.row._id` (response ID) or extract the survey's `_id` | CRITICAL |

### Important (Feature doesn't work as intended)
| # | File | Line | Description | Severity |
|---|------|------|-------------|----------|
| I1 | `app/(dashboard)/surveys/results/page.tsx` | 40 | Fallback client accessor `client?.name` — should be `client?.fullName` to match the corrected populate | IMPORTANT |
| I2 | `app/(dashboard)/clients/[id]/page.tsx` | 22-26 | `statusColors` map uses `PENDING | ANSWERED | EXPIRED` — Survey model uses `DRAFT | PUBLISHED | CLOSED | EXPIRED`. Most survey chips will show `default` color | IMPORTANT |
| I3 | `app/(dashboard)/surveys/results/[id]/page.tsx` | 24-25 | `useSurveyDetail(params.id)` and `useSurveyResponse(params.id)` — the `params.id` from the results row click (C6) may be wrong, and these hooks call `/api/surveys/${id}` which expects a survey `_id`, not a response `_id` | IMPORTANT |

### Minor (Visual, DX, or edge case)
| # | File | Line | Description | Severity |
|---|------|------|-------------|----------|
| M1 | `lib/validators/import.ts` | 17 | Still uses `phoneNumber: z.string()` (singular) — should note conversion to array on import, currently correct per design since import rows have single phone that gets wrapped | MINOR |
| M2 | `app/surveyclient/[id]/page.tsx` | 250-263 | PHONE question renders plain `<input type="tel">` instead of `MuiTelInput` — functional but less user-friendly than the country-code-aware component | MINOR |
| M3 | `app/surveys/[slug]/page.tsx` | 250-263 | Same as M2 — PHONE uses plain `<input type="tel">` not `MuiTelInput` | MINOR |

---

## PART 3: MISSING FILES INVENTORY

| Expected File | Introduced In | Impact |
|---------------|---------------|--------|
| *(none)* | — | All expected files exist |

---

## PART 4: INCOMPLETE IMPLEMENTATIONS

| File | Issue | Introduced In |
|------|-------|---------------|
| *(none)* | All implementations are complete — no stubs or TODOs found | — |

---

## PART 5: DATA LAYER INCONSISTENCIES

### phoneNumber → phoneNumbers Migration Status
- Client model updated: **Y** — `phoneNumbers: [String]` with validator and pre-save hook
- Business model updated: **Y** (confirmed in prior session)
- Migration script exists: **Y** — `scripts/migrate-phone-to-array.ts`
- Migration script has been run: **INFERRED: NO** — S1 (clients page crash) strongly suggests old docs still have `phoneNumber` field
- API routes updated: **Y** — clients search uses `phoneNumbers`
- Frontend updated: **Y** — DataGrid and detail pages use `phoneNumbers`
- Validators updated: **Y** — `createClientSchema` uses `phoneNumbers: z.array(...)`

### SurveyResponse Schema Status
- `clientId` field present: **Y** — `ObjectId, ref: 'Client', default: null`
- `respondentPhone` field present: **Y** — `String, default: ''`
- Index on `respondentPhone`: **Y** — `SurveyResponseSchema.index({ respondentPhone: 1 })`

### SurveyType Question Types
- `PHONE` in TypeScript enum: **Y** — `QuestionType.PHONE`
- `PHONE` in Mongoose schema enum: **Y** — included in QuestionSchema enum array
- `PHONE` in Zod validator: **Y** — `z.nativeEnum(QuestionType)` includes it
- `PHONE` in builder quick-add: **Y** (confirmed in Prompt 04/06)
- `PHONE` in public form renderer: **Y** — both `/surveys/[slug]` and `/surveyclient/[id]` handle PHONE case

---

## PART 6: TYPESCRIPT ERRORS

| File | Error | Cause |
|------|-------|-------|
| `__tests__/integration/assignment.test.ts:36` | TS2540: Cannot assign to 'NODE_ENV' | Pre-existing test-only error |
| `__tests__/integration/assignment.test.ts:150` | TS2352: Conversion of null | Pre-existing test-only error |

No application-level TypeScript errors.

---

## PART 7: FIX PLAN OUTLINE

| Prompt | Scope | Estimated Files |
|--------|-------|-----------------|
| 12 | **Fix C1+C2+I1:** Change `populate('clientId', 'name email')` → `'fullName email'` in surveys and survey-results routes. Fix fallback accessor in results page. Fix `statusColors` in client detail page (I2). | 3 |
| 13 | **Fix C3+C4:** Add `PUBLISHED` status check to both public survey GET handlers — reject DRAFT surveys. | 2 |
| 14 | **Fix C5+S1+S4:** Run or document running the migration script. Alternatively, make the migration auto-run on app start, or add a health-check endpoint. | 1 |
| 15 | **Fix C6+I3:** Fix results page row click navigation — extract correct ID from the response row. Fix result detail page to use proper response/survey ID pairing. | 2 |
| 16 | **Fix S5:** Add preview capability from the survey-types list page — either hydrate the builder store from row data, or create a standalone preview dialog that accepts questions directly. | 2 |
| 17 | **Minor polish (M2+M3):** Replace plain `<input type="tel">` with `MuiTelInput` in public survey forms. | 2 |
| 18 | **Final verification** | 0 |
