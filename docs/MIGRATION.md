# MUI Migration Dashboard

Generated: 2026-03-28 01:23:50

## Totals by Category

| Category | Count | Severity |
|---|---:|---|
| CAT-A Native interactive | 67 | error |
| CAT-B Native structural | 52 | warning |
| CAT-C Self-built primitives | 0 | error |
| CAT-D Third-party UI imports | 11 | error |
| CAT-E Inline/class styling | 284 | warning |
| Total | 414 | mixed |

## Top 10 Most Violated Files

| File | Violations |
|---|---:|
| app/(dashboard)/businesses/[id]/page.tsx | 70 |
| app/(dashboard)/businesses/page.tsx | 59 |
| app/(dashboard)/workers/page.tsx | 56 |
| app/(dashboard)/audit/page.tsx | 55 |
| app/(dashboard)/commercials/page.tsx | 55 |
| app/signin/page.tsx | 30 |
| app/(dashboard)/settings/page.tsx | 29 |
| app/(dashboard)/performance/page.tsx | 28 |
| components/layout/Navbar.tsx | 17 |
| components/layout/Sidebar.tsx | 7 |

## Estimated Effort

- Estimated minutes: 503
- Estimated hours: 8.4

## Self-Built Primitive Deletion Checklist

| File | Status | Replacement |
|---|---|---|

## Notes

- Scan excludes app/src/components/ui and app/src/theme wrapper/theme layers.
- Scan excludes tests/stories and generated folders.
