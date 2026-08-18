# Prompt 09 — Analytics Dark/Light Mode Fix & Branded Public Survey Route

## Stack
Next.js 14 (App Router), React 18, Recharts, MUI, Tailwind CSS (dark class), Vercel

## Context
This prompt fixes two visual issues:
1. The survey analytics page uses hardcoded light-only colors (e.g., `text-[#1E293B]`, `bg-white`, `border-[#E2E8F0]`) that become unreadable in dark mode
2. Creates the new public survey route `/surveyclient/[id]` that previews a single survey using MM Pharma brand identity, accessible without any auth, using the survey's MongoDB `_id` directly

## Pre-Work — Read These Files First
1. `app/(dashboard)/surveys/analytics/page.tsx` — full file (280 lines), all hardcoded colors
2. `app/src/theme/index.tsx` — theme system, `useColorMode`, dark/light palettes
3. `app/surveys/[slug]/page.tsx` — existing public survey form (for reference)
4. `app/surveys/[slug]/layout.tsx` — existing public survey layout (MM Pharma branding)
5. `middleware.ts` — public path allowlisting
6. `app/api/public/surveys/[slug]/route.ts` — existing public API (for reference)

---

## Fix 1 — Analytics Page Dark Mode Compatibility

**Problem:** The analytics page uses direct CSS classes like `text-[#1E293B]`, `bg-white`, `border-[#E2E8F0]` everywhere. In dark mode, `bg-white` text on a dark background is fine, but `text-[#1E293B]` (near-black text) on a dark background is invisible.

**Solution:** Replace all hardcoded color classes with MUI theme-aware equivalents. Since this page uses Tailwind utility classes (not MUI components), we need to use `dark:` variants.

**In `app/(dashboard)/surveys/analytics/page.tsx`:**

### 1a. Replace KpiCard colors:
```typescript
function KpiCard({ icon: Icon, label, value, sub, color }: {
  icon: React.ElementType; label: string; value: string | number; sub?: string; color: string;
}) {
  return (
    <div className="bg-white dark:bg-[#111520] rounded-2xl border border-[#E2E8F0] dark:border-[#1e2433] p-5 transition-all duration-200 hover:shadow-md hover:border-[#44A1A0]/30">
      <div className="flex items-start justify-between mb-3">
        <span className="text-xs font-medium text-[#64748B] dark:text-[#8b95a8] uppercase tracking-wider">{label}</span>
        <div className="w-9 h-9 rounded-xl flex items-center justify-center" style={{ backgroundColor: `${color}15` }}>
          <Icon className="w-4.5 h-4.5" style={{ color }} />
        </div>
      </div>
      <div className="text-2xl font-bold text-[#1E293B] dark:text-[#e8ecf4]">{value}</div>
      {sub && <div className="text-xs text-[#94A3B8] dark:text-[#8b95a8] mt-1">{sub}</div>}
    </div>
  );
}
```

### 1b. Apply dark: variants to ALL elements in the page:

Use these mapping rules consistently:
| Light value | Dark variant |
|-------------|-------------|
| `text-[#1E293B]` | `dark:text-[#e8ecf4]` |
| `text-[#64748B]` | `dark:text-[#8b95a8]` |
| `text-[#475569]` | `dark:text-[#8b95a8]` |
| `text-[#94A3B8]` | `dark:text-[#8b95a8]` |
| `bg-white` | `dark:bg-[#111520]` |
| `bg-[#F8FAFC]` | `dark:bg-[#0b0e14]` |
| `bg-[#F1F5F9]` | `dark:bg-[#1e2433]` |
| `border-[#E2E8F0]` | `dark:border-[#1e2433]` |
| `border-[#CBD5E1]` | `dark:border-[#1e2433]` |
| `border-[#F1F5F9]` | `dark:border-[#1e2433]` |

### 1c. Fix Recharts Tooltip in dark mode:

The Tooltip `contentStyle` must be theme-aware. Since Recharts doesn't support `dark:` classes, use the `useColorMode` hook:

```typescript
import { useColorMode } from '@/app/src/theme';

// Inside component:
const { mode } = useColorMode();
const isDark = mode === 'dark';

// Tooltip contentStyle:
contentStyle={{
  borderRadius: 12,
  border: `1px solid ${isDark ? '#1e2433' : '#E2E8F0'}`,
  boxShadow: `0 4px 12px rgba(0,0,0,${isDark ? 0.3 : 0.08})`,
  fontSize: 13,
  backgroundColor: isDark ? '#111520' : '#ffffff',
  color: isDark ? '#e8ecf4' : '#1E293B',
}}
```

### 1d. Fix gradient bar colors for question breakdown:

The gradient `from-[#44A1A0] to-[#78CDD7]` works in both modes (it's a brand color), so no change needed there.

---

## Fix 2 — Create `/surveyclient/[id]` Public Survey Route

This creates a branded public survey page at `/surveyclient/[id]` where `[id]` is the MongoDB `_id` of the survey. No auth required. Different from the slug-based route — this is a direct link using the survey's database ID.

### 2a. Create the API route

**Create `app/api/public/surveyclient/[id]/route.ts`:**

```typescript
import { NextRequest } from 'next/server';
import connectDB from '@/lib/db';
import Survey from '@/models/Survey';
import SurveyType from '@/models/SurveyType';
import SurveyResponse from '@/models/SurveyResponse';
import { successResponse, errorResponse } from '@/lib/utils/apiResponse';
import { createAuditLog } from '@/lib/audit';
import { genResponseId } from '@/lib/utils/idGen';
import { AuditAction, TargetType, SurveyStatus } from '@/types';
import { rateLimit } from '@/lib/rateLimit';
import crypto from 'crypto';
import mongoose from 'mongoose';

export async function GET(_req: NextRequest, { params }: { params: { id: string } }) {
  await connectDB();

  if (!mongoose.Types.ObjectId.isValid(params.id)) {
    return errorResponse('NOT_FOUND', 'Invalid survey ID.', 404);
  }

  const survey = await Survey
    .findById(params.id)
    .populate<{ surveyTypeId: typeof SurveyType }>('surveyTypeId')
    .lean();

  if (!survey) {
    return errorResponse('NOT_FOUND', 'Survey not found.', 404);
  }

  if (survey.status === 'CLOSED') {
    return errorResponse('GONE', 'This survey is closed.', 410);
  }

  if (survey.status === 'EXPIRED' || (survey.expiresAt && new Date(survey.expiresAt) < new Date())) {
    return errorResponse('GONE', 'This survey has expired.', 410);
  }

  const surveyType = survey.surveyTypeId as unknown as {
    title: string; description: string; questions: unknown[]; steps: unknown[]
  };

  return successResponse({
    surveyId:    survey._id,
    title:       surveyType.title,
    description: surveyType.description,
    questions:   surveyType.questions,
    steps:       surveyType.steps,
    status:      survey.status,
  });
}

// POST handler - same logic as slug route but looks up by _id
export async function POST(req: NextRequest, { params }: { params: { id: string } }) {
  // Same as /api/public/surveys/[slug]/route.ts POST handler
  // but finds survey by _id instead of publicSlug
  // Copy the POST handler logic, change:
  //   Survey.findOne({ publicSlug: params.slug }) → Survey.findById(params.id)
  // Keep rate limiting, validation, client matching (from Prompt 08), audit logging
}
```

### 2b. Add middleware exception

**In `middleware.ts`:**

Add the new public route to the allowlist (around line 47–54):
```typescript
// Public survey form — outside dashboard group, no JWT check
if (
  (pathname.startsWith('/surveys/') &&
    pathname !== '/surveys' &&
    !pathname.startsWith('/surveys/results') &&
    !pathname.startsWith('/surveys/analytics')) ||
  pathname.startsWith('/surveyclient/')           // ← ADD THIS
) {
  return NextResponse.next();
}
```

### 2c. Create the frontend page

**Create `app/surveyclient/[id]/layout.tsx`:**
Copy from `app/surveys/[slug]/layout.tsx` — same MM Pharma branded layout with logo, header, footer. Add the MM Pharma logo using a properly sized SVG or the existing brand assets.

**Create `app/surveyclient/[id]/page.tsx`:**
Copy from `app/surveys/[slug]/page.tsx` and modify:
1. Change the API endpoint from `/api/public/surveys/${slug}` → `/api/public/surveyclient/${id}`
2. Use `params.id` instead of `params.slug`
3. Everything else stays the same (question rendering, submission, state machine)

### 2d. Ensure the API route for the public path is also allowlisted in middleware

Add to `PUBLIC_PATHS` or handle it:
```typescript
// In the middleware auth check, add:
if (pathname.startsWith('/api/public/')) return NextResponse.next();
```
This already works since `/api/public/surveys/[slug]` is handled similarly — verify the existing code handles `/api/public/*` paths.

---

## Verification Checklist

1. `npx tsc --noEmit` — zero errors
2. Analytics page in dark mode: all text readable, cards have dark backgrounds, charts have dark tooltips
3. Analytics page in light mode: no visual regression from current state
4. `/surveyclient/{mongodb_id}` loads the survey without any login
5. `/surveyclient/{mongodb_id}` shows MM Pharma branding (header, footer, logo)
6. Submitting answers on `/surveyclient/[id]` works correctly
7. Invalid/expired/closed surveys show appropriate error states
8. `next build` succeeds

## Files Modified
- `app/(dashboard)/surveys/analytics/page.tsx` — dark mode CSS variants
- `app/api/public/surveyclient/[id]/route.ts` — **NEW** public API by _id
- `app/surveyclient/[id]/layout.tsx` — **NEW** branded layout
- `app/surveyclient/[id]/page.tsx` — **NEW** public survey page
- `middleware.ts` — allowlist `/surveyclient/` path

## Do NOT Change
- Existing `/surveys/[slug]` public route (keep both routes working)
- Survey model
- SurveyType model
- SurveyResponse model
- Builder components
