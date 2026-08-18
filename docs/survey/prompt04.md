# Prompt 04 — Builder UX Polish: Quick-Add Completeness, Keyboard Shortcuts, Builder Cleanup

## Stack
Next.js 14, React 18, MUI, @dnd-kit, Zustand, Vercel

## Context
The SurveyTypeBuilder has minor UX gaps: the "More..." quick-add button only adds LONG_TEXT (missing DATE, MULTIPLE_CHOICE), the edit page doesn't load questions from the API (covered in prompt02 — verify it's done), and the builder could use minor polish. This prompt wraps up all builder UX issues.

## Pre-Work — Read These Files First
1. `components/organisms/survey/SurveyTypeBuilder.tsx` — full file
2. `components/molecules/QuestionCard.tsx` — question editing UI
3. `components/molecules/StepManager.tsx` — step add/remove/rename
4. `components/atoms/QuestionTypeSelect.tsx` — available question types
5. `store/useSurveyBuilderStore.ts` — full store
6. `types/index.ts` — `QuestionType` enum values

---

## Fix 1 — Complete Quick-Add Chips

**Problem:** The quick-add bar shows: Short Text, Choice, Rating, Yes/No, Number, and a generic "More..." that only adds LONG_TEXT. Missing: DATE, LONG_TEXT, MULTIPLE_CHOICE.

**In `components/organisms/survey/SurveyTypeBuilder.tsx`:**

Replace the `quickAddTypes` array and remove the "+ More..." chip:

```typescript
const quickAddTypes = [
  { type: QuestionType.SHORT_TEXT, label: 'Short Text' },
  { type: QuestionType.LONG_TEXT, label: 'Long Text' },
  { type: QuestionType.SINGLE_CHOICE, label: 'Single Choice' },
  { type: QuestionType.MULTIPLE_CHOICE, label: 'Multiple Choice' },
  { type: QuestionType.RATING, label: 'Rating' },
  { type: QuestionType.BOOLEAN, label: 'Yes/No' },
  { type: QuestionType.NUMBER, label: 'Number' },
  { type: QuestionType.DATE, label: 'Date' },
];
```

Remove the standalone "+ More..." `<Chip>` (around line 120-127):
```diff
-            <Chip
-              label="+ More..."
-              variant="outlined"
-              size="small"
-              onClick={() => addQuestion(QuestionType.LONG_TEXT)}
-              clickable
-            />
```

---

## Fix 2 — Public Survey Time Estimate

**Problem:** The public survey welcome page hardcodes "2–3 min" regardless of question count. A 20-question survey takes longer than a 3-question one.

**In `app/surveys/[slug]/page.tsx`:**

Replace the hardcoded estimate in the welcome screen (~line 547):
```typescript
<span>
  {totalQuestions <= 3 ? '1\u20132 min' : totalQuestions <= 10 ? '3\u20135 min' : '5\u201310 min'}
</span>
```

---

## Fix 3 — Builder Save Button Text

**Problem:** The save button uses the `mutation` variable (line 53: `const mutation = isEditing ? updateSurveyType : createSurveyType;`), but `mutation.isPending` is also checked on line 165. However, the `mutation` variable is declared but then the actual mutations (`updateSurveyType` / `createSurveyType`) are called directly in `handleSave` — the `mutation` variable is unused dead code.

**In `components/organisms/survey/SurveyTypeBuilder.tsx`:**

Remove the dead `mutation` variable (line 53):
```diff
- const mutation = isEditing ? updateSurveyType : createSurveyType;
```

Update the button disabled/pending check (line 165) to use the actual mutations:
```typescript
const isPending = isEditing ? updateSurveyType.isPending : createSurveyType.isPending;

// In the button:
disabled={!title || questions.length === 0 || isPending}
// ...
{isPending ? 'Saving...' : isEditing ? 'Update Survey Type' : 'Save Survey Type'}
```

---

## Verification Checklist

1. `npx tsc --noEmit` — zero errors
2. All 8 question types (SHORT_TEXT, LONG_TEXT, SINGLE_CHOICE, MULTIPLE_CHOICE, RATING, BOOLEAN, NUMBER, DATE) appear as quick-add chips
3. No "+ More..." orphan chip
4. Time estimate dynamically adjusts based on question count
5. Save button reflects correct pending state
6. `next build` completes without errors

## Files Modified
- `components/organisms/survey/SurveyTypeBuilder.tsx` — quick-add, dead code
- `app/surveys/[slug]/page.tsx` — time estimate

## Do NOT Change
- API routes
- Mongoose models
- Store (unless prompt02 `loadQuestions`/`loadSteps` wasn't applied yet)
- Analytics page
