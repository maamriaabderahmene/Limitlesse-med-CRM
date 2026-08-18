# Prompt 05 — Final Verification & Vercel Deploy Readiness

## Stack
Next.js 14, TypeScript 5, Vercel

## Context
This is the final prompt. Prompts 01–04 fixed all critical, important, and minor issues. This prompt runs the full verification suite and ensures the project deploys to Vercel without errors.

## Pre-Work — Read These Files First
Only if you need to fix any discovered issue. No proactive reads needed — this prompt is purely verification.

---

## Step 1 — TypeScript Compilation Check

Run:
```bash
npx tsc --noEmit 2>&1 | head -50
```

**Expected:** Zero errors. If any remain, fix them NOW. Common survivors:
- Implicit `any` types → add explicit annotations
- Missing imports → add them
- `as const` missing on `$sort` → apply it
- Mongoose `PipelineStage[]` inference → add explicit type annotation on arrays

---

## Step 2 — Next.js Build Check

Run:
```bash
npx next build 2>&1 | tail -40
```

**Expected:** Build succeeds. Common failures:
- ESLint `no-explicit-any` → add eslint-disable comment
- ESLint `prefer-const` → change `let` to `const` if variable is never reassigned
- ESLint `no-unused-vars` → remove unused variable or prefix with `_`
- Missing export → add it
- Dynamic import issues → verify all `'use client'` directives are present

---

## Step 3 — Verify Survey System Consistency

Manually trace these flows in the code to confirm correctness:

### Flow A: Admin Creates Survey Type
```
POST /api/survey-types
  → Zod validation (surveyTypeSchema)
  → genSurveyTypeId + genQuestionId per question
  → SurveyType.create()
  → createAuditLog(SURVEY_TYPE_CREATE)
  → successResponse(doc)
```

### Flow B: Admin Edits Survey Type
```
PATCH /api/survey-types/[surveyTypeId]
  → requireRole(ADMIN)
  → Zod validation (surveyTypeSchema)
  → SurveyType.findOneAndUpdate({ surveyTypeId: params.id })
  → createAuditLog(SURVEY_TYPE_UPDATE)
  → successResponse(updated)
```

### Flow C: Admin Deletes Survey Type
```
DELETE /api/survey-types/[surveyTypeId]
  → requireRole(ADMIN)
  → findOneAndUpdate({ isActive: false })
  → createAuditLog(SURVEY_TYPE_DELETE)
```

### Flow D: Worker Creates Survey
```
POST /api/surveys
  → requireAuth()
  → surveyTypeId required
  → SurveyType.findOne({ _id: surveyTypeId, isActive: true })
  → genSurveyId + genPublicSlug
  → Survey.create({ status: 'DRAFT' })
  → createAuditLog(SURVEY_CREATE)
  → return publicUrl
```

### Flow E: Publish Survey
```
POST /api/surveys/[surveyId]/publish
  → requireAuth() → user
  → Survey.findOne({ surveyId: params.id })
  → OWNERSHIP CHECK: user.role === ADMIN || createdBy === user.id
  → status must be DRAFT
  → update to PUBLISHED, set publishedAt
```

### Flow F: Public Submission
```
GET /api/public/surveys/[slug]
  → No auth
  → Survey by publicSlug, populate surveyType
  → Check PUBLISHED, not expired
  → Return questions + metadata

POST /api/public/surveys/[slug]
  → Rate limit (10/min/IP)
  → Validate answers, required fields
  → SurveyResponse.create()
  → Survey.$inc({ responsesCount: 1 })
  → createAuditLog(SURVEY_RESPONSE_SUBMIT)
```

### Flow G: Analytics
```
GET /api/survey-analytics
  → requireAuth()
  → getSurveyAnalytics(filters)
  → returns { kpis, trends, ratingDistribution, questionBreakdown }
```

### Flow H: Export
```
GET /api/survey-responses/export         → CSV
GET /api/survey-responses/export/excel   → XLSX (3 sheets)
```

---

## Step 4 — Verify Frontend Hooks → API Alignment

Confirm each hook calls the correct endpoint:

| Hook | Endpoint | Method |
|------|----------|--------|
| `useSurveyTypes()` | `/api/survey-types` | GET |
| `useSurveyTypeDetail(id)` | `/api/survey-types/${id}` | GET |
| `useCreateSurveyType()` | `/api/survey-types` | POST |
| `useUpdateSurveyType()` | `/api/survey-types/${id}` | PATCH |
| `useArchiveSurveyType()` | `/api/survey-types/${id}` | DELETE |
| `useSurveys()` | `/api/surveys` | GET |
| `useSurveyDetail(id)` | `/api/surveys/${id}` | GET |
| `useCreateSurvey()` | `/api/surveys` | POST |
| `useSurveyResults()` | `/api/survey-results` | GET |
| `useSurveyAnalytics()` | `/api/survey-analytics` | GET |
| `useSurveyCsvExport()` | `/api/survey-responses/export` | GET (blob) |
| `useSurveyExcelExport()` | `/api/survey-responses/export/excel` | GET (blob) |

**For each one:** Confirm the API route file EXISTS and the method handler EXISTS.

---

## Step 5 — Verify i18n Keys

Check that all nav keys used in Sidebar exist in all 3 locale files:
- `nav.surveys` — en, fr, ar
- `nav.surveyTypes` — en, fr, ar
- `nav.surveyAnalytics` — en, fr, ar

---

## Step 6 — Check for Console Warnings

Grep for common issues:
```bash
grep -rn "console.log\|console.warn\|console.error" app/api/survey*.ts lib/services/surveyAnalytics.ts --include="*.ts" --include="*.tsx"
```

Remove any development `console.log` statements. Keep `console.error` for actual error paths.

---

## Final Output

After all checks pass:

1. Commit with message: `fix(surveys): resolve all audit issues — missing routes, ownership guards, status colors, analytics fixes`
2. Push to trigger Vercel deploy
3. Verify the deploy succeeds in Vercel dashboard

## Summary of All Changes Across Prompts 01-05

| Prompt | Scope | Files Changed |
|--------|-------|---------------|
| 01 | Critical API fixes | 4 files (new route, Zod, ownership) |
| 02 | Frontend data layer | 6 files (status, hydration, export, columns, types) |
| 03 | Analytics & preview | 3 files (pipelines, Recharts types, preview) |
| 04 | Builder UX polish | 2 files (quick-add, time estimate) |
| 05 | Verification & deploy | 0-N files (fix any survivors) |

**Total issues resolved: 3 critical + 7 important + 7 minor = 17 issues**
