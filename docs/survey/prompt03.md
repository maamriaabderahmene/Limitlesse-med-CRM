# Prompt 03 — Analytics Service Fixes: Dead Pipelines, TypeScript Errors, Preview Bug

## Stack
Next.js 14, Mongoose 8, MongoDB, TypeScript 5, Recharts, Vercel

## Context
The analytics service (`lib/services/surveyAnalytics.ts`) has TypeScript compilation errors, a dead aggregation stage, and the SurveyTypePreview component has a logic bug. This prompt fixes all backend analytics issues and the preview.

## Pre-Work — Read These Files First
1. `lib/services/surveyAnalytics.ts` — full file (514 lines), focus on:
   - Line 190: dead `$match` with empty array
   - Line 276: `$sort: { _id: 1 }` — needs `1 as const`
   - Line 338: `$sort: { _id: 1 }` — needs `1 as const`
   - Line 431: `$sort: { totalAnswers: -1 }` — needs `-1 as const`
   - Lines 507-510: spread of `match.submittedAt` causes TS error
2. `app/(dashboard)/surveys/analytics/page.tsx` — Recharts type issues
3. `components/organisms/survey/SurveyTypePreview.tsx` — preview logic bug

---

## Fix 1 — Dead Aggregation Stage at Line 190

**Problem:** In `getResponseStats()`, the inner `$lookup` pipeline has:
```typescript
{ $match: { 'surveys._id': { $in: [] } } },
```
An empty `$in: []` array means this stage NEVER matches anything. The entire `ratings` facet in `getResponseStats` is dead code.

**Fix:** This facet branch is redundant — the rating calculation is already done correctly by the separate `ratingAgg` aggregation below it (lines 203-242). **Remove the entire `ratings` facet branch** from the `$facet` in `getResponseStats`, leaving only the `total` branch:

```typescript
const pipeline: mongoose.PipelineStage[] = [
  { $match: match },
  {
    $facet: {
      total: [{ $count: 'count' }],
    },
  },
];
```

---

## Fix 2 — TypeScript `$sort` Type Errors

**Problem:** Mongoose's `PipelineStage` type requires `$sort` values to be `1 | -1 | Meta`, not plain `number`. TypeScript infers `{ _id: 1 }` as `{ _id: number }`.

**In `lib/services/surveyAnalytics.ts`:**

Apply `as const` to ALL `$sort` stages. Find and fix these locations:

1. **`getSurveyResponseTrend` function** (~line 276):
```typescript
{ $sort: { _id: 1 as const } },
```

2. **`getRatingDistribution` function** (~line 338):
```typescript
{ $sort: { _id: 1 as const } },
```

3. **`getQuestionAnalytics` function** (~line 431):
```typescript
{ $sort: { totalAnswers: -1 as const } },
```

**Additionally**, type the pipeline arrays explicitly:
```typescript
const pipeline: mongoose.PipelineStage[] = [
```
This is already done in some functions but verify ALL pipeline declarations have the explicit type annotation.

---

## Fix 3 — Spread Type Error in `getQuestionAnalyticsForSurvey`

**Problem:** Lines 508-509 have:
```typescript
if (filter.dateFrom) match.submittedAt = { $gte: new Date(filter.dateFrom) };
if (filter.dateTo) match.submittedAt = { ...(match.submittedAt as object ?? {}), $lte: new Date(filter.dateTo) };
```

The spread of `match.submittedAt as object` fails because TypeScript can't confirm it's an object type.

**Fix:** Use explicit typing:
```typescript
const match: Record<string, unknown> = {};
const dateFilter: Record<string, Date> = {};
if (filter.dateFrom) dateFilter.$gte = new Date(filter.dateFrom);
if (filter.dateTo) dateFilter.$lte = new Date(filter.dateTo);
if (Object.keys(dateFilter).length > 0) match.submittedAt = dateFilter;
```

---

## Fix 4 — Analytics Page Recharts Type Errors

**Problem:** In `app/(dashboard)/surveys/analytics/page.tsx`:
- Line 198: PieChart `Cell` callback has implicit `any` parameters
- Line 209: Recharts `Tooltip` formatter type mismatch

**Fix the PieChart Cell mapping** (~line 198):
```typescript
{ratingDist.map((_entry: { rating: number; count: number; percentage: number }, i: number) => (
  <Cell key={i} fill={COLORS[i % COLORS.length]} />
))}
```

**Fix the Tooltip formatter** (~line 209):
```typescript
<Tooltip
  contentStyle={{
    borderRadius: 12,
    border: '1px solid #E2E8F0',
    boxShadow: '0 4px 12px rgba(0,0,0,0.08)',
    fontSize: 13,
  }}
  formatter={(value: number | string) => [`${value}`, 'Count']}
/>
```

---

## Fix 5 — SurveyTypePreview Logic Bug

**Problem:** In `components/organisms/survey/SurveyTypePreview.tsx` line 12:
```typescript
if (!title && questions.length === 0) {
```

The condition `!title && questions.length === 0` is correct individually, but the intent is wrong. When `title` exists but `questions` is empty, the preview shows an empty card. The condition should show the placeholder when BOTH are empty (which is what it does), but also when questions is empty regardless of title:

Actually, the real bug is more subtle: `questions.length` evaluates to a number (0 is falsy), so `!title && questions.length === 0` actually works correctly. But the component shows nothing useful when there's a title but no questions.

**Fix:** Show placeholder when there are no questions, regardless of title:
```typescript
if (questions.length === 0) {
  return (
    <Typography variant="body2" color="text.disabled" textAlign="center" py={4}>
      Add questions to see a live preview
    </Typography>
  );
}
```

---

## Verification Checklist

1. `npx tsc --noEmit` — zero errors in `surveyAnalytics.ts` and `analytics/page.tsx`
2. Analytics page loads without runtime errors
3. Rating distribution chart renders when there's rating data
4. Question breakdown section renders with proper data
5. Preview panel shows placeholder correctly when no questions exist
6. `next build` completes without errors (Vercel pre-deploy check)

## Files Modified
- `lib/services/surveyAnalytics.ts` — dead facet, `$sort` types, spread fix
- `app/(dashboard)/surveys/analytics/page.tsx` — Recharts types
- `components/organisms/survey/SurveyTypePreview.tsx` — preview logic

## Do NOT Change
- API route handlers
- Mongoose models
- Frontend pages other than analytics
- Store or hooks
