# Prompt 10 — Final Build Verification & End-to-End Flow Validation

## Stack
Next.js 14, TypeScript 5, Mongoose 8, Vercel

## Context
This is the final prompt after Prompts 06–09. It runs the full verification suite, checks for TypeScript errors, validates the build, and performs a complete end-to-end code trace of every new flow introduced.

## Pre-Work — Read These Files First
Only if a build or type error is discovered. No proactive reads needed.

---

## Step 1 — TypeScript Compilation Check

```bash
npx tsc --noEmit 2>&1 | head -50
```

**Expected:** Zero errors (excluding pre-existing test-only errors in `__tests__/`).

If any errors remain, fix them immediately:
- Missing imports → add them
- Type mismatches from phoneNumber→phoneNumbers migration → update types
- New `PHONE` enum not recognized → ensure types/index.ts, SurveyType model, and Zod validators all include it

---

## Step 2 — Next.js Production Build

```bash
npx next build 2>&1 | tail -40
```

**Expected:** Build exits 0. Verify these new routes appear in the output:
- `ƒ /api/public/surveyclient/[id]`
- `ƒ /api/survey-responses/[id]/assign-client`
- `ƒ /surveyclient/[id]`

---

## Step 3 — Trace New Flows

### Flow A: Archive Survey Type
```
User clicks Archive on /survey-types page
→ setArchiveTarget(params.row.surveyTypeId)  ← NOT params.id
→ handleArchive(surveyTypeId) → useArchiveSurveyType.mutateAsync(surveyTypeId)
→ DELETE /api/survey-types/${surveyTypeId}
→ SurveyType.findOneAndUpdate({ surveyTypeId }) → isActive: false
→ Status chip shows "Archived"
```

### Flow B: Create Survey Without Client
```
User on /surveys/new → selects survey type, skips client
→ Validation: only surveyTypeId required (not client)
→ POST /api/surveys { surveyTypeId, clientId: null }
→ Survey.create({ clientId: null })
→ Redirect to /surveys
```

### Flow C: Public Survey with Phone
```
Visitor opens /surveyclient/{mongo_id}
→ GET /api/public/surveyclient/{id}
→ Renders MM Pharma branded form with PHONE question (MuiTelInput)
→ User submits phone: "+213 772 60 52 62"
→ POST /api/public/surveyclient/{id} { answers: [...] }
→ Extract PHONE answer → normalizePhone → "+213772605262"
→ Client.findOne({ phoneNumbers: "+213772605262" })
→ If found: response.clientId = client._id
→ If not: response.clientId = null, respondentPhone = "+213772605262"
→ SurveyResponse.create()
```

### Flow D: Admin Assigns Client to Unmatched Response
```
Admin views /surveys/results/{id} → sees "No Client" warning
→ Searches client via Autocomplete
→ POST /api/survey-responses/{responseId}/assign-client { clientId }
→ response.clientId = client._id
→ Client.phoneNumbers.push(normalizedPhone)  ← if not already in array
→ SurveyResponse.updateMany({ respondentPhone, clientId: null })  ← bulk-assign same phone
→ Future submissions with this phone auto-match
```

### Flow E: Phone Normalization
```
Input: "+213 0772 60 52 62"
→ Strip spaces: "+2130772605262"
→ Algeria rule: +2130... → remove leading 0 after +213
→ Result: "+213772605262"

Input: "+213 772 60 52 62"
→ Strip spaces: "+213772605262"
→ No leading 0 → unchanged
→ Result: "+213772605262"

Both inputs match the same client.
```

---

## Step 4 — Verify Dark Mode

```bash
grep -rn "dark:" app/(dashboard)/surveys/analytics/page.tsx | wc -l
```

**Expected:** 20+ occurrences of `dark:` variants. Confirm every hardcoded `text-[#1E293B]` has a corresponding `dark:text-[#e8ecf4]`.

---

## Step 5 — Check Console Cleanup

```bash
grep -rn "console.log" app/api/public/surveyclient/ app/api/survey-responses/ lib/utils/phone.ts scripts/ 2>/dev/null
```

Remove any development console.log statements. Keep console.error for actual errors only.

---

## Step 6 — Verify Middleware Allowlists

Check that both public routes are accessible without auth:

```typescript
// In middleware.ts, verify this condition covers:
// /surveys/[slug]         ← existing
// /surveyclient/[id]      ← NEW
// /api/public/*           ← both API routes
```

---

## Summary of All Changes (Prompts 06–10)

| Prompt | Scope | Files New | Files Changed |
|--------|-------|-----------|---------------|
| 06 | Archive fix, optional client, PHONE type | 0 | 9 |
| 07 | Phone array migration & normalization | 2 | ~15 |
| 08 | Phone matching & client assignment | 1 | 5 |
| 09 | Dark mode fix, /surveyclient route | 3 | 2 |
| 10 | Verification & deploy | 0-N | fix survivors |

**Total new issues resolved: 7 features/fixes from user requirements**

---

## Deploy

After all checks pass:

```bash
git add -A
git commit -m "feat(surveys): phone matching, optional client, archive fix, public branded route, dark mode analytics"
git push
```
