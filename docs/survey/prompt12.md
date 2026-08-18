# Prompt 12 — Fix `name` vs `fullName` Populate Mismatch + Status Colors

## Stack
Next.js 14, Mongoose 8, MongoDB, MUI DataGrid, TypeScript 5

## Context
Three bugs found in audit (C1, C2, I1, I2). The Client model uses `fullName` but
all survey/results API routes populate `clientId` with `'name email'` — so every
populated client object has `name: undefined`. This breaks client display everywhere
in the survey system. Additionally the client detail page uses old status color keys.

## Pre-Work — Read These Files First
1. `models/Client.ts` — confirm the field is `fullName` (not `name`)
2. `app/api/surveys/route.ts` — line ~33, `.populate('clientId', 'name email')`
3. `app/api/survey-results/route.ts` — line ~46, nested populate with `'name email'`
4. `app/(dashboard)/surveys/results/page.tsx` — line ~40, `client?.name` fallback
5. `app/(dashboard)/clients/[id]/page.tsx` — line ~22-26, `statusColors` map

---

## Fix 1 — surveys/route.ts: correct populate select fields

**In `app/api/surveys/route.ts`:**

Find every `.populate('clientId', ...)` call. Change `'name email'` → `'fullName email'`:

```typescript
// Before:
.populate('clientId', 'name email')

// After:
.populate('clientId', 'fullName email')
```

Apply to ALL occurrences in this file (GET list handler and any detail/single fetch).

---

## Fix 2 — survey-results/route.ts: correct nested populate select fields

**In `app/api/survey-results/route.ts`:**

Find the nested `.populate()` chain. Change every `'name email'` → `'fullName email'`
for the `clientId` path:

```typescript
// Before (wherever clientId is selected):
select: 'name email'

// After:
select: 'fullName email'
```

Also fix the direct response-level `clientId` populate added in Prompt 08:
```typescript
// Before:
.populate({ path: 'clientId', select: 'fullName phoneNumbers clientId' })

// Keep as-is — fullName is already correct here (verify it's not 'name')
```

---

## Fix 3 — surveys/results/page.tsx: fix fallback accessor

**In `app/(dashboard)/surveys/results/page.tsx`:**

Find the `clientName` column `valueGetter`. Change every `client?.name` or
`client?.fullName` check to be consistent — use `fullName` since that's the
populated field name:

```typescript
valueGetter: (_value, row) => {
  // Direct response-level clientId (from phone matching)
  const directClient = row.clientId as Record<string, unknown> | undefined;
  if (directClient?.fullName) return directClient.fullName as string;

  // Fallback: nested through populated surveyId
  const survey = row.surveyId as Record<string, unknown> | undefined;
  const client = survey?.clientId as Record<string, unknown> | undefined;
  if (client?.fullName) return client.fullName as string;

  return 'No Client';
},
```

---

## Fix 4 — clients/[id]/page.tsx: fix statusColors for Survey tab

**In `app/(dashboard)/clients/[id]/page.tsx`:**

Find the `statusColors` object (lines ~22-26). Replace the old keys with correct ones:

```typescript
const statusColors: Record<string, 'warning' | 'success' | 'error' | 'info' | 'default'> = {
  DRAFT: 'warning',
  PUBLISHED: 'success',
  CLOSED: 'error',
  EXPIRED: 'default',
};
```

Remove any old keys: `PENDING`, `ANSWERED`, `ACTIVE`, or any other non-matching values.

---

## Verification Checklist

1. `npx tsc --noEmit` — zero errors
2. Survey list page: client column shows the client's full name (not blank/undefined)
3. Survey results page: `clientName` column shows correct name or "No Client"
4. Client detail page → Surveys tab: status chips show correct colors (yellow DRAFT, green PUBLISHED, etc.)
5. `next build` succeeds

## Files Modified
- `app/api/surveys/route.ts` — populate select: `'name'` → `'fullName'`
- `app/api/survey-results/route.ts` — populate select: `'name'` → `'fullName'`
- `app/(dashboard)/surveys/results/page.tsx` — `client?.name` → `client?.fullName`
- `app/(dashboard)/clients/[id]/page.tsx` — statusColors keys

## Do NOT Change
- Client model
- Survey model
- Any other API routes
- Any other frontend pages