# Prompt 01 — Fix Survey MongoDB Persistence: Models, Schemas & Data Integrity

## Problem Statement

Survey questions are **not being saved to MongoDB**. This prompt fixes all root causes:
sub-document schema registration issues, missing `strict` mode configuration, broken
`questions` array serialization, and absent indexes. After this prompt, every survey type,
survey instance, and survey response will persist correctly and be queryable.

---

## Root Cause Analysis

The most common reasons survey questions silently fail to save in Mongoose:

1. **Sub-document schemas not registered before parent schema** — Mongoose discards
   unknown embedded schemas if the sub-schema object is passed inline without being
   declared as a `Schema` instance first.
2. **`questions` field uses a raw object literal instead of `Schema` instance** — causes
   Mongoose to treat it as `Mixed`, so validation is skipped and partial data is stored.
3. **`nanoid` ESM import incompatibility** with CommonJS Next.js API routes — causes
   silent ID generation failures, making `required: true` fields fail validation.
4. **Missing `await` on `dbConnect()`** in API routes — model methods called before the
   connection is ready return empty without throwing.
5. **`Survey.status` not updated after response insertion** — response saves but survey
   stays `PENDING`.

---

## Task 1 — Fix `models/SurveyType.ts`

Replace the entire file with the corrected version below. Key fixes:
- Declare `QuestionSchema` and `StepSchema` as explicit `new Schema(...)` instances
- Add `{ _id: false }` to sub-document schemas to prevent Mongoose from adding unwanted
  `_id` fields that bloat the document and break equality checks
- Set `strict: true` at the top level to catch misspelled field names during development

```typescript
// models/SurveyType.ts
import mongoose, { Schema, Document, Model } from 'mongoose';

// ─── Sub-schemas (must be declared BEFORE parent schema) ───────────────────

const StepSchema = new Schema(
  {
    stepNumber: { type: Number, required: true },
    stepTitle:  { type: String, required: true, maxlength: 100 },
  },
  { _id: false }
);

const QuestionSchema = new Schema(
  {
    questionId:  { type: String, required: true },
    label:       { type: String, required: true, maxlength: 500 },
    type: {
      type: String,
      required: true,
      enum: [
        'SHORT_TEXT', 'LONG_TEXT', 'SINGLE_CHOICE',
        'MULTIPLE_CHOICE', 'RATING', 'BOOLEAN', 'DATE', 'NUMBER',
      ],
    },
    required:    { type: Boolean, default: false },
    order:       { type: Number, required: true },
    options:     { type: [String], default: undefined },   // only for choice types
    placeholder: { type: String, default: '' },
    minValue:    { type: Number, default: undefined },
    maxValue:    { type: Number, default: undefined },
    step: {
      type: StepSchema,
      default: undefined,   // undefined = not assigned to any step
    },
  },
  { _id: false }   // ← CRITICAL: prevents phantom _id on each question
);

// ─── Parent schema ──────────────────────────────────────────────────────────

export interface ISurveyType extends Document {
  surveyTypeId: string;
  title:        string;
  description:  string;
  questions:    typeof QuestionSchema[];
  steps:        typeof StepSchema[];
  isActive:     boolean;
  createdBy:    mongoose.Types.ObjectId;
  updatedBy?:   mongoose.Types.ObjectId;
  createdAt:    Date;
  updatedAt:    Date;
}

const SurveyTypeSchema = new Schema<ISurveyType>(
  {
    surveyTypeId: { type: String, required: true, unique: true },
    title:        { type: String, required: true, maxlength: 200, trim: true },
    description:  { type: String, maxlength: 1000, default: '', trim: true },
    questions:    {
      type:     [QuestionSchema],
      required: true,
      validate: {
        validator: (arr: unknown[]) => arr.length >= 1 && arr.length <= 20,
        message:  'A survey type must have between 1 and 20 questions.',
      },
    },
    steps:        { type: [StepSchema], default: [] },
    isActive:     { type: Boolean, default: true, index: true },
    createdBy:    { type: Schema.Types.ObjectId, ref: 'User', required: true },
    updatedBy:    { type: Schema.Types.ObjectId, ref: 'User', default: undefined },
  },
  {
    timestamps: true,
    strict: true,        // reject unknown fields
    versionKey: false,   // remove __v from documents
  }
);

// ─── Indexes ────────────────────────────────────────────────────────────────

SurveyTypeSchema.index({ isActive: 1, createdAt: -1 });
SurveyTypeSchema.index({ surveyTypeId: 1 }, { unique: true });

// ─── Model (prevent re-compilation in Next.js hot-reload) ──────────────────

const SurveyType: Model<ISurveyType> =
  mongoose.models.SurveyType ??
  mongoose.model<ISurveyType>('SurveyType', SurveyTypeSchema);

export default SurveyType;
```

---

## Task 2 — Fix `models/Survey.ts`

```typescript
// models/Survey.ts
import mongoose, { Schema, Document, Model } from 'mongoose';

export type SurveyStatus = 'PENDING' | 'ANSWERED' | 'EXPIRED';

export interface ISurvey extends Document {
  surveyId:     string;
  surveyTypeId: mongoose.Types.ObjectId;
  clientId:     mongoose.Types.ObjectId;
  createdBy:    mongoose.Types.ObjectId;
  publicSlug:   string;
  expiresAt:    Date | null;
  status:       SurveyStatus;
  submittedAt:  Date | null;
  createdAt:    Date;
  updatedAt:    Date;
}

const SurveySchema = new Schema<ISurvey>(
  {
    surveyId:     { type: String, required: true, unique: true },
    surveyTypeId: { type: Schema.Types.ObjectId, ref: 'SurveyType', required: true, index: true },
    clientId:     { type: Schema.Types.ObjectId, ref: 'Client',     required: true, index: true },
    createdBy:    { type: Schema.Types.ObjectId, ref: 'User',       required: true, index: true },
    publicSlug:   { type: String, required: true, unique: true },
    expiresAt:    { type: Date, default: null },
    status: {
      type:    String,
      enum:    ['PENDING', 'ANSWERED', 'EXPIRED'],
      default: 'PENDING',
      index:   true,
    },
    submittedAt: { type: Date, default: null },
  },
  { timestamps: true, strict: true, versionKey: false }
);

SurveySchema.index({ clientId: 1, status: 1 });
SurveySchema.index({ createdBy: 1, createdAt: -1 });
SurveySchema.index({ surveyTypeId: 1, createdAt: -1 });

const Survey: Model<ISurvey> =
  mongoose.models.Survey ?? mongoose.model<ISurvey>('Survey', SurveySchema);

export default Survey;
```

---

## Task 3 — Fix `models/SurveyResponse.ts`

```typescript
// models/SurveyResponse.ts
import mongoose, { Schema, Document, Model } from 'mongoose';

const AnswerSchema = new Schema(
  {
    questionId: { type: String, required: true },
    value: {
      type:    Schema.Types.Mixed,   // string | string[] | number | boolean | null
      default: null,
    },
  },
  { _id: false }
);

export interface ISurveyResponse extends Document {
  responseId:  string;
  surveyId:    mongoose.Types.ObjectId;
  answers:     { questionId: string; value: unknown }[];
  submittedAt: Date;
  ipAddress:   string;
  userAgent:   string;
}

const SurveyResponseSchema = new Schema<ISurveyResponse>(
  {
    responseId:  { type: String, required: true, unique: true },
    surveyId:    { type: Schema.Types.ObjectId, ref: 'Survey', required: true },
    answers:     {
      type:     [AnswerSchema],
      required: true,
      validate: {
        validator: (arr: unknown[]) => arr.length > 0,
        message:  'A survey response must contain at least one answer.',
      },
    },
    submittedAt: { type: Date, default: () => new Date() },
    ipAddress:   { type: String, default: '' },
    userAgent:   { type: String, default: '' },
  },
  {
    timestamps: false,   // submittedAt IS the timestamp
    strict: true,
    versionKey: false,
  }
);

// One response per survey instance — enforced at DB level
SurveyResponseSchema.index({ surveyId: 1 }, { unique: true });

const SurveyResponse: Model<ISurveyResponse> =
  mongoose.models.SurveyResponse ??
  mongoose.model<ISurveyResponse>('SurveyResponse', SurveyResponseSchema);

export default SurveyResponse;
```

---

## Task 4 — Fix `lib/utils/idGen.ts` (ESM nanoid compatibility)

The `nanoid` package v4+ is ESM-only and breaks in Next.js API routes compiled as CJS.
Fix by using the CJS-compatible import pattern or pinning to nanoid v3:

```typescript
// lib/utils/idGen.ts
// Option A — pin nanoid to v3 in package.json: "nanoid": "3.3.7"
import { nanoid } from 'nanoid';

export const genSurveyTypeId = (): string => `STYP-${nanoid(8)}`;
export const genSurveyId     = (): string => `SURV-${nanoid(8)}`;
export const genResponseId   = (): string => `RESP-${nanoid(8)}`;
export const genPublicSlug   = (): string => nanoid(12);  // URL-safe, no prefix
export const genQuestionId   = (): string => nanoid(6);

// Option B — if you need nanoid v4+, add to next.config.js:
// transpilePackages: ['nanoid']
```

Add to `package.json` if using Option A:
```json
{
  "dependencies": {
    "nanoid": "3.3.7"
  }
}
```

---

## Task 5 — Fix `lib/db/dbConnect.ts` (ensure await in API routes)

Every API route that touches MongoDB **must** await `dbConnect()` before any model call.
Add a lint rule to catch missing awaits:

```typescript
// lib/db/dbConnect.ts  (no changes needed if already correct — verify this pattern)
import mongoose from 'mongoose';

const MONGODB_URI = process.env.MONGODB_URI!;

if (!MONGODB_URI) {
  throw new Error('Please define MONGODB_URI in .env.local');
}

// Cache connection across hot-reloads in development
let cached = (global as any).__mongoose ?? { conn: null, promise: null };
(global as any).__mongoose = cached;

export async function dbConnect(): Promise<mongoose.Connection> {
  if (cached.conn) return cached.conn;

  if (!cached.promise) {
    cached.promise = mongoose.connect(MONGODB_URI, {
      bufferCommands: false,    // fail fast if not connected
    }).then(m => m.connection);
  }

  cached.conn = await cached.promise;
  return cached.conn;
}
```

Correct API route pattern (apply to ALL survey routes):

```typescript
// ✅ CORRECT
export async function POST(req: Request) {
  await dbConnect();                         // ← always await
  const body = await req.json();
  const surveyType = await SurveyType.create({ ... });
  return Response.json(surveyType, { status: 201 });
}

// ❌ WRONG — connection not awaited
export async function POST(req: Request) {
  dbConnect();                               // ← missing await, silent race condition
  const surveyType = await SurveyType.create({ ... });
}
```

---

## Task 6 — Verify Persistence with a Seed Script

Create `scripts/seed-survey-test.ts` to verify end-to-end persistence:

```typescript
// scripts/seed-survey-test.ts
// Run with: npx ts-node -e "require('./scripts/seed-survey-test')"
import { dbConnect } from '../lib/db/dbConnect';
import SurveyType from '../models/SurveyType';
import { genSurveyTypeId, genQuestionId } from '../lib/utils/idGen';

async function main() {
  await dbConnect();

  const doc = await SurveyType.create({
    surveyTypeId: genSurveyTypeId(),
    title: 'MM Pharma Brand Satisfaction Survey',
    description: 'Help us improve MM Pharma products and services.',
    createdBy: new mongoose.Types.ObjectId(), // replace with real admin ID
    questions: [
      {
        questionId: genQuestionId(),
        label: 'How satisfied are you with MM Pharma products overall?',
        type: 'RATING',
        required: true,
        order: 1,
        minValue: 1,
        maxValue: 5,
      },
      {
        questionId: genQuestionId(),
        label: 'Which MM Pharma product line do you use most?',
        type: 'SINGLE_CHOICE',
        required: true,
        order: 2,
        options: ['Cardiovascular', 'Oncology', 'Dermatology', 'Neurology', 'Other'],
      },
      {
        questionId: genQuestionId(),
        label: 'Any additional feedback for MM Pharma?',
        type: 'LONG_TEXT',
        required: false,
        order: 3,
      },
    ],
  });

  console.log('✅ SurveyType saved:', doc.surveyTypeId);
  console.log('   Questions count:', doc.questions.length);
  console.log('   First question:', doc.questions[0].label);

  // Verify retrieval
  const fetched = await SurveyType.findOne({ surveyTypeId: doc.surveyTypeId }).lean();
  console.log('✅ Retrieved from DB, questions:', fetched?.questions.length);

  process.exit(0);
}

main().catch(err => { console.error('❌ Error:', err); process.exit(1); });
```

---

## Acceptance Criteria

- [ ] `SurveyType.create({ questions: [...] })` saves all questions to MongoDB — verify
      with MongoDB Compass or the seed script above
- [ ] `SurveyResponse.create({ ... })` with a duplicate `surveyId` throws a MongoDB
      duplicate key error (E11000) — not a silent failure
- [ ] All three models compile with `tsc --noEmit` without errors
- [ ] `nanoid` imports resolve correctly in Next.js API routes (no ESM error)
- [ ] `dbConnect()` is awaited in every survey API route
- [ ] All indexes exist in MongoDB — run `db.surveyTypes.getIndexes()` to confirm
- [ ] The seed script exits with `✅` for both create and retrieve steps



# Prompt 02 — Survey API Routes: Full CRUD, Public Endpoints & Response Submission

## Context

With correct MongoDB models in place (Prompt 01), this prompt implements all API routes
for the survey system. Covers admin survey-type management, worker survey creation,
**public unauthenticated endpoints** anyone with a link can use, and result retrieval.
The public survey is **not tied to one client** — any person who has the link can answer.

---

## File Structure

```
app/
  api/
    survey-types/
      route.ts                  ← GET (list) + POST (create)
      [id]/
        route.ts                ← GET + PATCH + DELETE
    surveys/
      route.ts                  ← GET (list) + POST (create instance)
      [id]/
        route.ts                ← GET single
        status/
          route.ts              ← PATCH status (admin)
        response/
          route.ts              ← GET single survey's response
    survey-results/
      route.ts                  ← GET paginated results with filters
    public/
      surveys/
        [slug]/
          route.ts              ← GET questions + POST submit (NO AUTH)
```

---

## Task 1 — Survey Types: List & Create

**`app/api/survey-types/route.ts`**

```typescript
import { NextRequest, NextResponse } from 'next/server';
import { dbConnect }       from '@/lib/db/dbConnect';
import SurveyType          from '@/models/SurveyType';
import { requireAdmin }    from '@/lib/auth/serverAuth';
import { createAuditLog }  from '@/lib/audit';
import { genSurveyTypeId, genQuestionId } from '@/lib/utils/idGen';

// GET /api/survey-types — list all active types (Admin only)
export async function GET(req: NextRequest) {
  const auth = await requireAdmin(req);
  if (!auth.ok) return auth.response;

  await dbConnect();

  const types = await SurveyType
    .find({ isActive: true })
    .select('surveyTypeId title description questions steps createdAt')
    .sort({ createdAt: -1 })
    .lean();

  return NextResponse.json({ data: types });
}

// POST /api/survey-types — create new survey type (Admin only)
export async function POST(req: NextRequest) {
  const auth = await requireAdmin(req);
  if (!auth.ok) return auth.response;

  await dbConnect();

  const body = await req.json();
  const { title, description, questions, steps } = body;

  // Validate required fields
  if (!title?.trim()) {
    return NextResponse.json({ error: 'Title is required.' }, { status: 400 });
  }
  if (!Array.isArray(questions) || questions.length === 0) {
    return NextResponse.json({ error: 'At least one question is required.' }, { status: 400 });
  }
  if (questions.length > 20) {
    return NextResponse.json({ error: 'Maximum 20 questions allowed.' }, { status: 400 });
  }

  // Ensure every question has a questionId (builder may have generated them already)
  const questionsWithIds = questions.map((q: any, idx: number) => ({
    ...q,
    questionId: q.questionId || genQuestionId(),
    order: q.order ?? idx + 1,
  }));

  const surveyType = await SurveyType.create({
    surveyTypeId: genSurveyTypeId(),
    title:        title.trim(),
    description:  description?.trim() ?? '',
    questions:    questionsWithIds,
    steps:        steps ?? [],
    createdBy:    auth.userId,
  });

  await createAuditLog({
    action:    'SURVEY_TYPE_CREATE',
    userId:    auth.userId,
    targetId:  surveyType._id.toString(),
    details:   { surveyTypeId: surveyType.surveyTypeId, title: surveyType.title },
  });

  return NextResponse.json({ data: surveyType }, { status: 201 });
}
```

---

## Task 2 — Survey Types: Get, Update & Archive

**`app/api/survey-types/[id]/route.ts`**

```typescript
import { NextRequest, NextResponse } from 'next/server';
import { dbConnect }      from '@/lib/db/dbConnect';
import SurveyType         from '@/models/SurveyType';
import { requireAdmin }   from '@/lib/auth/serverAuth';
import { createAuditLog } from '@/lib/audit';

type Params = { params: { id: string } };

// GET /api/survey-types/[id]
export async function GET(_req: NextRequest, { params }: Params) {
  await dbConnect();
  const doc = await SurveyType.findById(params.id).lean();
  if (!doc) return NextResponse.json({ error: 'Not found.' }, { status: 404 });
  return NextResponse.json({ data: doc });
}

// PATCH /api/survey-types/[id]
export async function PATCH(req: NextRequest, { params }: Params) {
  const auth = await requireAdmin(req);
  if (!auth.ok) return auth.response;

  await dbConnect();

  const body = await req.json();
  const allowedFields = ['title', 'description', 'questions', 'steps', 'isActive'];
  const update: Record<string, unknown> = { updatedBy: auth.userId };

  for (const key of allowedFields) {
    if (key in body) update[key] = body[key];
  }

  const doc = await SurveyType.findByIdAndUpdate(
    params.id,
    { $set: update },
    { new: true, runValidators: true }
  );

  if (!doc) return NextResponse.json({ error: 'Not found.' }, { status: 404 });

  await createAuditLog({
    action:   'SURVEY_TYPE_UPDATE',
    userId:   auth.userId,
    targetId: doc._id.toString(),
    details:  { fields: Object.keys(update) },
  });

  return NextResponse.json({ data: doc });
}

// DELETE /api/survey-types/[id] — soft delete (isActive = false)
export async function DELETE(req: NextRequest, { params }: Params) {
  const auth = await requireAdmin(req);
  if (!auth.ok) return auth.response;

  await dbConnect();

  const doc = await SurveyType.findByIdAndUpdate(
    params.id,
    { $set: { isActive: false, updatedBy: auth.userId } },
    { new: true }
  );

  if (!doc) return NextResponse.json({ error: 'Not found.' }, { status: 404 });

  await createAuditLog({
    action:   'SURVEY_TYPE_DELETE',
    userId:   auth.userId,
    targetId: doc._id.toString(),
  });

  return NextResponse.json({ data: { archived: true } });
}
```

---

## Task 3 — Survey Instances: List & Create

**`app/api/surveys/route.ts`**

```typescript
import { NextRequest, NextResponse } from 'next/server';
import { dbConnect }          from '@/lib/db/dbConnect';
import Survey                 from '@/models/Survey';
import { requireWorkerOrAdmin } from '@/lib/auth/serverAuth';
import { createAuditLog }     from '@/lib/audit';
import { genSurveyId, genPublicSlug } from '@/lib/utils/idGen';

// GET /api/surveys — Admin sees all; worker sees own
export async function GET(req: NextRequest) {
  const auth = await requireWorkerOrAdmin(req);
  if (!auth.ok) return auth.response;

  await dbConnect();

  const filter = auth.role === 'ADMIN' ? {} : { createdBy: auth.userId };
  const { searchParams } = new URL(req.url);
  const page  = Math.max(1, parseInt(searchParams.get('page')  ?? '1', 10));
  const limit = Math.min(100, parseInt(searchParams.get('limit') ?? '20', 10));

  const [data, total] = await Promise.all([
    Survey.find(filter)
      .populate('surveyTypeId', 'title')
      .populate('clientId', 'name email')
      .populate('createdBy', 'firstName lastName')
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
    Survey.countDocuments(filter),
  ]);

  return NextResponse.json({ data, meta: { page, limit, total } });
}

// POST /api/surveys — create survey instance
export async function POST(req: NextRequest) {
  const auth = await requireWorkerOrAdmin(req);
  if (!auth.ok) return auth.response;

  await dbConnect();

  const { surveyTypeId, clientId, expiresAt } = await req.json();

  if (!surveyTypeId) {
    return NextResponse.json({ error: 'surveyTypeId is required.' }, { status: 400 });
  }
  // clientId is optional — survey can be sent to anyone via public link
  // When provided, it links the response to a specific client record

  const publicSlug = genPublicSlug();
  const BASE_URL   = process.env.NEXT_PUBLIC_APP_URL ?? 'https://biztrack.dz';

  const survey = await Survey.create({
    surveyId:     genSurveyId(),
    surveyTypeId,
    clientId:     clientId ?? null,
    createdBy:    auth.userId,
    publicSlug,
    expiresAt:    expiresAt ? new Date(expiresAt) : null,
    status:       'PENDING',
  });

  await createAuditLog({
    action:   'SURVEY_CREATE',
    userId:   auth.userId,
    targetId: survey._id.toString(),
    details:  { surveyId: survey.surveyId, publicSlug },
  });

  const publicUrl = `${BASE_URL}/surveys/${publicSlug}`;

  return NextResponse.json({ data: { ...survey.toObject(), publicUrl } }, { status: 201 });
}
```

---

## Task 4 — Public Survey Endpoints (No Auth Required)

This is the most critical section. The public endpoint must work for **anyone with the link**
— no JWT, no session, no client login.

**`app/api/public/surveys/[slug]/route.ts`**

```typescript
import { NextRequest, NextResponse } from 'next/server';
import { headers }         from 'next/headers';
import { dbConnect }       from '@/lib/db/dbConnect';
import Survey              from '@/models/Survey';
import SurveyType          from '@/models/SurveyType';
import SurveyResponse      from '@/models/SurveyResponse';
import { createAuditLog }  from '@/lib/audit';
import { genResponseId }   from '@/lib/utils/idGen';
import { rateLimit }       from '@/lib/rateLimit';

type Params = { params: { slug: string } };

// ─── GET /api/public/surveys/[slug] — fetch questions for public form ───────
export async function GET(_req: NextRequest, { params }: Params) {
  await dbConnect();

  const survey = await Survey
    .findOne({ publicSlug: params.slug })
    .populate<{ surveyTypeId: typeof SurveyType }>('surveyTypeId')
    .lean();

  if (!survey) {
    return NextResponse.json({ error: 'Survey not found.' }, { status: 404 });
  }

  // Check expiry
  if (survey.expiresAt && new Date(survey.expiresAt) < new Date()) {
    return NextResponse.json({ error: 'This survey has expired.', code: 'EXPIRED' }, { status: 410 });
  }

  // Check already answered
  if (survey.status === 'ANSWERED') {
    return NextResponse.json(
      { error: 'This survey has already been answered.', code: 'ALREADY_ANSWERED' },
      { status: 409 }
    );
  }

  if (survey.status === 'EXPIRED') {
    return NextResponse.json({ error: 'This survey has expired.', code: 'EXPIRED' }, { status: 410 });
  }

  // Return only what the public form needs — no internal IDs
  const surveyType = survey.surveyTypeId as any;
  return NextResponse.json({
    data: {
      surveyId:   survey._id,
      title:      surveyType.title,
      description: surveyType.description,
      questions:  surveyType.questions,
      steps:      surveyType.steps,
      status:     survey.status,
    },
  });
}

// ─── POST /api/public/surveys/[slug] — submit answers (no auth) ─────────────
export async function POST(req: NextRequest, { params }: Params) {
  // Rate limiting: 5 submissions per IP per minute
  const ip = req.headers.get('x-forwarded-for')?.split(',')[0] ?? '127.0.0.1';
  const limited = await rateLimit(ip, 5, 60);
  if (limited) {
    return NextResponse.json(
      { error: 'Too many submissions. Please wait a moment.' },
      { status: 429 }
    );
  }

  await dbConnect();

  const survey = await Survey
    .findOne({ publicSlug: params.slug })
    .populate<{ surveyTypeId: typeof SurveyType }>('surveyTypeId');

  if (!survey) {
    return NextResponse.json({ error: 'Survey not found.' }, { status: 404 });
  }

  // Guard: not already answered
  if (survey.status !== 'PENDING') {
    return NextResponse.json(
      { error: 'This survey is no longer accepting responses.', code: survey.status },
      { status: 409 }
    );
  }

  // Guard: not expired
  if (survey.expiresAt && survey.expiresAt < new Date()) {
    await Survey.updateOne({ _id: survey._id }, { $set: { status: 'EXPIRED' } });
    return NextResponse.json({ error: 'This survey has expired.', code: 'EXPIRED' }, { status: 410 });
  }

  const body = await req.json();
  const { answers } = body;   // [{ questionId: string, value: any }]

  if (!Array.isArray(answers) || answers.length === 0) {
    return NextResponse.json({ error: 'Answers array is required.' }, { status: 400 });
  }

  // Validate required questions
  const surveyType = survey.surveyTypeId as any;
  const requiredQuestions = surveyType.questions.filter((q: any) => q.required);
  const answeredIds = new Set(answers.map((a: any) => a.questionId));

  for (const q of requiredQuestions) {
    if (!answeredIds.has(q.questionId)) {
      return NextResponse.json(
        { error: `Question "${q.label}" is required.`, questionId: q.questionId },
        { status: 400 }
      );
    }
  }

  // Atomic: create response + update survey status in a session
  const session = await Survey.startSession();
  let response;

  try {
    await session.withTransaction(async () => {
      // This will throw E11000 if survey already has a response (unique index)
      response = await SurveyResponse.create(
        [{
          responseId:  genResponseId(),
          surveyId:    survey._id,
          answers,
          submittedAt: new Date(),
          ipAddress:   ip,
          userAgent:   req.headers.get('user-agent') ?? '',
        }],
        { session }
      );

      await Survey.updateOne(
        { _id: survey._id },
        { $set: { status: 'ANSWERED', submittedAt: new Date() } },
        { session }
      );
    });
  } catch (err: any) {
    if (err.code === 11000) {
      return NextResponse.json(
        { error: 'This survey has already been answered.', code: 'ALREADY_ANSWERED' },
        { status: 409 }
      );
    }
    throw err;
  } finally {
    await session.endSession();
  }

  await createAuditLog({
    action:   'SURVEY_RESPONSE_SUBMIT',
    userId:   null,                         // public — no user
    targetId: survey._id.toString(),
    details:  { responseId: (response as any)[0].responseId, ip },
  });

  return NextResponse.json({ data: { submitted: true } }, { status: 201 });
}
```

---

## Task 5 — Rate Limiter Utility

**`lib/rateLimit.ts`**

```typescript
// Simple in-memory rate limiter (replace with Redis in production)
const store = new Map<string, { count: number; resetAt: number }>();

export async function rateLimit(
  key: string,
  maxRequests: number,
  windowSeconds: number
): Promise<boolean> {
  const now  = Date.now();
  const entry = store.get(key);

  if (!entry || entry.resetAt < now) {
    store.set(key, { count: 1, resetAt: now + windowSeconds * 1000 });
    return false; // not limited
  }

  if (entry.count >= maxRequests) return true; // limited

  entry.count++;
  return false;
}
```

---

## Task 6 — Survey Results API

**`app/api/survey-results/route.ts`**

```typescript
import { NextRequest, NextResponse } from 'next/server';
import { dbConnect }          from '@/lib/db/dbConnect';
import SurveyResponse         from '@/models/SurveyResponse';
import Survey                 from '@/models/Survey';
import { requireWorkerOrAdmin } from '@/lib/auth/serverAuth';

export async function GET(req: NextRequest) {
  const auth = await requireWorkerOrAdmin(req);
  if (!auth.ok) return auth.response;

  await dbConnect();

  const { searchParams } = new URL(req.url);
  const page         = Math.max(1, parseInt(searchParams.get('page')   ?? '1', 10));
  const limit        = Math.min(100, parseInt(searchParams.get('limit') ?? '20', 10));
  const surveyTypeId = searchParams.get('surveyTypeId');
  const workerId     = searchParams.get('workerId');
  const clientId     = searchParams.get('clientId');
  const dateFrom     = searchParams.get('dateFrom');
  const dateTo       = searchParams.get('dateTo');

  // Build survey filter first
  const surveyFilter: Record<string, unknown> = {};
  if (auth.role !== 'ADMIN') surveyFilter.createdBy = auth.userId;
  if (surveyTypeId)          surveyFilter.surveyTypeId = surveyTypeId;
  if (workerId && auth.role === 'ADMIN') surveyFilter.createdBy = workerId;
  if (clientId)              surveyFilter.clientId = clientId;

  const surveys = await Survey.find(surveyFilter).select('_id').lean();
  const surveyIds = surveys.map(s => s._id);

  // Build response filter
  const responseFilter: Record<string, unknown> = { surveyId: { $in: surveyIds } };
  if (dateFrom || dateTo) {
    responseFilter.submittedAt = {};
    if (dateFrom) (responseFilter.submittedAt as any).$gte = new Date(dateFrom);
    if (dateTo)   (responseFilter.submittedAt as any).$lte = new Date(dateTo);
  }

  const [data, total] = await Promise.all([
    SurveyResponse.find(responseFilter)
      .populate({
        path:     'surveyId',
        select:   'surveyId clientId createdBy surveyTypeId',
        populate: [
          { path: 'clientId',     select: 'name email' },
          { path: 'createdBy',    select: 'firstName lastName' },
          { path: 'surveyTypeId', select: 'title' },
        ],
      })
      .sort({ submittedAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
    SurveyResponse.countDocuments(responseFilter),
  ]);

  return NextResponse.json({ data, meta: { page, limit, total } });
}
```

---

## Task 7 — Environment Variables

Add to `.env.local`:

```env
MONGODB_URI=mongodb+srv://<user>:<password>@<cluster>.mongodb.net/biztrack?retryWrites=true&w=majority
NEXT_PUBLIC_APP_URL=https://biztrack.dz
```

---

## Acceptance Criteria

- [ ] `POST /api/survey-types` with valid questions body returns 201 and persists to MongoDB
- [ ] `GET /api/public/surveys/[slug]` returns 200 with questions (no auth header needed)
- [ ] `POST /api/public/surveys/[slug]` with valid answers returns 201
- [ ] Second submission to same slug returns 409 with `ALREADY_ANSWERED`
- [ ] Submission to expired survey returns 410
- [ ] Rate limiter blocks 6th request from same IP within 60 seconds (returns 429)
- [ ] Worker can only see their own surveys in `GET /api/surveys`
- [ ] Admin can filter results by workerId, surveyTypeId, clientId, and date range
- [ ] `Survey.status` changes to `'ANSWERED'` atomically with `SurveyResponse` creation