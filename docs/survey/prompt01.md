# Prompt 01 — Critical API Fixes: Missing Routes, Ownership Guards, Zod Validation

## Stack
Next.js 14 (App Router), Mongoose 8, MongoDB, NextAuth v5, Vercel deployment

## Context
The survey system has 3 critical backend bugs that cause 404s and security holes. This prompt fixes all three. **Read every referenced file fully before making changes.**

## Pre-Work — Read These Files First
1. `app/api/survey-types/route.ts` — existing GET/POST
2. `lib/validators/survey.ts` — Zod schema (exists but unused)
3. `lib/utils/roleGuard.ts` — `requireAuth()` / `requireRole()` signatures
4. `lib/utils/apiResponse.ts` — `successResponse`, `errorResponse` signatures
5. `lib/audit.ts` — `createAuditLog` signature
6. `types/index.ts` — `AuditAction`, `TargetType`, `Role` enums
7. `models/SurveyType.ts` — full schema
8. `app/api/surveys/[id]/publish/route.ts` — current publish handler
9. `app/api/surveys/[id]/close/route.ts` — current close handler
10. `hooks/useSurveyTypes.ts` — `useArchiveSurveyType` calls DELETE, `useUpdateSurveyType` calls PATCH, `useSurveyTypeDetail` calls GET by ID

---

## Fix 1 — Create Missing `survey-types/[id]/route.ts` (GET, PATCH, DELETE)

**Problem:** `useArchiveSurveyType` calls `DELETE /api/survey-types/${id}`, `useUpdateSurveyType` calls `PATCH /api/survey-types/${id}`, and `useSurveyTypeDetail` calls `GET /api/survey-types/${id}`. **No `[id]/route.ts` exists** — all three return 404.

**Create file:** `app/api/survey-types/[id]/route.ts`

```typescript
// GET  — single survey type detail (ADMIN only)
// PATCH — update title, description, questions, steps (ADMIN only)
// DELETE — soft-delete: set isActive=false (ADMIN only)
```

### GET handler:
- Auth: `requireRole(Role.ADMIN)`
- Lookup: `SurveyType.findOne({ surveyTypeId: params.id })` — use the custom `surveyTypeId` field, NOT `_id`
- If not found → `errorResponse('NOT_FOUND', 'Survey type not found', 404)`
- Return: `successResponse(surveyType)`

### PATCH handler:
- Auth: `requireRole(Role.ADMIN)`
- Parse body with `surveyTypeSchema` from `@/lib/validators/survey.ts` using `.safeParse(body)`
- If validation fails → return field errors via `errorResponse('VALIDATION_ERROR', ..., 400, fieldErrors)`
- Lookup by `surveyTypeId: params.id`
- Update fields: `title`, `description`, `questions`, `steps`, set `updatedBy: user!.id`
- Auto-generate `questionId` for any question missing one (use `genQuestionId()`)
- Auto-set `order` for questions if not provided (use array index)
- Audit log: `SURVEY_TYPE_UPDATE`
- Return: `successResponse(updated)`

### DELETE handler:
- Auth: `requireRole(Role.ADMIN)`
- Soft-delete: `SurveyType.findOneAndUpdate({ surveyTypeId: params.id }, { $set: { isActive: false, updatedBy: user!.id } }, { new: true })`
- If not found → 404
- Audit log: `SURVEY_TYPE_DELETE`
- Return: `successResponse({ archived: true })`

---

## Fix 2 — Use Zod Validator in Survey Types POST

**Problem:** `app/api/survey-types/route.ts` POST handler does manual validation (`!title?.trim()`, `questions.length === 0`, etc.) but the proper Zod schema in `lib/validators/survey.ts` is never imported or used.

**In `app/api/survey-types/route.ts`:**

1. Import `surveyTypeSchema` from `@/lib/validators/survey.ts`
2. Replace the manual validation block with:
```typescript
const parsed = surveyTypeSchema.safeParse(body);
if (!parsed.success) {
  const fieldErrors: Record<string, string> = {};
  parsed.error.errors.forEach(e => { fieldErrors[e.path.join('.')] = e.message; });
  return errorResponse('VALIDATION_ERROR', 'Invalid survey type data', 400, fieldErrors);
}
```
3. Use `parsed.data` for all downstream logic (title, description, questions, steps)
4. Keep existing `questionId`/`order` auto-generation and `createAuditLog` call

---

## Fix 3 — Add Ownership Check to Publish/Close Routes

**Problem:** `publish/route.ts` and `close/route.ts` only check `requireAuth()` but do NOT verify the caller owns the survey or is ADMIN. Any authenticated user can publish/close ANY survey.

**In both `app/api/surveys/[id]/publish/route.ts` AND `app/api/surveys/[id]/close/route.ts`:**

1. Change `requireAuth()` to return `{ error, user }` (it already does — just destructure `user`)
2. After finding the survey, add ownership check:
```typescript
if (user!.role !== Role.ADMIN && survey.createdBy.toString() !== user!.id) {
  return errorResponse('FORBIDDEN', 'Access denied', 403);
}
```
3. Import `Role` from `@/types`

---

## Verification Checklist

After applying all fixes:
1. `npx tsc --noEmit` — zero survey-related errors
2. Confirm `GET /api/survey-types/{surveyTypeId}` returns the type detail
3. Confirm `PATCH /api/survey-types/{surveyTypeId}` updates and validates with Zod
4. Confirm `DELETE /api/survey-types/{surveyTypeId}` sets `isActive: false`
5. Confirm a non-ADMIN, non-owner user gets 403 on publish/close
6. Confirm ADMIN can still publish/close any survey
7. Confirm the survey creator can publish/close their own survey

## Files Modified
- `app/api/survey-types/[id]/route.ts` — **NEW** (GET, PATCH, DELETE)
- `app/api/survey-types/route.ts` — **EDIT** (use Zod in POST)
- `app/api/surveys/[id]/publish/route.ts` — **EDIT** (add ownership check)
- `app/api/surveys/[id]/close/route.ts` — **EDIT** (add ownership check)

## Do NOT Change
- Model schemas
- Frontend components
- Other API routes
- Middleware
