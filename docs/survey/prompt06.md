# Prompt 06 — Archive Fix, Optional Client on Survey Creation, PHONE Question Type

## Stack
Next.js 14 (App Router), Mongoose 8, MongoDB, MUI DataGrid, TanStack React Query, Zustand, Vercel

## Context
This prompt fixes the broken archive functionality, makes client selection optional when creating a survey, and adds a new `PHONE` question type with international phone input support. These are foundational changes needed before Prompt 07–09 can build on them.

## Pre-Work — Read These Files First
1. `app/(dashboard)/survey-types/page.tsx` — archive button handler (line 72: passes `params.id` which is `_id` not `surveyTypeId`)
2. `app/api/survey-types/[id]/route.ts` — DELETE handler (line 78: queries by `surveyTypeId`, not `_id`)
3. `hooks/useSurveyTypes.ts` — `useArchiveSurveyType` sends `id` to `/api/survey-types/${id}`
4. `app/(dashboard)/surveys/new/page.tsx` — new survey form, client is required (line 60: `!selectedClient` blocks submit)
5. `app/api/surveys/route.ts` — POST handler already handles `clientId: null` (line 63), but frontend blocks it
6. `types/index.ts` — `QuestionType` enum (line 98–107)
7. `models/SurveyType.ts` — question schema, enum array (line 18–21)
8. `lib/validators/survey.ts` — Zod schema for survey types
9. `components/organisms/survey/SurveyTypeBuilder.tsx` — quick-add chips
10. `components/molecules/QuestionCard.tsx` — question editing UI
11. `app/surveys/[slug]/page.tsx` — public survey form rendering
12. `components/organisms/survey/SurveyTypePreview.tsx` — preview component

---

## Fix 1 — Archive Passes Wrong ID

**Problem:** The archive button on the survey-types list passes `params.id` (the DataGrid row ID, which is `row._id` because of `getRowId={(row) => row._id}`), but the DELETE API handler queries `{ surveyTypeId: params.id }`. Since `_id` ≠ `surveyTypeId`, the query returns null → 404.

**Root cause chain:**
```
DataGrid getRowId returns row._id (MongoDB ObjectId)
→ GridActionsCellItem onClick: setArchiveTarget(params.id) ← this is _id
→ handleArchive(archiveTarget) → useArchiveSurveyType.mutateAsync(id)
→ DELETE /api/survey-types/${_id}
→ SurveyType.findOneAndUpdate({ surveyTypeId: _id_value }) ← MISMATCH, returns null
→ 404 "Survey type not found"
```

**In `app/(dashboard)/survey-types/page.tsx`:**

Change line 72 to pass `surveyTypeId` instead of the DataGrid `params.id`:
```typescript
onClick={() => setArchiveTarget(params.row.surveyTypeId)}
```

**No API changes needed.** The DELETE handler already queries by `surveyTypeId` correctly.

---

## Fix 2 — Make Client Optional on Survey Creation

**Problem:** The frontend at `/surveys/new` blocks submission with `"Survey type and client are required"` when no client is selected. But the backend already supports `clientId: null`. The business requirement is: if no client is selected, the survey applies to ALL clients (a "global" survey).

**In `app/(dashboard)/surveys/new/page.tsx`:**

### 2a. Remove client requirement from validation (line 60):
```typescript
// Before:
if (!surveyTypeId || !selectedClient) {
  setError('Survey type and client are required');
  return;
}

// After:
if (!surveyTypeId) {
  setError('Survey type is required');
  return;
}
```

### 2b. Handle null clientId in the submit payload (line 69):
```typescript
await createSurvey.mutateAsync({
  surveyTypeId,
  clientId: selectedClient?._id ?? null,
  ...(expiresAt ? { expiresAt } : {}),
});
```

### 2c. Remove the `required` prop from the Client Autocomplete (line 112):
```diff
- label="Client"
- required
+ label="Client (optional — leave empty for all clients)"
```

### 2d. Add a helper text below the Autocomplete:
```typescript
<Typography variant="caption" color="text.secondary" sx={{ mt: 0.5, ml: 1 }}>
  Leave empty to create a survey applicable to all clients.
</Typography>
```

---

## Fix 3 — Add PHONE Question Type

This adds a `PHONE` question type to the system. The public survey form will render an international phone input with country code selection (using `mui-tel-input`).

### 3a. Add to QuestionType enum

**In `types/index.ts`:**
```typescript
export enum QuestionType {
  SHORT_TEXT = 'SHORT_TEXT',
  LONG_TEXT = 'LONG_TEXT',
  SINGLE_CHOICE = 'SINGLE_CHOICE',
  MULTIPLE_CHOICE = 'MULTIPLE_CHOICE',
  RATING = 'RATING',
  BOOLEAN = 'BOOLEAN',
  DATE = 'DATE',
  NUMBER = 'NUMBER',
  PHONE = 'PHONE',
}
```

### 3b. Add to SurveyType model question enum

**In `models/SurveyType.ts`, line 18–21:**
```typescript
enum: [
  'SHORT_TEXT', 'LONG_TEXT', 'SINGLE_CHOICE',
  'MULTIPLE_CHOICE', 'RATING', 'BOOLEAN', 'DATE', 'NUMBER', 'PHONE',
],
```

Also update the `IQuestion` interface `type` union (line 45):
```typescript
type: 'SHORT_TEXT' | 'LONG_TEXT' | 'SINGLE_CHOICE' | 'MULTIPLE_CHOICE' | 'RATING' | 'BOOLEAN' | 'DATE' | 'NUMBER' | 'PHONE';
```

### 3c. Add to Zod validator

**In `lib/validators/survey.ts`**, in the question type enum:
Add `'PHONE'` to the Zod enum array for question types.

### 3d. Add to builder quick-add chips

**In `components/organisms/survey/SurveyTypeBuilder.tsx`:**
Add to the `quickAddTypes` array:
```typescript
{ type: QuestionType.PHONE, label: 'Phone' },
```

### 3e. Add Phone rendering in QuestionCard

**In `components/molecules/QuestionCard.tsx`:**
Add a case for `PHONE` in the question type select options (inside `QuestionTypeSelect` or wherever types are listed).

### 3f. Add Phone preview in SurveyTypePreview

**In `components/organisms/survey/SurveyTypePreview.tsx`:**
Add after the DATE case:
```typescript
{q.type === 'PHONE' && (
  <TextField size="small" type="tel" fullWidth placeholder="+213 XXX XX XX XX" disabled />
)}
```

### 3g. Install `mui-tel-input` for the public form

```bash
npm install mui-tel-input
```

### 3h. Add Phone input in public survey form

**In `app/surveys/[slug]/page.tsx`:**

Import at top:
```typescript
import { MuiTelInput } from 'mui-tel-input';
```

Add a case in the question rendering block (around the switch statement for question types):
```typescript
{question.type === 'PHONE' && (
  <MuiTelInput
    defaultCountry="DZ"
    preferredCountries={['DZ', 'FR', 'TN', 'MA']}
    value={getInputValue(currentAnswer) as string}
    onChange={(newValue: string) => handleAnswer(question.questionId, newValue)}
    fullWidth
    label={question.label}
    forceCallingCode
    focusOnSelectCountry
  />
)}
```

**Note on phone normalization:** All phone values will be stored in E.164-ish format as a string (e.g., `"+213772605262"`). The `mui-tel-input` component handles formatting internally. The raw value from the component includes spaces — store it as-is; normalization for matching will happen in Prompt 07.

---

## Verification Checklist

1. `npx tsc --noEmit` — zero new errors
2. Archive button on `/survey-types` page successfully archives the row (confirm by toggling status chip to "Archived")
3. Creating a survey WITHOUT selecting a client succeeds (survey created with `clientId: null`)
4. Creating a survey WITH a selected client still works as before
5. `PHONE` question type appears in builder quick-add chips
6. `PHONE` question renders correctly in preview (tel input placeholder)
7. `PHONE` question renders as `MuiTelInput` in public survey form
8. `next build` succeeds

## Files Modified
- `app/(dashboard)/survey-types/page.tsx` — archive ID fix
- `app/(dashboard)/surveys/new/page.tsx` — optional client
- `types/index.ts` — QuestionType.PHONE
- `models/SurveyType.ts` — question type enum + interface
- `lib/validators/survey.ts` — Zod enum
- `components/organisms/survey/SurveyTypeBuilder.tsx` — quick-add chip
- `components/molecules/QuestionCard.tsx` — question type option
- `components/organisms/survey/SurveyTypePreview.tsx` — phone preview
- `app/surveys/[slug]/page.tsx` — MuiTelInput for PHONE

## Do NOT Change
- Survey API routes (they already handle null clientId)
- SurveyResponse model (stores `value` as Mixed, already supports strings)
- Analytics pipeline (PHONE answers are just strings)

## New Dependencies
- `mui-tel-input` — MUI-compatible international phone input
