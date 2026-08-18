# BizTrack CRM — Survey System: Definitive Fix & Test Prompt Pipeline

> **Generated:** 2026-07-06  
> **Based on:** Audit of prompts 01–15, survey.md, survey-system.md, Survey01.md, survey02.md, survey03.md  
> **Architecture:** Next.js 14 App Router · Mongoose 8 · MongoDB · NextAuth v5 · MUI DataGrid · TanStack Query · Zustand · Vercel

---

## MASTER BUG REGISTRY

Before the prompts, here is every confirmed or strongly inferred bug across all layers.

### 🔴 CRITICAL (blocks core functionality)

| ID | File | Evidence | Description |
|----|------|----------|-------------|
| **C1** | `models/Survey.ts` | survey.md Task 2 shows `status: 'PENDING'\|'ANSWERED'\|'EXPIRED'`; survey-system.md says it should be `DRAFT\|PUBLISHED\|CLOSED\|EXPIRED` | **Status enum mismatch** — original model uses old statuses; after refactor they may or may not be aligned depending on which session applied the change last |
| **C2** | `models/SurveyResponse.ts` | survey.md Task 3 has `{ surveyId:1 } unique:true`; survey-system.md says it was removed | **Unique index on surveyId** — if not removed, second submission from same survey crashes with E11000 |
| **C3** | `app/api/survey-types/[id]/route.ts` | survey-system.md §9 says "No DELETE/PATCH route exists" | **Missing [id] route** — PATCH and DELETE return 404; archive button broken |
| **C4** | `app/api/public/surveys/[slug]/route.ts` | survey.md POST checks `status !== 'PENDING'`; architecture uses `DRAFT/PUBLISHED` | **Wrong status guard on public POST** — if model was updated but guard wasn't, no survey is ever PUBLISHED from public perspective |
| **C5** | `models/Client.ts` | prompt07 migrated `phoneNumber→phoneNumbers`; if migration not run, model validation crashes every Client load | **Phone migration not run** — S1 "Clients page Something went wrong" |
| **C6** | `app/api/public/surveyclient/[id]/route.ts` | prompt09 says "Copy the POST handler"; prompt11 §2 asks "is POST a stub?" | **`/surveyclient/[id]` POST is incomplete** — GET may work but POST may be a comment or stub |
| **C7** | `app/(dashboard)/surveys/results/page.tsx` | prompt13 Fix 2 — `params.row.surveyId` is a populated object, not a string | **Row click navigates to `[object Object]`** — detail page never loads |

### 🟡 IMPORTANT (feature broken but app doesn't crash)

| ID | File | Evidence | Description |
|----|------|----------|-------------|
| **I1** | `app/api/surveys/route.ts` | prompt12 Fix 1-2; prompt15 Fix 1 | `clientId` populate uses `'name email'` but Client model has `fullName` — client column blank |
| **I2** | `app/api/survey-results/route.ts` | same as I1 | Same populate bug in nested clientId |
| **I3** | `app/(dashboard)/surveys/results/page.tsx` | prompt12 Fix 3 | `client?.name` accessor — should be `client?.fullName` |
| **I4** | `app/(dashboard)/surveys/page.tsx` | prompt13 Fix 1 | Line 47: `row.clientId?.name` not `?.fullName` |
| **I5** | `app/api/public/surveys/[slug]/route.ts` | prompt13 Fix 3 | No DRAFT rejection — DRAFT surveys publicly accessible |
| **I6** | `app/api/public/surveyclient/[id]/route.ts` | prompt13 Fix 3 | Same missing DRAFT rejection |
| **I7** | `store/useSurveyBuilderStore.ts` | prompt02 Fix 2 | `loadQuestions` / `loadSteps` methods may not exist — edit page shows blank builder |
| **I8** | `app/(dashboard)/survey-types/[id]/edit/page.tsx` | prompt02 Fix 2 | `useEffect` only hydrates title/description, not questions/steps |
| **I9** | `hooks/useSurveyExport.ts` | prompt02 Fix 3 | Raw `fetch()` without `credentials: 'include'` — export may 401 on Vercel |
| **I10** | `app/(dashboard)/surveys/new/page.tsx` | prompt06 Fix 2 | Client field marked `required`, blocks survey creation without client |
| **I11** | `app/(dashboard)/survey-types/page.tsx` | prompt06 Fix 1 | Archive passes `params.id` (`_id`) not `params.row.surveyTypeId` — DELETE always 404 |
| **I12** | `app/api/surveys/route.ts` | prompt15 Fix 1 | `$or` not used for `clientId` filter — global surveys (`clientId:null`) never appear in client tabs |
| **I13** | `components/organisms/survey/SurveyTypePreview.tsx` | prompt13 Fix 5 | Reads from Zustand store only; list-page preview shows nothing |
| **I14** | `lib/services/surveyAnalytics.ts` | prompt03 Fix 1 | Dead `$match: { $in: [] }` stage kills entire ratings facet |
| **I15** | `lib/services/surveyAnalytics.ts` | prompt03 Fix 2-3 | `$sort` stages need `as const`, spread type error on `submittedAt` |
| **I16** | `app/api/public/surveys/[slug]/route.ts` | prompt08 Fix 2 | Phone extraction + client matching logic NOT in POST handler |
| **I17** | `models/SurveyResponse.ts` | prompt08 Fix 1 | `clientId` and `respondentPhone` fields not present |
| **I18** | `app/api/survey-responses/[id]/assign-client/route.ts` | prompt08 Fix 3 | File may not exist |
| **I19** | `app/surveyclient/[id]/page.tsx` | prompt09 Fix 2c | File may not exist |
| **I20** | `middleware.ts` | prompt09 Fix 2b | `/surveyclient/` path may not be in public allowlist |

### 🟢 MINOR (cosmetic / DX)

| ID | File | Description |
|----|------|-------------|
| **M1** | `app/(dashboard)/surveys/page.tsx` | `statusColors` uses `PENDING/ANSWERED` — all chips gray |
| **M2** | `app/(dashboard)/clients/[id]/page.tsx` | `statusColors` uses old keys |
| **M3** | `components/organisms/survey/SurveyTypeBuilder.tsx` | Dead `mutation` variable; missing DATE, MULTIPLE_CHOICE in quick-add |
| **M4** | `app/surveys/[slug]/page.tsx` | Hardcoded "2–3 min" estimate |
| **M5** | `app/(dashboard)/surveys/page.tsx` | No public link copy button visible to user |
| **M6** | `app/(dashboard)/surveys/results/page.tsx` | No `respondentPhone` column |
| **M7** | `app/(dashboard)/surveys/analytics/page.tsx` | Hardcoded light-mode colors — dark mode unreadable |
| **M8** | `lib/validators/survey.ts` | Missing `PHONE` in question type Zod enum |
| **M9** | `types/index.ts` | `SurveyStatus` may still exist as removed type alias |

---

## ARCHITECTURE GROUND TRUTH

After all sessions, the intended architecture is:

```
Survey Lifecycle: DRAFT → PUBLISHED → CLOSED | EXPIRED
Responses:        Multiple per survey (no unique constraint on surveyId)
Public Routes:    /surveys/[slug]         → slug-based (original)
                  /surveyclient/[id]      → MongoDB _id-based (branded)
Client Match:     PHONE answer → normalizePhone → Client.findOne({ phoneNumbers })
Phone Storage:    phoneNumbers: string[]  (was phoneNumber: string)
```

**ID strategy (custom strings, not MongoDB `_id`):**
- SurveyType: `STYP-XXXXXXXX`
- Survey: `SURV-XXXXXXXX`
- Response: `RESP-XXXXXXXX`
- Question: 6-char nanoid
- PublicSlug: 12-char nanoid

**All routes look up by custom ID:**
- `SurveyType.findOne({ surveyTypeId: params.id })`
- `Survey.findOne({ surveyId: params.id })`
- `SurveyResponse.findOne({ responseId: params.id })`

---

## PRE-FLIGHT CHECKLIST

Run before any prompt:

```bash
# 1. Confirm current TypeScript errors
npx tsc --noEmit 2>&1 | head -60

# 2. Confirm migration status
npx tsx scripts/migrate-phone-to-array.ts   # idempotent — safe to run again

# 3. Check which critical files exist
ls app/api/survey-types/[id]/route.ts
ls app/api/survey-responses/[id]/assign-client/route.ts
ls app/api/public/surveyclient/[id]/route.ts
ls app/surveyclient/[id]/page.tsx
ls app/surveyclient/[id]/layout.tsx
ls lib/utils/phone.ts
ls scripts/migrate-phone-to-array.ts
```

---

## PROMPT A — Foundation: Models, Types, Migration

**Scope:** Fix all model-level bugs. Zero data-layer errors after this prompt.

**Read first:**
1. `models/Survey.ts` — confirm status enum, `responsesCount`, `publishedAt`, `closedAt`, `clientId` optional
2. `models/SurveyResponse.ts` — confirm `{ surveyId:1 }` unique index is removed, `clientId`+`respondentPhone` fields exist
3. `models/SurveyType.ts` — confirm `PHONE` in question type enum, `{ _id:false }` on sub-docs
4. `models/Client.ts` — confirm `phoneNumbers: string[]` with pre-save normalize hook
5. `models/Business.ts` — confirm `phoneNumbers: string[]`
6. `types/index.ts` — confirm enums
7. `scripts/migrate-phone-to-array.ts` — confirm it exists

---

### A.1 — Ensure `models/Survey.ts` is fully up to date

The model must have:

```typescript
// models/Survey.ts
import mongoose, { Schema, Document, Model } from 'mongoose';
import { SurveyStatus } from '@/types';  // enum, NOT a string union

export interface ISurvey extends Document {
  surveyId:       string;
  surveyTypeId:   mongoose.Types.ObjectId;
  clientId:       mongoose.Types.ObjectId | null;   // nullable — optional client
  createdBy:      mongoose.Types.ObjectId;
  publicSlug:     string;
  expiresAt:      Date | null;
  status:         SurveyStatus;
  responsesCount: number;
  publishedAt:    Date | null;
  closedAt:       Date | null;
  createdAt:      Date;
  updatedAt:      Date;
}

const SurveySchema = new Schema<ISurvey>(
  {
    surveyId:       { type: String, required: true, unique: true },
    surveyTypeId:   { type: Schema.Types.ObjectId, ref: 'SurveyType', required: true },
    clientId:       { type: Schema.Types.ObjectId, ref: 'Client', default: null },
    createdBy:      { type: Schema.Types.ObjectId, ref: 'User', required: true },
    publicSlug:     { type: String, required: true, unique: true },
    expiresAt:      { type: Date, default: null },
    status: {
      type:    String,
      enum:    Object.values(SurveyStatus),
      default: SurveyStatus.DRAFT,
    },
    responsesCount: { type: Number, default: 0 },
    publishedAt:    { type: Date, default: null },
    closedAt:       { type: Date, default: null },
  },
  { timestamps: true, strict: true, versionKey: false }
);

SurveySchema.index({ surveyId: 1 }, { unique: true });
SurveySchema.index({ publicSlug: 1 }, { unique: true });
SurveySchema.index({ clientId: 1, status: 1 });
SurveySchema.index({ createdBy: 1, createdAt: -1 });
SurveySchema.index({ surveyTypeId: 1, createdAt: -1 });
SurveySchema.index({ status: 1 });

const Survey: Model<ISurvey> =
  mongoose.models.Survey ?? mongoose.model<ISurvey>('Survey', SurveySchema);

export default Survey;
```

**If the model still has `'PENDING'|'ANSWERED'|'EXPIRED'` or `submittedAt` or `required: true` on `clientId`, replace the entire file.**

---

### A.2 — Ensure `models/SurveyResponse.ts` has the Prompt 08 fields

Add if missing:

```typescript
clientId:        { type: Schema.Types.ObjectId, ref: 'Client', default: null, index: true },
respondentPhone: { type: String, default: '' },
```

And in `ISurveyResponse`:

```typescript
clientId:        mongoose.Types.ObjectId | null;
respondentPhone: string;
```

**Remove** the `{ surveyId: 1 }` unique index if it still exists. Replace with:

```typescript
SurveyResponseSchema.index({ surveyId: 1, submittedAt: -1 });
SurveyResponseSchema.index({ respondentPhone: 1 });
```

---

### A.3 — Ensure `models/SurveyType.ts` includes `PHONE`

In the `QuestionSchema` type enum array:

```typescript
enum: [
  'SHORT_TEXT', 'LONG_TEXT', 'SINGLE_CHOICE',
  'MULTIPLE_CHOICE', 'RATING', 'BOOLEAN', 'DATE', 'NUMBER', 'PHONE',
],
```

And in `IQuestion.type` union:

```typescript
type: 'SHORT_TEXT' | 'LONG_TEXT' | 'SINGLE_CHOICE' | 'MULTIPLE_CHOICE' |
      'RATING' | 'BOOLEAN' | 'DATE' | 'NUMBER' | 'PHONE';
```

---

### A.4 — Ensure `types/index.ts` is correct

```typescript
export enum QuestionType {
  SHORT_TEXT      = 'SHORT_TEXT',
  LONG_TEXT       = 'LONG_TEXT',
  SINGLE_CHOICE   = 'SINGLE_CHOICE',
  MULTIPLE_CHOICE = 'MULTIPLE_CHOICE',
  RATING          = 'RATING',
  BOOLEAN         = 'BOOLEAN',
  DATE            = 'DATE',
  NUMBER          = 'NUMBER',
  PHONE           = 'PHONE',
}

export enum SurveyStatus {
  DRAFT     = 'DRAFT',
  PUBLISHED = 'PUBLISHED',
  CLOSED    = 'CLOSED',
  EXPIRED   = 'EXPIRED',
}
```

**Remove** the `export type SurveyStatus = ...` string union alias from `models/Survey.ts` if it still exists there.

---

### A.5 — Ensure `lib/validators/survey.ts` includes `PHONE`

In the Zod question type enum:

```typescript
type: z.enum([
  'SHORT_TEXT', 'LONG_TEXT', 'SINGLE_CHOICE', 'MULTIPLE_CHOICE',
  'RATING', 'BOOLEAN', 'DATE', 'NUMBER', 'PHONE',
]),
```

---

### A.6 — Run Phone Migration

```bash
npx tsx scripts/migrate-phone-to-array.ts
```

If the script does not exist, create it first:

```typescript
// scripts/migrate-phone-to-array.ts
import connectDB from '../lib/db';
import Client from '../models/Client';
import Business from '../models/Business';

async function migrate() {
  await connectDB();

  const clients = await Client.collection.find({ phoneNumber: { $exists: true } }).toArray();
  for (const c of clients) {
    await Client.collection.updateOne(
      { _id: c._id },
      { $set: { phoneNumbers: [c.phoneNumber] }, $unset: { phoneNumber: '' } }
    );
  }
  console.log(`Migrated ${clients.length} clients`);

  const businesses = await Business.collection.find({ phoneNumber: { $exists: true } }).toArray();
  for (const b of businesses) {
    await Business.collection.updateOne(
      { _id: b._id },
      { $set: { phoneNumbers: [b.phoneNumber] }, $unset: { phoneNumber: '' } }
    );
  }
  console.log(`Migrated ${businesses.length} businesses`);

  try { await Client.collection.dropIndex('phoneNumber_1'); } catch (_) {}
  try { await Business.collection.dropIndex('phoneNumber_1_wilayaCode_1'); } catch (_) {}

  console.log('Migration complete');
  process.exit(0);
}

migrate().catch(console.error);
```

---

### A.7 — Ensure `lib/utils/phone.ts` exists

```typescript
// lib/utils/phone.ts
export function normalizePhone(raw: string): string {
  let cleaned = raw.replace(/[\s\-\(\)\.]/g, '');
  if (cleaned.startsWith('+213') && cleaned.length > 4) {
    const afterCode = cleaned.slice(4);
    if (afterCode.startsWith('0')) {
      cleaned = '+213' + afterCode.slice(1);
    }
  }
  return cleaned;
}

export function phonesMatch(a: string, b: string): boolean {
  return normalizePhone(a) === normalizePhone(b);
}

export function findPhoneInArray(phone: string, phones: string[]): boolean {
  const normalized = normalizePhone(phone);
  return phones.some(p => normalizePhone(p) === normalized);
}

export function formatPhoneDisplay(phone: string): string {
  const norm = normalizePhone(phone);
  if (norm.startsWith('+213') && norm.length === 13) {
    return `+213 ${norm.slice(4, 7)} ${norm.slice(7, 9)} ${norm.slice(9, 11)} ${norm.slice(11)}`;
  }
  return phone;
}
```

---

**Verification after Prompt A:**

```bash
npx tsc --noEmit 2>&1 | grep -E "models/|types/|validators/|utils/phone"
# Expected: zero output (no errors in those files)
```

---

## PROMPT B — API Layer: Missing Routes + Ownership + Populate Fixes

**Read first:**
1. `app/api/survey-types/[id]/route.ts` — does it exist?
2. `app/api/surveys/route.ts` — lines around populate and $or filter
3. `app/api/surveys/[id]/publish/route.ts` — ownership check present?
4. `app/api/surveys/[id]/close/route.ts` — ownership check present?
5. `app/api/survey-results/route.ts` — populate select fields
6. `app/api/public/surveys/[slug]/route.ts` — status guard, POST logic
7. `app/api/survey-responses/[id]/assign-client/route.ts` — does it exist?
8. `lib/utils/roleGuard.ts` — `requireRole` signature

---

### B.1 — Create (or verify) `app/api/survey-types/[id]/route.ts`

**GET handler:**

```typescript
export async function GET(_req: NextRequest, { params }: { params: { id: string } }) {
  const { error } = await requireRole(Role.ADMIN);
  if (error) return error;
  await connectDB();

  const doc = await SurveyType.findOne({ surveyTypeId: params.id }).lean();
  if (!doc) return errorResponse('NOT_FOUND', 'Survey type not found', 404);
  return successResponse(doc);
}
```

**PATCH handler:**

```typescript
export async function PATCH(req: NextRequest, { params }: { params: { id: string } }) {
  const { error, user } = await requireRole(Role.ADMIN);
  if (error) return error;
  await connectDB();

  const body = await req.json();
  const parsed = surveyTypeSchema.safeParse(body);
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    parsed.error.errors.forEach(e => { fieldErrors[e.path.join('.')] = e.message; });
    return errorResponse('VALIDATION_ERROR', 'Invalid survey type data', 400, fieldErrors);
  }

  const { title, description, questions, steps } = parsed.data;

  // Auto-generate questionId/order for any question missing them
  const processedQuestions = questions.map((q, i) => ({
    ...q,
    questionId: q.questionId || genQuestionId(),
    order:      q.order ?? i,
  }));

  const updated = await SurveyType.findOneAndUpdate(
    { surveyTypeId: params.id },
    { $set: { title, description, questions: processedQuestions, steps: steps ?? [], updatedBy: user!.id } },
    { new: true }
  );
  if (!updated) return errorResponse('NOT_FOUND', 'Survey type not found', 404);

  await createAuditLog({
    actorId: user!.id, action: AuditAction.SURVEY_TYPE_UPDATE,
    targetType: TargetType.SURVEY_TYPE, targetId: params.id, payload: { title },
  });

  return successResponse(updated);
}
```

**DELETE handler (soft delete):**

```typescript
export async function DELETE(_req: NextRequest, { params }: { params: { id: string } }) {
  const { error, user } = await requireRole(Role.ADMIN);
  if (error) return error;
  await connectDB();

  const updated = await SurveyType.findOneAndUpdate(
    { surveyTypeId: params.id },
    { $set: { isActive: false, updatedBy: user!.id } },
    { new: true }
  );
  if (!updated) return errorResponse('NOT_FOUND', 'Survey type not found', 404);

  await createAuditLog({
    actorId: user!.id, action: AuditAction.SURVEY_TYPE_DELETE,
    targetType: TargetType.SURVEY_TYPE, targetId: params.id, payload: {},
  });

  return successResponse({ archived: true });
}
```

---

### B.2 — Fix `app/api/surveys/route.ts`

**Fix 1 — Populate uses `fullName` not `name`:**

```typescript
// Every .populate('clientId', ...) must use 'fullName' not 'name'
.populate('clientId', 'fullName email clientId')
.populate('surveyTypeId', 'title surveyTypeId')
.populate('createdBy', 'firstName lastName userId')
```

**Fix 2 — $or for global surveys when clientId filter passed:**

```typescript
// Before:
if (clientId) filter.clientId = clientId;

// After:
if (clientId) filter.$or = [{ clientId }, { clientId: null }];
```

**Fix 3 — Return `surveyclientUrl` in POST response:**

```typescript
const BASE_URL = process.env.NEXT_PUBLIC_APP_URL ?? 'http://localhost:3000';
const publicUrl       = `${BASE_URL}/surveys/${survey.publicSlug}`;
const surveyclientUrl = `${BASE_URL}/surveyclient/${survey._id}`;

return successResponse({ ...survey.toObject(), publicUrl, surveyclientUrl }, undefined, 201);
```

---

### B.3 — Fix `app/api/surveys/[id]/publish/route.ts` — Add Ownership Check

```typescript
export async function POST(_req: NextRequest, { params }: { params: { id: string } }) {
  const { error, user } = await requireAuth();
  if (error) return error;
  await connectDB();

  const survey = await Survey.findOne({ surveyId: params.id });
  if (!survey) return errorResponse('NOT_FOUND', 'Survey not found', 404);

  // Ownership check — added here
  if (user!.role !== Role.ADMIN && survey.createdBy.toString() !== user!.id) {
    return errorResponse('FORBIDDEN', 'Access denied', 403);
  }

  if (survey.status !== SurveyStatus.DRAFT) {
    return errorResponse('CONFLICT', 'Only DRAFT surveys can be published', 409);
  }

  survey.status = SurveyStatus.PUBLISHED;
  survey.publishedAt = new Date();
  await survey.save();

  return successResponse({ published: true });
}
```

Apply the same pattern to `app/api/surveys/[id]/close/route.ts` (guard: `status !== PUBLISHED`).

---

### B.4 — Fix `app/api/survey-results/route.ts` — Populate `fullName` + Response-level `clientId`

```typescript
SurveyResponse.find(responseFilter)
  .populate({
    path: 'surveyId',
    select: 'surveyId clientId createdBy surveyTypeId',
    populate: [
      { path: 'clientId',     select: 'fullName email clientId' },   // ← fullName not name
      { path: 'createdBy',    select: 'firstName lastName userId' },
      { path: 'surveyTypeId', select: 'title surveyTypeId' },
    ],
  })
  .populate({ path: 'clientId', select: 'fullName phoneNumbers clientId' })  // ← response-level
  .sort({ submittedAt: -1 })
  .skip((page - 1) * limit)
  .limit(limit)
  .lean()
```

---

### B.5 — Fix Public Route: Status Guard + Phone Matching

**In `app/api/public/surveys/[slug]/route.ts` GET handler:**

```typescript
// After if (!survey) check, add:
if (survey.status === SurveyStatus.DRAFT) {
  return errorResponse('NOT_FOUND', 'Survey not found.', 404);
}
if (survey.status === SurveyStatus.CLOSED) {
  return errorResponse('GONE', 'This survey is closed.', 410);
}
if (survey.status === SurveyStatus.EXPIRED ||
    (survey.expiresAt && new Date(survey.expiresAt) < new Date())) {
  return errorResponse('GONE', 'This survey has expired.', 410);
}
```

**In POST handler — add phone extraction + client matching** (after answer validation):

```typescript
import { normalizePhone } from '@/lib/utils/phone';
import Client from '@/models/Client';

// After required questions validation, before SurveyResponse.create():
let respondentPhone = '';
let matchedClientId: mongoose.Types.ObjectId | null = null;

const surveyTypeDoc = survey.surveyTypeId as { questions: Array<{ type: string; questionId: string }> };
const phoneQuestion = surveyTypeDoc.questions.find(q => q.type === 'PHONE');

if (phoneQuestion) {
  const phoneAnswer = answers.find(
    (a: { questionId: string; value: unknown }) => a.questionId === phoneQuestion.questionId
  );
  if (phoneAnswer?.value && typeof phoneAnswer.value === 'string') {
    respondentPhone = normalizePhone(phoneAnswer.value);
    if (respondentPhone) {
      const matched = await Client.findOne({
        phoneNumbers: respondentPhone,
        isActive: true,
      }).select('_id').lean();
      if (matched) matchedClientId = matched._id as mongoose.Types.ObjectId;
    }
  }
}

// Add to SurveyResponse.create():
const response = await SurveyResponse.create({
  responseId:      genResponseId(),
  surveyId:        survey._id,
  clientId:        matchedClientId,       // ← NEW
  respondentPhone: respondentPhone,       // ← NEW
  answers,
  submittedAt:     new Date(),
  ipAddress:       ip,
  userAgent:       req.headers.get('user-agent') ?? '',
});

await Survey.updateOne({ _id: survey._id }, { $inc: { responsesCount: 1 } });
```

---

### B.6 — Create `app/api/survey-responses/[id]/assign-client/route.ts`

```typescript
import { NextRequest } from 'next/server';
import connectDB from '@/lib/db';
import SurveyResponse from '@/models/SurveyResponse';
import Client from '@/models/Client';
import { requireRole } from '@/lib/utils/roleGuard';
import { successResponse, errorResponse } from '@/lib/utils/apiResponse';
import { Role } from '@/types';
import { normalizePhone } from '@/lib/utils/phone';

export async function POST(req: NextRequest, { params }: { params: { id: string } }) {
  const { error } = await requireRole(Role.ADMIN);
  if (error) return error;
  await connectDB();

  const { clientId } = await req.json();
  if (!clientId) return errorResponse('VALIDATION_ERROR', 'clientId is required', 400);

  const response = await SurveyResponse.findOne({ responseId: params.id });
  if (!response) return errorResponse('NOT_FOUND', 'Survey response not found', 404);

  const client = await Client.findById(clientId);
  if (!client) return errorResponse('NOT_FOUND', 'Client not found', 404);

  response.clientId = client._id;
  await response.save();

  if (response.respondentPhone) {
    const normalized = normalizePhone(response.respondentPhone);
    const alreadyHas = (client.phoneNumbers as string[]).some(
      p => normalizePhone(p) === normalized
    );
    if (!alreadyHas) {
      client.phoneNumbers.push(normalized);
      await client.save();
    }

    // Bulk-assign other unmatched responses with the same phone
    await SurveyResponse.updateMany(
      { respondentPhone: normalized, clientId: null, _id: { $ne: response._id } },
      { $set: { clientId: client._id } }
    );
  }

  return successResponse({ assigned: true, clientId: client._id });
}
```

---

### B.7 — Create (or complete) `app/api/public/surveyclient/[id]/route.ts`

```typescript
import { NextRequest } from 'next/server';
import connectDB from '@/lib/db';
import Survey from '@/models/Survey';
import SurveyResponse from '@/models/SurveyResponse';
import Client from '@/models/Client';
import { successResponse, errorResponse } from '@/lib/utils/apiResponse';
import { createAuditLog } from '@/lib/audit';
import { genResponseId } from '@/lib/utils/idGen';
import { AuditAction, TargetType, SurveyStatus } from '@/types';
import { rateLimit } from '@/lib/rateLimit';
import { normalizePhone } from '@/lib/utils/phone';
import mongoose from 'mongoose';

export async function GET(_req: NextRequest, { params }: { params: { id: string } }) {
  await connectDB();
  if (!mongoose.Types.ObjectId.isValid(params.id)) {
    return errorResponse('NOT_FOUND', 'Invalid survey ID.', 404);
  }

  const survey = await Survey.findById(params.id)
    .populate('surveyTypeId')
    .lean();

  if (!survey) return errorResponse('NOT_FOUND', 'Survey not found.', 404);
  if (survey.status === SurveyStatus.DRAFT) return errorResponse('NOT_FOUND', 'Survey not found.', 404);
  if (survey.status === SurveyStatus.CLOSED) return errorResponse('GONE', 'Survey is closed.', 410);
  if (survey.status === SurveyStatus.EXPIRED ||
      (survey.expiresAt && new Date(survey.expiresAt) < new Date())) {
    return errorResponse('GONE', 'Survey has expired.', 410);
  }

  const st = survey.surveyTypeId as { title: string; description: string; questions: unknown[]; steps: unknown[] };
  return successResponse({ surveyId: survey._id, title: st.title, description: st.description,
                           questions: st.questions, steps: st.steps, status: survey.status });
}

export async function POST(req: NextRequest, { params }: { params: { id: string } }) {
  const ip = req.headers.get('x-forwarded-for')?.split(',')[0] ?? '127.0.0.1';
  if (await rateLimit(ip, 10, 60)) {
    return errorResponse('RATE_LIMIT', 'Too many submissions. Please wait.', 429);
  }
  await connectDB();

  if (!mongoose.Types.ObjectId.isValid(params.id)) {
    return errorResponse('NOT_FOUND', 'Invalid survey ID.', 404);
  }

  const survey = await Survey.findById(params.id).populate('surveyTypeId');
  if (!survey || survey.status !== SurveyStatus.PUBLISHED) {
    return errorResponse('NOT_FOUND', 'Survey not available.', 404);
  }
  if (survey.expiresAt && new Date(survey.expiresAt) < new Date()) {
    await Survey.updateOne({ _id: survey._id }, { $set: { status: SurveyStatus.EXPIRED } });
    return errorResponse('GONE', 'Survey has expired.', 410);
  }

  const body = await req.json();
  const { answers } = body;
  if (!Array.isArray(answers) || answers.length === 0) {
    return errorResponse('VALIDATION_ERROR', 'Answers array is required.', 400);
  }

  const st = survey.surveyTypeId as { questions: Array<{ questionId: string; required: boolean; type: string }> };
  const answeredIds = new Set(answers.map((a: { questionId: string }) => a.questionId));
  for (const q of st.questions.filter(q => q.required)) {
    if (!answeredIds.has(q.questionId)) {
      return errorResponse('VALIDATION_ERROR', `Question "${q.questionId}" is required.`, 400);
    }
  }

  // Phone matching
  let respondentPhone = '';
  let matchedClientId: mongoose.Types.ObjectId | null = null;
  const phoneQ = st.questions.find(q => q.type === 'PHONE');
  if (phoneQ) {
    const phoneAns = answers.find((a: { questionId: string; value: unknown }) => a.questionId === phoneQ.questionId);
    if (phoneAns?.value && typeof phoneAns.value === 'string') {
      respondentPhone = normalizePhone(phoneAns.value);
      if (respondentPhone) {
        const matched = await Client.findOne({ phoneNumbers: respondentPhone, isActive: true })
          .select('_id').lean();
        if (matched) matchedClientId = matched._id as mongoose.Types.ObjectId;
      }
    }
  }

  const response = await SurveyResponse.create({
    responseId: genResponseId(),
    surveyId: survey._id,
    clientId: matchedClientId,
    respondentPhone,
    answers,
    submittedAt: new Date(),
    ipAddress: ip,
    userAgent: req.headers.get('user-agent') ?? '',
  });

  await Survey.updateOne({ _id: survey._id }, { $inc: { responsesCount: 1 } });

  await createAuditLog({
    actorId: null as unknown as string,
    action: AuditAction.SURVEY_RESPONSE_SUBMIT,
    targetType: TargetType.SURVEY,
    targetId: survey.surveyId as string,
    payload: { responseId: response.responseId, ip },
  });

  return successResponse({ submitted: true }, undefined, 201);
}
```

---

### B.8 — Fix `app/api/survey-types/route.ts` — Use Zod

In the POST handler, replace manual validation with:

```typescript
import { surveyTypeSchema } from '@/lib/validators/survey';

const parsed = surveyTypeSchema.safeParse(body);
if (!parsed.success) {
  const fieldErrors: Record<string, string> = {};
  parsed.error.errors.forEach(e => { fieldErrors[e.path.join('.')] = e.message; });
  return errorResponse('VALIDATION_ERROR', 'Invalid survey type data', 400, fieldErrors);
}
const { title, description, questions, steps } = parsed.data;
```

---

**Verification after Prompt B:**

```bash
npx tsc --noEmit 2>&1 | grep -E "app/api/"
# Expected: zero errors

# Test the archive flow manually:
# 1. Go to /survey-types, click Archive — should work (200, not 404)
# 2. POST /api/public/surveys/{slug} with DRAFT survey → should 404
# 3. POST /api/public/surveys/{slug} with PUBLISHED survey → should 201
```

---

## PROMPT C — Middleware + Public Routes + Frontend Pages

**Read first:**
1. `middleware.ts` — public allowlist
2. `app/surveyclient/[id]/page.tsx` — does it exist? Is it complete?
3. `app/surveyclient/[id]/layout.tsx` — does it exist?
4. `app/(dashboard)/surveys/page.tsx` — statusColors, clientId accessor, public link column
5. `app/(dashboard)/surveys/results/page.tsx` — row click, phone column
6. `app/(dashboard)/surveys/new/page.tsx` — client optional
7. `app/(dashboard)/survey-types/page.tsx` — archive passes surveyTypeId not _id
8. `app/(dashboard)/clients/[id]/page.tsx` — statusColors

---

### C.1 — Fix `middleware.ts` — Add `/surveyclient/` to Public Allowlist

Find the block that skips auth for `/surveys/`:

```typescript
// Add /surveyclient/ to the same block
if (
  (pathname.startsWith('/surveys/') &&
    !pathname.startsWith('/surveys/results') &&
    !pathname.startsWith('/surveys/analytics')) ||
  pathname.startsWith('/surveyclient/')             // ← ADD THIS
) {
  return NextResponse.next();
}
```

Also verify `/api/public/` is already allowed (it should be):

```typescript
if (pathname.startsWith('/api/public/')) {
  return NextResponse.next();
}
```

---

### C.2 — Create `app/surveyclient/[id]/layout.tsx`

Copy from `app/surveys/[slug]/layout.tsx` exactly. Same MM Pharma branded header + footer. No changes needed — the layout is identical.

---

### C.3 — Create `app/surveyclient/[id]/page.tsx`

Copy from `app/surveys/[slug]/page.tsx` and make two changes:

1. The API endpoint: `/api/public/surveys/${slug}` → `/api/public/surveyclient/${id}`
2. The param: `params.slug` → `params.id`

Everything else — question rendering, answer state, submission state machine — is identical.

---

### C.4 — Fix `app/(dashboard)/surveys/page.tsx`

**Fix statusColors:**

```typescript
const statusColors: Record<string, 'warning' | 'success' | 'error' | 'default'> = {
  DRAFT:     'warning',
  PUBLISHED: 'success',
  CLOSED:    'error',
  EXPIRED:   'default',
};
```

**Fix clientId accessor (line 47):**

```typescript
valueGetter: (_value, row) =>
  (row.clientId as Record<string, unknown>)?.fullName ?? '-',
```

**Add Public Link copy columns:**

```typescript
{
  field: 'publicSlug',
  headerName: 'Slug Link',
  width: 130,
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
          navigator.clipboard.writeText(`${window.location.origin}/surveys/${slug}`);
        }}
      />
    );
  },
},
{
  field: '_id',
  headerName: 'ID Link',
  width: 120,
  renderCell: (params) => (
    <Chip
      label="Copy ID"
      size="small"
      variant="outlined"
      color="secondary"
      clickable
      onClick={(e) => {
        e.stopPropagation();
        navigator.clipboard.writeText(`${window.location.origin}/surveyclient/${params.value}`);
      }}
    />
  ),
},
```

**Add a "Public Link" text input in the survey detail dialog** (if there is a detail drawer/dialog):

```tsx
{/* In survey detail panel/dialog — show both public URLs */}
<TextField
  label="Slug Link (public)"
  value={`${process.env.NEXT_PUBLIC_APP_URL}/surveys/${survey?.publicSlug ?? ''}`}
  fullWidth
  size="small"
  InputProps={{
    readOnly: true,
    endAdornment: (
      <IconButton
        size="small"
        onClick={() => navigator.clipboard.writeText(`${process.env.NEXT_PUBLIC_APP_URL}/surveys/${survey?.publicSlug}`)}
      >
        <ContentCopy fontSize="small" />
      </IconButton>
    ),
  }}
  sx={{ mb: 1 }}
/>
<TextField
  label="ID Link (branded)"
  value={`${process.env.NEXT_PUBLIC_APP_URL}/surveyclient/${survey?._id ?? ''}`}
  fullWidth
  size="small"
  InputProps={{
    readOnly: true,
    endAdornment: (
      <IconButton
        size="small"
        onClick={() => navigator.clipboard.writeText(`${process.env.NEXT_PUBLIC_APP_URL}/surveyclient/${survey?._id}`)}
      >
        <ContentCopy fontSize="small" />
      </IconButton>
    ),
  }}
/>
```

---

### C.5 — Fix `app/(dashboard)/surveys/results/page.tsx`

**Fix row click (navigates to `[object Object]` currently):**

```typescript
onRowClick={(params) => {
  const raw = params.row.surveyId as Record<string, unknown> | string | undefined;
  // surveyId is populated object — extract surveyId string from it
  const id = typeof raw === 'object' && raw !== null
    ? (raw.surveyId as string)
    : (raw as string);
  router.push(`/surveys/results/${id}`);
}}
```

**Fix clientName accessor:**

```typescript
valueGetter: (_value, row) => {
  const directClient = row.clientId as Record<string, unknown> | undefined;
  if (directClient?.fullName) return directClient.fullName as string;
  const survey = row.surveyId as Record<string, unknown> | undefined;
  const client = survey?.clientId as Record<string, unknown> | undefined;
  if (client?.fullName) return client.fullName as string;
  return 'No Client';
},
```

**Add respondentPhone column:**

```typescript
{
  field: 'respondentPhone',
  headerName: 'Phone',
  width: 160,
  valueGetter: (_value, row) => row.respondentPhone || '-',
},
```

---

### C.6 — Fix `app/(dashboard)/surveys/new/page.tsx` — Optional Client

```typescript
// Remove client from required validation (keep only surveyTypeId check)
if (!surveyTypeId) {
  setError('Survey type is required');
  return;
}

// In payload:
await createSurvey.mutateAsync({
  surveyTypeId,
  clientId: selectedClient?._id ?? null,
  ...(expiresAt ? { expiresAt } : {}),
});

// In Autocomplete: remove `required` prop, add helper text
<Autocomplete
  // ...existing props, NO required
  renderInput={(params) => (
    <TextField
      {...params}
      label="Client (optional)"
      helperText="Leave empty to create a survey for all clients"
    />
  )}
/>
```

---

### C.7 — Fix `app/(dashboard)/survey-types/page.tsx` — Archive + Preview

**Fix archive target (passes `_id` instead of `surveyTypeId`):**

```typescript
// In GridActionsCellItem onClick for Archive:
onClick={() => setArchiveTarget(params.row.surveyTypeId)   // ← NOT params.id
```

**Add preview dialog:**

```typescript
const [previewQuestions, setPreviewQuestions] = useState<unknown[] | null>(null);

// In actions column, add Preview button:
<GridActionsCellItem
  key="preview"
  icon={<Visibility />}
  label="Preview"
  onClick={() => setPreviewQuestions(params.row.questions)}
/>

// Dialog:
<Dialog open={!!previewQuestions} onClose={() => setPreviewQuestions(null)} maxWidth="sm" fullWidth>
  <DialogTitle>Question Preview</DialogTitle>
  <DialogContent>
    {previewQuestions && (
      <SurveyTypePreview questions={previewQuestions as Question[]} />
    )}
  </DialogContent>
  <DialogActions>
    <Button onClick={() => setPreviewQuestions(null)}>Close</Button>
  </DialogActions>
</Dialog>
```

---

### C.8 — Fix `app/(dashboard)/clients/[id]/page.tsx` — Status Colors

```typescript
const statusColors: Record<string, 'warning' | 'success' | 'error' | 'default'> = {
  DRAFT:     'warning',
  PUBLISHED: 'success',
  CLOSED:    'error',
  EXPIRED:   'default',
};
```

---

**Verification after Prompt C:**

```bash
# 1. Visit /surveyclient/{mongodb_id} in incognito — should load without auth
# 2. Visit /survey-types — Archive button should work
# 3. Visit /survey-types — Preview eye should show questions dialog
# 4. Visit /surveys — client column shows name, not blank
# 5. Visit /surveys/results — click row — detail page loads
# 6. Visit /surveys/new — create WITHOUT selecting client — should succeed
```

---

## PROMPT D — Store Hydration + Builder UX + Preview Component

**Read first:**
1. `store/useSurveyBuilderStore.ts` — check for `loadQuestions`/`loadSteps`
2. `app/(dashboard)/survey-types/[id]/edit/page.tsx` — useEffect hydration
3. `components/organisms/survey/SurveyTypeBuilder.tsx` — quick-add chips, dead code
4. `components/organisms/survey/SurveyTypePreview.tsx` — prop vs store
5. `components/molecules/QuestionCard.tsx` — PHONE type option

---

### D.1 — Add `loadQuestions`/`loadSteps` to `store/useSurveyBuilderStore.ts`

```typescript
// In the interface:
loadQuestions: (questions: Question[]) => void;
loadSteps:     (steps: QuestionStep[]) => void;

// In the implementation:
loadQuestions: (questions) => set({ questions }),
loadSteps:     (steps) => set({ steps }),
```

---

### D.2 — Fix `app/(dashboard)/survey-types/[id]/edit/page.tsx` Hydration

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

### D.3 — Fix `SurveyTypePreview.tsx` to Accept Optional `questions` Prop

```typescript
interface SurveyTypePreviewProps {
  questions?: Question[];
}

export function SurveyTypePreview({ questions: propQuestions }: SurveyTypePreviewProps = {}) {
  const store = useSurveyBuilderStore();
  const questions = propQuestions ?? store.questions;
  const title       = propQuestions ? '' : store.title;
  const description = propQuestions ? '' : store.description;

  if (questions.length === 0) {
    return (
      <Typography variant="body2" color="text.disabled" textAlign="center" py={4}>
        Add questions to see a live preview
      </Typography>
    );
  }

  // ... rest of render using local `questions`, `title`, `description`
  // Add PHONE case:
  // {q.type === 'PHONE' && (
  //   <TextField size="small" type="tel" fullWidth placeholder="+213 XXX XX XX XX" disabled />
  // )}
}
```

---

### D.4 — Fix `SurveyTypeBuilder.tsx` — Quick-Add + Dead Code

**Replace quickAddTypes:**

```typescript
const quickAddTypes = [
  { type: QuestionType.SHORT_TEXT,      label: 'Short Text' },
  { type: QuestionType.LONG_TEXT,       label: 'Long Text' },
  { type: QuestionType.SINGLE_CHOICE,   label: 'Single Choice' },
  { type: QuestionType.MULTIPLE_CHOICE, label: 'Multiple Choice' },
  { type: QuestionType.RATING,          label: 'Rating' },
  { type: QuestionType.BOOLEAN,         label: 'Yes/No' },
  { type: QuestionType.NUMBER,          label: 'Number' },
  { type: QuestionType.DATE,            label: 'Date' },
  { type: QuestionType.PHONE,           label: 'Phone' },
];
```

**Remove the "+ More..." chip.**

**Remove the dead `mutation` variable:**

```typescript
// Remove this line:
// const mutation = isEditing ? updateSurveyType : createSurveyType;

// Replace isPending references:
const isPending = isEditing ? updateSurveyType.isPending : createSurveyType.isPending;
```

---

### D.5 — Add `PHONE` to `components/molecules/QuestionCard.tsx`

In whichever select/menu lists available question types, add:

```typescript
{ value: QuestionType.PHONE, label: 'Phone' }
```

---

### D.6 — Fix Public Survey Page — PHONE Question Rendering

**In `app/surveys/[slug]/page.tsx`** (and `app/surveyclient/[id]/page.tsx`):

Install `mui-tel-input`:

```bash
npm install mui-tel-input
```

Add import:

```typescript
import { MuiTelInput } from 'mui-tel-input';
```

Add rendering case:

```typescript
{question.type === 'PHONE' && (
  <MuiTelInput
    defaultCountry="DZ"
    preferredCountries={['DZ', 'FR', 'TN', 'MA']}
    value={(answers[question.questionId] as string) ?? ''}
    onChange={(newValue: string) => handleAnswer(question.questionId, newValue)}
    fullWidth
    label={question.label}
    forceCallingCode
    focusOnSelectCountry
  />
)}
```

---

**Verification after Prompt D:**

```bash
npx tsc --noEmit 2>&1 | grep -E "store/|components/"
# Expected: zero errors

# Manual checks:
# 1. /survey-types/{id}/edit — all questions appear in builder (not blank)
# 2. /survey-types/new — all 9 quick-add chips visible
# 3. SurveyTypePreview component on list page shows questions in dialog
# 4. Public survey with PHONE question renders phone input with country selector
```

---

## PROMPT E — Analytics: Dead Pipeline, $sort Types, Dark Mode

**Read first:**
1. `lib/services/surveyAnalytics.ts` — lines 185–200 (dead $match), all $sort stages
2. `app/(dashboard)/surveys/analytics/page.tsx` — hardcoded CSS colors

---

### E.1 — Fix `lib/services/surveyAnalytics.ts`

**Remove dead ratings facet** (~line 185–200):

In `getResponseStats()`, remove the `ratings` facet branch (the `$match: { $in: [] }` one). Keep only `total`.

**Fix `$sort` type errors** — add `as const` to all sort stages:

```typescript
// Every $sort in the file:
{ $sort: { _id: 1 as const } }
{ $sort: { totalAnswers: -1 as const } }
```

**Fix spread type error** (~line 507):

```typescript
// Before:
if (filter.dateFrom) match.submittedAt = { $gte: new Date(filter.dateFrom) };
if (filter.dateTo)   match.submittedAt = { ...(match.submittedAt as object ?? {}), $lte: ... };

// After:
const dateFilter: Record<string, Date> = {};
if (filter.dateFrom) dateFilter.$gte = new Date(filter.dateFrom);
if (filter.dateTo)   dateFilter.$lte = new Date(filter.dateTo);
if (Object.keys(dateFilter).length > 0) match.submittedAt = dateFilter;
```

**Annotate all pipeline arrays:**

```typescript
const pipeline: mongoose.PipelineStage[] = [
```

---

### E.2 — Fix Analytics Page Dark Mode

In `app/(dashboard)/surveys/analytics/page.tsx`, apply dark mode variants to every hardcoded color class:

| Replace | With |
|---------|------|
| `text-[#1E293B]` | `text-[#1E293B] dark:text-[#e8ecf4]` |
| `text-[#64748B]` | `text-[#64748B] dark:text-[#8b95a8]` |
| `text-[#475569]` | `text-[#475569] dark:text-[#8b95a8]` |
| `text-[#94A3B8]` | `text-[#94A3B8] dark:text-[#8b95a8]` |
| `bg-white` | `bg-white dark:bg-[#111520]` |
| `bg-[#F8FAFC]` | `bg-[#F8FAFC] dark:bg-[#0b0e14]` |
| `bg-[#F1F5F9]` | `bg-[#F1F5F9] dark:bg-[#1e2433]` |
| `border-[#E2E8F0]` | `border-[#E2E8F0] dark:border-[#1e2433]` |
| `border-[#CBD5E1]` | `border-[#CBD5E1] dark:border-[#1e2433]` |

**Fix Recharts Tooltip for dark mode** — use `useColorMode` hook or a `theme.palette.mode` check:

```typescript
const isDark = /* useColorMode().mode === 'dark' or similar */;

contentStyle={{
  borderRadius: 12,
  border: `1px solid ${isDark ? '#1e2433' : '#E2E8F0'}`,
  boxShadow: `0 4px 12px rgba(0,0,0,${isDark ? 0.3 : 0.08})`,
  fontSize: 13,
  backgroundColor: isDark ? '#111520' : '#ffffff',
  color: isDark ? '#e8ecf4' : '#1E293B',
}}
```

---

### E.3 — Fix `app/(dashboard)/surveys/results/[id]/page.tsx` — Client Assignment UI

Add client assignment section for responses with no `clientId`:

```tsx
// Add import for useClients or similar hook

{!response?.clientId && (
  <>
    <Alert severity="warning" sx={{ mb: 2 }}>
      This response has no assigned client.
      {response?.respondentPhone && (
        <Typography variant="caption" display="block">
          Respondent phone: {response.respondentPhone}
        </Typography>
      )}
    </Alert>
    <Box sx={{ mb: 3, p: 2, border: '1px solid', borderColor: 'divider', borderRadius: 2 }}>
      <Typography variant="subtitle2" mb={1}>Assign to Client</Typography>
      <Stack direction="row" spacing={1}>
        <Autocomplete
          options={clients ?? []}
          getOptionLabel={(opt) => `${opt.fullName} — ${opt.phoneNumbers?.[0] ?? ''}`}
          value={assignClient}
          onChange={(_, v) => setAssignClient(v)}
          sx={{ flex: 1 }}
          renderInput={(params) => <TextField {...params} size="small" placeholder="Search client..." />}
        />
        <Button
          variant="contained"
          size="small"
          disabled={!assignClient || assigning}
          onClick={async () => {
            setAssigning(true);
            await fetch(`/api/survey-responses/${response.responseId}/assign-client`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              credentials: 'include',
              body: JSON.stringify({ clientId: assignClient?._id }),
            });
            setAssigning(false);
            // refetch response
          }}
        >
          {assigning ? 'Assigning...' : 'Assign'}
        </Button>
      </Stack>
      <Typography variant="caption" color="text.secondary" mt={0.5}>
        Phone will be added to client's phone list automatically.
      </Typography>
    </Box>
  </>
)}
```

---

**Verification after Prompt E:**

```bash
npx tsc --noEmit 2>&1 | grep -E "surveyAnalytics|analytics"
# Expected: zero errors

next build 2>&1 | tail -20
# Expected: exit 0
```

---

## PROMPT F — Final End-to-End Verification

**No code changes in this prompt.** Run all checks and fix any survivors.

### F.1 — TypeScript Clean Build

```bash
npx tsc --noEmit 2>&1 | head -80
npx next build 2>&1 | tail -40
```

**Expected output for build:**
```
Route (app)
├ ƒ /api/public/surveyclient/[id]     ← must appear
├ ƒ /api/survey-responses/[id]/assign-client   ← must appear
├ ƒ /api/survey-types/[id]           ← must appear
├ ○ /surveyclient/[id]               ← must appear
```

---

### F.2 — Full Flow Trace

Trace each flow in the code (verify no gaps):

**Flow 1: Admin creates survey type**
```
POST /api/survey-types
  → requireRole(ADMIN)
  → surveyTypeSchema.safeParse()
  → genSurveyTypeId() + genQuestionId() per question
  → SurveyType.create()
  → createAuditLog(SURVEY_TYPE_CREATE)
  → successResponse(doc, 201)
```

**Flow 2: Admin edits survey type**
```
PATCH /api/survey-types/{surveyTypeId}
  → requireRole(ADMIN)
  → surveyTypeSchema.safeParse()
  → SurveyType.findOneAndUpdate({ surveyTypeId })
  → createAuditLog(SURVEY_TYPE_UPDATE)
```

**Flow 3: Archive survey type**
```
DELETE /api/survey-types/{surveyTypeId}
  → requireRole(ADMIN)
  → SurveyType.findOneAndUpdate({ surveyTypeId }, { isActive: false })
  → createAuditLog(SURVEY_TYPE_DELETE)
```

**Flow 4: Create survey without client**
```
POST /api/surveys { surveyTypeId, clientId: null }
  → requireAuth()
  → SurveyType.findOne({ _id: surveyTypeId, isActive: true })
  → Survey.create({ status: DRAFT, clientId: null })
  → returns { publicUrl, surveyclientUrl }
```

**Flow 5: Publish survey (with ownership guard)**
```
POST /api/surveys/{surveyId}/publish
  → requireAuth() → user
  → Survey.findOne({ surveyId })
  → if (user.role !== ADMIN && createdBy !== user.id) → 403
  → if (status !== DRAFT) → 409
  → status = PUBLISHED, publishedAt = now
```

**Flow 6: Public survey submission with phone matching**
```
GET /api/public/surveys/{slug} or /api/public/surveyclient/{id}
  → no auth required
  → rejects DRAFT with 404
  → returns questions

POST same URL { answers: [...] }
  → rateLimit(10/min/IP)
  → Extract PHONE answer → normalizePhone()
  → Client.findOne({ phoneNumbers: normalizedPhone })
  → SurveyResponse.create({ clientId, respondentPhone, answers })
  → Survey.$inc({ responsesCount: 1 })
```

**Flow 7: Admin assigns client to unmatched response**
```
POST /api/survey-responses/{responseId}/assign-client { clientId }
  → requireRole(ADMIN)
  → SurveyResponse.findOne({ responseId })
  → response.clientId = client._id
  → client.phoneNumbers.push(normalizedPhone) if not present
  → SurveyResponse.updateMany({ respondentPhone, clientId: null }) → bulk assign
```

**Flow 8: Global survey appears in all client tabs**
```
GET /api/surveys?clientId={id}
  → filter.$or = [{ clientId: id }, { clientId: null }]
  → returns client-specific AND global surveys
```

---

### F.3 — Hook → Route Verification Table

| Hook | Route | Method | Route File Exists |
|------|-------|--------|-------------------|
| `useSurveyTypes()` | `/api/survey-types` | GET | ✓ |
| `useSurveyTypeDetail(id)` | `/api/survey-types/${id}` | GET | verify |
| `useCreateSurveyType()` | `/api/survey-types` | POST | ✓ |
| `useUpdateSurveyType()` | `/api/survey-types/${id}` | PATCH | verify |
| `useArchiveSurveyType()` | `/api/survey-types/${id}` | DELETE | verify |
| `useSurveys()` | `/api/surveys` | GET | ✓ |
| `useSurveyDetail(id)` | `/api/surveys/${id}` | GET | ✓ |
| `useCreateSurvey()` | `/api/surveys` | POST | ✓ |
| `useSurveyResults()` | `/api/survey-results` | GET | ✓ |
| `useSurveyAnalytics()` | `/api/survey-analytics` | GET | ✓ |
| `useSurveyCsvExport()` | `/api/survey-responses/export` | GET (blob) | ✓ |
| `useSurveyExcelExport()` | `/api/survey-responses/export/excel` | GET (blob) | ✓ |

---

### F.4 — Smoke Test Checklist (Manual)

```
□ /clients — page loads (no crash — migration ran)
□ /clients/{id} → Surveys tab — shows BOTH assigned AND global surveys
□ /survey-types — list loads, Archive button works, Preview eye shows questions
□ /survey-types/new — all 9 quick-add chips visible (including PHONE)
□ /survey-types/{id}/edit — builder pre-filled with existing questions
□ /surveys — client column shows fullName, status chips colored, both copy-link buttons work
□ /surveys/new — can create survey WITHOUT selecting client
□ /surveys/new → publish → copy slug link → open in incognito → form loads
□ /surveys/new → publish → copy ID link → open in incognito → branded form loads
□ Public form: fill all questions including PHONE → submit → 201
□ Public form: same PHONE that belongs to a client → response auto-assigned to that client
□ /surveys/results — client column shows name or "No Client", phone column shows number
□ /surveys/results — click row → detail page loads (not [object Object])
□ /surveys/results/{id} — if no client, shows assignment UI
□ /surveys/analytics — KPI cards show, charts render, dark mode readable
□ /surveys/analytics → export CSV and Excel → files download correctly
□ DRAFT survey public link → 404 in incognito
□ CLOSED survey public link → 410 in incognito
```

---

### F.5 — Console Cleanup

```bash
grep -rn "console.log" app/api/survey*.ts app/api/public/ lib/services/surveyAnalytics.ts \
  lib/utils/phone.ts scripts/ 2>/dev/null
```

Remove any `console.log` from API/service files (keep `console.error` for actual errors).

---

### F.6 — Final Deploy

```bash
git add -A
git commit -m "feat(surveys): complete survey system — phone matching, public routes, archive fix, dark mode, public link UI"
git push
```

Verify Vercel deploy succeeds and all 4+ new routes appear in the build manifest.

---

## APPENDIX: Common TypeScript Errors & Their Fixes

| Error | Fix |
|-------|-----|
| `Type '{ _id: 1; }' is not assignable to type 'SortOrder'` | Add `as const`: `{ _id: 1 as const }` |
| `Spread types may only be created from object types` | Use explicit typed variable: `const d: Record<string, Date> = {}` |
| `Object is of type 'unknown'` in populate | Cast: `const x = row.surveyId as Record<string, unknown>` |
| `Property 'fullName' does not exist on type '{}'` | Update populate select string to include `'fullName'` |
| `Argument of type 'null' is not assignable to parameter of type 'string'` | In `createAuditLog` actorId: `null as unknown as string` or update signature |
| `Property 'loadQuestions' does not exist on type` | Add method to Zustand store interface + implementation |
| `Module '"mui-tel-input"' has no exported member` | `npm install mui-tel-input` then restart TS server |
| `Type 'string' is not assignable to type 'SurveyStatus'` | Import `SurveyStatus` enum and use `SurveyStatus.DRAFT` etc. |

---

## APPENDIX: File Creation/Modification Checklist

| File | Action | Prompt |
|------|--------|--------|
| `models/Survey.ts` | Verify/rewrite | A.1 |
| `models/SurveyResponse.ts` | Add clientId+respondentPhone, fix indexes | A.2 |
| `models/SurveyType.ts` | Add PHONE to enum | A.3 |
| `types/index.ts` | Add PHONE, verify SurveyStatus enum | A.4 |
| `lib/validators/survey.ts` | Add PHONE to Zod enum | A.5 |
| `scripts/migrate-phone-to-array.ts` | Create if missing, then run | A.6 |
| `lib/utils/phone.ts` | Create if missing | A.7 |
| `app/api/survey-types/[id]/route.ts` | Create (GET, PATCH, DELETE) | B.1 |
| `app/api/surveys/route.ts` | Fix populate, $or filter, surveyclientUrl | B.2 |
| `app/api/surveys/[id]/publish/route.ts` | Add ownership check | B.3 |
| `app/api/surveys/[id]/close/route.ts` | Add ownership check | B.3 |
| `app/api/survey-results/route.ts` | Fix populate select fields | B.4 |
| `app/api/public/surveys/[slug]/route.ts` | Add DRAFT guard + phone matching | B.5 |
| `app/api/survey-responses/[id]/assign-client/route.ts` | Create | B.6 |
| `app/api/public/surveyclient/[id]/route.ts` | Create (or complete POST) | B.7 |
| `app/api/survey-types/route.ts` | Use Zod in POST | B.8 |
| `middleware.ts` | Add /surveyclient/ to allowlist | C.1 |
| `app/surveyclient/[id]/layout.tsx` | Create | C.2 |
| `app/surveyclient/[id]/page.tsx` | Create | C.3 |
| `app/(dashboard)/surveys/page.tsx` | statusColors, fullName, copy-link chips | C.4 |
| `app/(dashboard)/surveys/results/page.tsx` | Fix row click, fullName, phone column | C.5 |
| `app/(dashboard)/surveys/new/page.tsx` | Optional client | C.6 |
| `app/(dashboard)/survey-types/page.tsx` | Archive ID fix, preview dialog | C.7 |
| `app/(dashboard)/clients/[id]/page.tsx` | Fix statusColors | C.8 |
| `store/useSurveyBuilderStore.ts` | Add loadQuestions/loadSteps | D.1 |
| `app/(dashboard)/survey-types/[id]/edit/page.tsx` | Full hydration useEffect | D.2 |
| `components/organisms/survey/SurveyTypePreview.tsx` | Accept props, PHONE render | D.3 |
| `components/organisms/survey/SurveyTypeBuilder.tsx` | Quick-add PHONE + all 9 types | D.4 |
| `components/molecules/QuestionCard.tsx` | Add PHONE option | D.5 |
| `app/surveys/[slug]/page.tsx` | PHONE MuiTelInput rendering | D.6 |
| `app/surveyclient/[id]/page.tsx` | PHONE MuiTelInput rendering | D.6 |
| `lib/services/surveyAnalytics.ts` | Dead facet, $sort as const, spread fix | E.1 |
| `app/(dashboard)/surveys/analytics/page.tsx` | Dark mode CSS variants | E.2 |
| `app/(dashboard)/surveys/results/[id]/page.tsx` | Client assignment UI | E.3 |

**Total: 38 files touched across 5 fix prompts + 1 verification prompt.**

---

*End of Pipeline — Apply prompts A through F sequentially. Each prompt is designed to be fully self-contained: read the listed files, apply every stated change, run the verification command, and only then proceed to the next prompt.