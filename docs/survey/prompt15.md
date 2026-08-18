# Prompt 15 — Final Comprehensive Fix: All Remaining Broken Flows

## Stack
Next.js 14, Mongoose 8, MongoDB, MUI DataGrid, TypeScript 5

## Context
After prompts 01–14, the following issues remain. This prompt fixes ALL of them
in a single pass. Each fix includes the exact file, line, before/after code.

---

## Issue 1: Client Detail Survey Tab — Global Surveys Don't Appear

**Problem:** When a survey is created without a client (`clientId: null`), it's a
"global" survey meant for all clients. But the client detail page at
`app/(dashboard)/clients/[id]/page.tsx` line 39 queries:
```typescript
const { data: surveysData } = useSurveys({ clientId: id, limit: 50 });
```
This ONLY returns surveys where `clientId === id`. Global surveys (`clientId: null`)
never appear under any client.

**Fix:** Query both: surveys assigned to this client AND global surveys.

**File:** `app/api/surveys/route.ts`

Change lines 26-28: when `clientId` is passed, use `$or` to include both
client-specific AND global surveys:

```typescript
// Before (lines 26-28):
if (surveyTypeId) filter.surveyTypeId = surveyTypeId;
if (clientId)     filter.clientId = clientId;
if (status)       filter.status = status;

// After:
if (surveyTypeId) filter.surveyTypeId = surveyTypeId;
if (clientId)     filter.$or = [{ clientId }, { clientId: null }];
if (status)       filter.status = status;
```

---

## Issue 2: Survey Public Link — publicUrl Points to Slug Route Not ID Route

**Problem:** When a survey is created, the POST response includes:
```typescript
const publicUrl = `${BASE_URL}/surveys/${publicSlug}`;
```
This generates a URL like `http://localhost:3000/surveys/abc123`. But there's
also the `/surveyclient/[id]` route. The surveys page should display both links.

The slug-based route (`/surveys/[slug]`) is the public form page. It uses
`publicSlug`. The `/surveyclient/[id]` route uses the MongoDB `_id`.

**Fix:** Also return the `surveyclientUrl` in the POST response.

**File:** `app/api/surveys/route.ts`

After line 78, add:
```typescript
const surveyclientUrl = `${BASE_URL}/surveyclient/${survey._id}`;
```

And update the response:
```typescript
return successResponse({ ...surveyObj, publicUrl, surveyclientUrl }, undefined, 201);
```

---

## Issue 3: Survey Results Page — Row Click Navigation

**Problem already fixed in Prompt 13** — but verify the result detail page
expects `surveyId` (the custom string ID like `SRV-001`), not MongoDB `_id`.

**File:** `app/(dashboard)/surveys/results/[id]/page.tsx` line 24-25:
```typescript
const { data: surveyData } = useSurveyDetail(params.id); // calls GET /api/surveys/${params.id}
const { data: responseData } = useSurveyResponse(params.id); // calls GET /api/surveys/${params.id}/response
```

Both call `Survey.findOne({ surveyId: params.id })`. So the navigation from results
page must pass the `surveyId` string (like `SRV-001`), not the MongoDB `_id`.

**File:** `app/(dashboard)/surveys/results/page.tsx` — verify current fix:
```typescript
onRowClick={(params) => {
  const survey = params.row.surveyId as Record<string, unknown> | undefined;
  const id = (survey?.surveyId ?? params.row.surveyId) as string;
  router.push(`/surveys/results/${id}`);
}}
```
This is correct — it extracts `surveyId` string from the populated object. ✅

---

## Issue 4: Surveys Page Public Link Column — Show Copy-able Link

**Problem:** The surveys list page doesn't show the public link or a way to copy it.
Users need to see/copy the public link to share the survey.

**File:** `app/(dashboard)/surveys/page.tsx`

Add a `publicSlug` column after the status column:

```typescript
{
  field: 'publicSlug',
  headerName: 'Public Link',
  width: 120,
  renderCell: (params) => {
    const slug = params.value as string;
    if (!slug) return '-';
    return (
      <Chip
        label="Copy Link"
        size="small"
        variant="outlined"
        color="primary"
        clickable
        onClick={(e) => {
          e.stopPropagation();
          const url = `${window.location.origin}/surveys/${slug}`;
          navigator.clipboard.writeText(url);
        }}
      />
    );
  },
},
```

Also add a "Copy ID Link" column for `/surveyclient/[id]`:
```typescript
{
  field: '_id',
  headerName: 'Direct Link',
  width: 120,
  renderCell: (params) => (
    <Chip
      label="Copy Link"
      size="small"
      variant="outlined"
      color="secondary"
      clickable
      onClick={(e) => {
        e.stopPropagation();
        const url = `${window.location.origin}/surveyclient/${params.value}`;
        navigator.clipboard.writeText(url);
      }}
    />
  ),
},
```

---

## Verification Checklist

1. `npx tsc --noEmit` — zero errors
2. `next build` — exit 0
3. `/clients` page — loads (migration already done)
4. `/clients/[id]` → Surveys tab — shows BOTH client-specific AND global surveys
5. `/surveys` — shows public link copy buttons
6. `/surveys/new` — create without client → survey appears in all client tabs
7. `/survey-types` — preview eye icon → questions show in dialog
8. `/surveys/results` → click row → detail page loads with answers
9. Open public link (slug) in incognito → survey form loads
10. Open public link (id) in incognito → survey form loads
11. Submit public form → check in results

## Files Modified
- `app/api/surveys/route.ts` — $or query for global surveys + surveyclientUrl
- `app/(dashboard)/surveys/page.tsx` — public link copy columns

## Already Fixed (Prompts 12-13)
- `name` → `fullName` populate in 3 API files
- `statusColors` keys in client detail
- DRAFT rejection in public routes
- Preview component accepts props
- Preview dialog on survey-types page
- Migration script fixed and executed
