# Prompt 02 — Frontend Data Layer Fixes: Status Colors, Edit Hydration, Export Auth

## Stack
Next.js 14 (App Router), React 18, MUI DataGrid, TanStack React Query, Zustand, Vercel

## Context
The survey frontend has data mapping bugs and a broken edit page. This prompt fixes the status chip colors, hydrates the builder store on edit, fixes export hooks to use `apiFetch`, and corrects the results page column accessors.

## Pre-Work — Read These Files First
1. `app/(dashboard)/surveys/page.tsx` — surveys list, check `statusColors` mapping
2. `app/(dashboard)/surveys/results/page.tsx` — results grid columns
3. `app/(dashboard)/survey-types/[id]/edit/page.tsx` — edit page hydration
4. `store/useSurveyBuilderStore.ts` — builder store interface
5. `hooks/useSurveyExport.ts` — export hooks
6. `lib/apiFetch.ts` — shared fetch client
7. `types/index.ts` — `SurveyStatus` enum values: `DRAFT | PUBLISHED | CLOSED | EXPIRED`
8. `models/Survey.ts` — confirm status enum values

---

## Fix 1 — Status Color Mapping in `surveys/page.tsx`

**Problem:** `statusColors` map uses old values `PENDING`/`ANSWERED` but the model uses `DRAFT`/`PUBLISHED`/`CLOSED`/`EXPIRED`. All status chips show gray.

**In `app/(dashboard)/surveys/page.tsx`:**

Replace the `statusColors` object:
```typescript
const statusColors: Record<string, 'warning' | 'success' | 'error' | 'info' | 'default'> = {
  DRAFT: 'warning',
  PUBLISHED: 'success',
  CLOSED: 'error',
  EXPIRED: 'default',
};
```

---

## Fix 2 — Edit Page Must Hydrate Questions and Steps

**Problem:** `survey-types/[id]/edit/page.tsx` only hydrates `title` and `description` into the builder store. When editing, the question list is empty — users see a blank builder with no questions.

**In `app/(dashboard)/survey-types/[id]/edit/page.tsx`:**

The `useEffect` currently does:
```typescript
useEffect(() => {
  if (data?.data) {
    setTitle(data.data.title);
    setDescription(data.data.description ?? '');
  }
  return () => { reset(); };
}, [data, setTitle, setDescription, reset]);
```

**Replace with a full store reset + hydration approach.** Since the builder store doesn't expose a `hydrate` or `setQuestions`/`setSteps` method, you need to add them to the store first.

### Step A — Add hydration methods to `store/useSurveyBuilderStore.ts`:

Add two new methods to the interface and implementation:
```typescript
// In interface:
loadQuestions: (questions: Question[]) => void;
loadSteps: (steps: QuestionStep[]) => void;

// In implementation:
loadQuestions: (questions) => set({ questions }),
loadSteps: (steps) => set({ steps }),
```

### Step B — Update the edit page `useEffect`:

```typescript
const { setTitle, setDescription, loadQuestions, loadSteps, reset } = useSurveyBuilderStore();

useEffect(() => {
  if (data?.data) {
    setTitle(data.data.title);
    setDescription(data.data.description ?? '');
    loadQuestions(data.data.questions ?? []);
    loadSteps(data.data.steps ?? []);
  }
  return () => { reset(); };
}, [data, setTitle, setDescription, loadQuestions, loadSteps, reset]);
```

---

## Fix 3 — Export Hooks Must Use `apiFetch` or Include Auth Headers

**Problem:** `hooks/useSurveyExport.ts` uses raw `fetch()` instead of `apiFetch()`. On Vercel with cookie-based auth (NextAuth), raw `fetch()` should still send cookies automatically since it's same-origin. **However**, `apiFetch` includes centralized error handling. The fix is to ensure auth cookies are sent and errors are handled.

**In `hooks/useSurveyExport.ts`:**

Since the export endpoints return binary data (not JSON), `apiFetch` (which calls `.json()`) won't work. Keep `fetch()` but add `credentials: 'include'` explicitly and proper error handling:

```typescript
const res = await fetch(`/api/survey-responses/export?${params}`, {
  credentials: 'include',
});
if (!res.ok) {
  const errorBody = await res.json().catch(() => ({}));
  throw new Error(errorBody?.error?.message || 'Export failed');
}
```

Apply this pattern to BOTH `useSurveyCsvExport` and `useSurveyExcelExport`.

---

## Fix 4 — Results Page Column Accessors

**Problem:** `surveys/results/page.tsx` columns try to access `row.clientId`, `row.surveyTypeId`, `row.createdBy` directly, but the API response nests these under `row.surveyId` (the populated survey object). The grid will show "-" for all columns.

**In `app/(dashboard)/surveys/results/page.tsx`:**

Update `valueGetter` functions to navigate the nested populated structure:

```typescript
// The response structure from /api/survey-results is:
// { responseId, surveyId: { surveyId, clientId: { name, email }, createdBy: { firstName, lastName }, surveyTypeId: { title } }, answers, submittedAt }

const columns: GridColDef[] = [
  {
    field: 'clientName',
    headerName: 'Client',
    flex: 1,
    minWidth: 160,
    valueGetter: (_value, row) => {
      const survey = row.surveyId as Record<string, unknown> | undefined;
      const client = survey?.clientId as Record<string, unknown> | undefined;
      return (client?.name as string) ?? '-';
    },
  },
  {
    field: 'surveyTypeName',
    headerName: 'Survey Type',
    flex: 1,
    minWidth: 180,
    valueGetter: (_value, row) => {
      const survey = row.surveyId as Record<string, unknown> | undefined;
      const type = survey?.surveyTypeId as Record<string, unknown> | undefined;
      return (type?.title as string) ?? '-';
    },
  },
  {
    field: 'workerName',
    headerName: 'Worker',
    width: 160,
    valueGetter: (_value, row) => {
      const survey = row.surveyId as Record<string, unknown> | undefined;
      const creator = survey?.createdBy as Record<string, unknown> | undefined;
      return creator ? `${creator.firstName ?? ''} ${creator.lastName ?? ''}`.trim() || '-' : '-';
    },
  },
  {
    field: 'submittedAt',
    headerName: 'Submitted',
    width: 160,
    valueGetter: (_value, row) => new Date(row.submittedAt as string),
    type: 'dateTime' as const,
  },
  {
    field: 'answersCount',
    headerName: 'Answers',
    width: 100,
    valueGetter: (_value, row) => (row.answers as unknown[])?.length ?? 0,
  },
];
```

---

## Fix 5 — Remove Duplicate `SurveyStatus` Type

**Problem:** `SurveyStatus` is defined as a type alias in `models/Survey.ts` (line 3) AND as an enum in `types/index.ts` (line 109). This causes confusion.

**In `models/Survey.ts`:**

Remove the local type alias on line 3:
```diff
- export type SurveyStatus = 'DRAFT' | 'PUBLISHED' | 'CLOSED' | 'EXPIRED';
```

Import the enum from types instead:
```typescript
import { SurveyStatus } from '@/types';
```

Then update the `ISurvey` interface to use the enum:
```typescript
status: SurveyStatus;
```

And update the schema enum to use the enum values:
```typescript
enum: Object.values(SurveyStatus),
```

---

## Verification Checklist

1. `npx tsc --noEmit` — zero errors
2. Survey list page shows colored status chips: yellow DRAFT, green PUBLISHED, red CLOSED, gray EXPIRED
3. Editing a survey type loads all existing questions and steps into the builder
4. Export buttons download files without 401/403 errors
5. Results page shows client name, survey type, and worker name correctly
6. No duplicate `SurveyStatus` definition warnings

## Files Modified
- `app/(dashboard)/surveys/page.tsx` — status colors
- `app/(dashboard)/survey-types/[id]/edit/page.tsx` — hydrate questions/steps
- `store/useSurveyBuilderStore.ts` — add `loadQuestions`, `loadSteps`
- `hooks/useSurveyExport.ts` — add `credentials: 'include'` + error handling
- `app/(dashboard)/surveys/results/page.tsx` — fix column accessors
- `models/Survey.ts` — remove duplicate type alias

## Do NOT Change
- API routes
- Public survey page
- Analytics page
- Mongoose schemas (except removing the type alias)
