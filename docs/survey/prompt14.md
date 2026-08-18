# Prompt 14 — Database Migration & Final Production Build

## Context
The `phoneNumber` → `phoneNumbers` migration script exists at `scripts/migrate-phone-to-array.ts`
but may not have been run. This is the root cause of:
- **S1:** Clients page crash (old docs fail new schema validation)
- **S4:** Phone matching fails (old docs have `phoneNumber` not `phoneNumbers`)

## Step 1 — Run Migration

```bash
npx tsx scripts/migrate-phone-to-array.ts
```

This script is idempotent — safe to run multiple times. It:
1. Renames `phoneNumber` → `phoneNumbers` as array on all Client docs
2. Renames `phoneNumber` → `phoneNumbers` as array on all Business docs
3. Drops old unique indexes (`phoneNumber_1`, `phoneNumber_1_wilayaCode_1`)
4. Creates new array indexes

## Step 2 — Full Production Build

```bash
npx next build 2>&1 | tail -30
```

Expected: exit 0, all routes compiled.

## Step 3 — Manual Smoke Test Checklist

1. [ ] Visit `/clients` — page loads without "Something went wrong"
2. [ ] Visit `/surveys/new` — create survey without client → succeeds
3. [ ] Visit `/surveys` — client column shows names, not "undefined"
4. [ ] Visit `/survey-types` — click preview eye icon → questions show
5. [ ] Publish a survey → copy public link → open in incognito
6. [ ] Fill out public survey → submit → check response in results
7. [ ] Visit `/surveys/results` — click row → detail page loads
8. [ ] If phone question exists → check auto-assignment in results

## Files Modified
None — this prompt is operational only.
