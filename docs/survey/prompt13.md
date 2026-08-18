# Prompt 13 — Critical Fixes: Clients Page, Survey List, Results Navigation, Public Route Status Check

## Stack
Next.js 14, Mongoose 8, MongoDB, MUI DataGrid, TypeScript 5

## Context
After deep audit, these are the critical bugs that break core functionality.
They MUST be fixed in this single prompt. No more partial fixes.

---

## Fix 1 — surveys/page.tsx: `name` → `fullName` in client column (missed by Prompt 12)

**File:** `app/(dashboard)/surveys/page.tsx`
**Line 47:** `(row.clientId as Record<string, unknown>)?.name` → `?.fullName`

```typescript
// Before (line 47):
valueGetter: (_value, row) => (row.clientId as Record<string, unknown>)?.name ?? '-',

// After:
valueGetter: (_value, row) => (row.clientId as Record<string, unknown>)?.fullName ?? '-',
```

---

## Fix 2 — surveys/page.tsx: Row click navigates to wrong route

**File:** `app/(dashboard)/surveys/page.tsx`
**Line 105:** `onRowClick` navigates to `/surveys/results/${params.row.surveyId}` where `surveyId`
is a custom string like `SRV-001`. But the results detail page calls `useSurveyDetail(params.id)`
which calls `GET /api/surveys/${id}` which queries `Survey.findOne({ surveyId: params.id })`.
This part is actually correct — surveyId is the right lookup key. **Keep as-is.**

BUT: The results page at `app/(dashboard)/surveys/results/page.tsx` line 120 has:
```typescript
onRowClick={(params) => router.push(`/surveys/results/${params.row.surveyId}`)}
```
Here `params.row.surveyId` is a populated Survey **object** (not a string) because the query
populated `surveyId` on SurveyResponse. The row data has `surveyId: { _id, surveyId, clientId, ... }`.
So it navigates to `/surveys/results/[object Object]`.

**Fix in `app/(dashboard)/surveys/results/page.tsx` line 120:**
```typescript
// Before:
onRowClick={(params) => router.push(`/surveys/results/${params.row.surveyId}`)}

// After — extract the surveyId string from the populated object:
onRowClick={(params) => {
  const survey = params.row.surveyId as Record<string, unknown> | undefined;
  const id = (survey?.surveyId ?? survey) as string;
  router.push(`/surveys/results/${id}`);
}}
```

---

## Fix 3 — Public routes: Add PUBLISHED status check (C3 + C4)

Both public GET handlers allow DRAFT surveys to be viewed. They only reject CLOSED and EXPIRED.
A survey should only be publicly accessible when its status is `PUBLISHED`.

**File A:** `app/api/public/surveys/[slug]/route.ts`
After the `if (!survey)` check (line 26), add BEFORE the CLOSED check:

```typescript
if (survey.status !== 'PUBLISHED' && survey.status !== 'CLOSED' && survey.status !== 'EXPIRED') {
  return errorResponse('NOT_FOUND', 'Survey not found.', 404);
}
```

Wait — simpler approach. After `if (!survey)`, add:
```typescript
if (survey.status === 'DRAFT') {
  return errorResponse('NOT_FOUND', 'Survey not found.', 404);
}
```

**File B:** `app/api/public/surveyclient/[id]/route.ts`
Same fix — after `if (!survey)` (line 28), add:
```typescript
if (survey.status === 'DRAFT') {
  return errorResponse('NOT_FOUND', 'Survey not found.', 404);
}
```

---

## Fix 4 — Run the phone migration script OR make it self-healing

The `phoneNumber` → `phoneNumbers` migration hasn't been run. This causes:
- S1: Clients page crash (old docs fail schema validation on writes)
- S4: Phone matching fails (Client.findOne({ phoneNumbers: ... }) misses old docs)

**Option A (Preferred):** Run the migration:
```bash
npx tsx scripts/migrate-phone-to-array.ts
```

**Option B (Defensive):** If the DB has already been migrated or if running locally
with fresh data, the models are correct. The real issue might be that old MongoDB
indexes from the pre-migration schema still exist and conflict.

**Action:** Run `npx tsx scripts/migrate-phone-to-array.ts` — it's idempotent.

---

## Fix 5 — SurveyTypePreview: Accept questions as prop for list page usage

**Problem:** The preview component reads from the Zustand store, which is only populated
on the edit page. On the list page, the questions come from the API response (row data).

**File:** `components/organisms/survey/SurveyTypePreview.tsx`

Change the component to accept an optional `questions` prop. If provided, use it.
If not, fall back to the store:

```typescript
interface SurveyTypePreviewProps {
  questions?: Array<{
    questionId: string;
    label: string;
    type: string;
    required: boolean;
    order: number;
    options?: string[];
    placeholder?: string;
    minValue?: number;
    maxValue?: number;
  }>;
}

export function SurveyTypePreview({ questions: propQuestions }: SurveyTypePreviewProps = {}) {
  const store = useSurveyBuilderStore();
  const questions = propQuestions ?? store.questions;
  const title = propQuestions ? undefined : store.title;
  const description = propQuestions ? undefined : store.description;
  // ... rest unchanged, but use local `questions`, `title`, `description`
```

**File:** `app/(dashboard)/survey-types/page.tsx`

Add a preview dialog that passes questions from the row data:

After the archive dialog, add:
```tsx
const [previewQuestions, setPreviewQuestions] = useState<unknown[] | null>(null);

// In the DataGrid actions, add a preview button:
<GridActionsCellItem
  key="preview"
  icon={<Visibility />}
  label="Preview"
  onClick={() => setPreviewQuestions(params.row.questions)}
/>

// Add a preview dialog:
<Dialog open={!!previewQuestions} onClose={() => setPreviewQuestions(null)} maxWidth="sm" fullWidth>
  <DialogTitle>Preview</DialogTitle>
  <DialogContent>
    <SurveyTypePreview questions={previewQuestions as any} />
  </DialogContent>
  <DialogActions>
    <Button onClick={() => setPreviewQuestions(null)}>Close</Button>
  </DialogActions>
</Dialog>
```

---

## Verification

1. `npx tsc --noEmit` — zero errors
2. Clients page loads without error
3. Surveys page shows client names correctly
4. Survey results page → click row → navigates to correct detail page
5. Public survey link for a PUBLISHED survey works
6. Public survey link for a DRAFT survey returns 404
7. Preview dialog on survey-types page shows questions

## Files Modified
- `app/(dashboard)/surveys/page.tsx` — line 47: `name` → `fullName`
- `app/(dashboard)/surveys/results/page.tsx` — line 120: fix onRowClick
- `app/api/public/surveys/[slug]/route.ts` — add DRAFT rejection
- `app/api/public/surveyclient/[id]/route.ts` — add DRAFT rejection
- `components/organisms/survey/SurveyTypePreview.tsx` — accept props
- `app/(dashboard)/survey-types/page.tsx` — add preview dialog
