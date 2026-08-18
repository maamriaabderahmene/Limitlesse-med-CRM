# Survey System — Full Architecture Audit

> **Generated**: 2026-06-15 | **Scope**: Models, API, Frontend, Hooks, Store, Validators, Analytics, Export

---

## 1. File Inventory (42 files)

### 1.1 Mongoose Models (3)
| File | Collection | Purpose |
|------|-----------|---------|
| `models/SurveyType.ts` | `surveytypes` | Template definitions with questions/steps |
| `models/Survey.ts` | `surveys` | Survey instances linked to a type + client |
| `models/SurveyResponse.ts` | `surveyresponses` | Individual public submissions |

### 1.2 API Routes (11)
| Route | Methods | Auth | Purpose |
|-------|---------|------|---------|
| `/api/survey-types` | GET, POST | ADMIN | List/create survey types |
| `/api/surveys` | GET, POST | Auth (ADMIN sees all) | List/create surveys |
| `/api/surveys/[id]` | GET | Auth + owner/ADMIN | Survey detail with populated refs |
| `/api/surveys/[id]/publish` | POST | Auth | DRAFT → PUBLISHED |
| `/api/surveys/[id]/close` | POST | Auth | PUBLISHED → CLOSED |
| `/api/surveys/[id]/status` | PATCH | ADMIN | Force any status transition |
| `/api/surveys/[id]/response` | GET | Auth + owner/ADMIN | Paginated responses for a survey |
| `/api/surveys/[id]/duplicate` | POST | Auth | Clone survey as new DRAFT |
| `/api/survey-results` | GET | Auth | Cross-survey response listing |
| `/api/survey-analytics` | GET | Auth | Aggregated KPIs + charts |
| `/api/survey-responses/export` | GET | Auth | CSV export |
| `/api/survey-responses/export/excel` | GET | Auth | Excel (3-sheet workbook) |
| `/api/public/surveys/[slug]` | GET, POST | **None** (rate-limited) | Public form load + submission |

### 1.3 Frontend Pages (9)
| Path | File | Purpose |
|------|------|---------|
| `/surveys` | `app/(dashboard)/surveys/page.tsx` | Survey list (DataGrid) |
| `/surveys/new` | `app/(dashboard)/surveys/new/page.tsx` | Create survey form |
| `/surveys/results` | `app/(dashboard)/surveys/results/page.tsx` | Response browser |
| `/surveys/results/[id]` | `app/(dashboard)/surveys/results/[id]/page.tsx` | Single survey responses |
| `/surveys/analytics` | `app/(dashboard)/surveys/analytics/page.tsx` | Charts + KPIs dashboard |
| `/survey-types` | `app/(dashboard)/survey-types/page.tsx` | Survey type list |
| `/survey-types/new` | `app/(dashboard)/survey-types/new/page.tsx` | Builder (create) |
| `/survey-types/[id]/edit` | `app/(dashboard)/survey-types/[id]/edit/page.tsx` | Builder (edit) |
| `/surveys/[slug]` | `app/surveys/[slug]/page.tsx` | **Public** submission form |

### 1.4 Components (3)
| File | Purpose |
|------|---------|
| `components/organisms/survey/SurveyTypeBuilder.tsx` | Drag-and-drop question builder |
| `components/organisms/survey/SurveyTypePreview.tsx` | Live preview panel |
| `components/atoms/ResultsFilterDialog.tsx` | Filter modal for results page |

### 1.5 Hooks (6)
| File | Exports |
|------|---------|
| `hooks/useSurveys.ts` | `useSurveys`, `useSurveyDetail`, `useCreateSurvey`, `useUpdateSurveyStatus`, `useSurveyResponse` |
| `hooks/useSurveyTypes.ts` | `useSurveyTypes`, `useSurveyTypeDetail`, `useCreateSurveyType`, `useUpdateSurveyType`, `useArchiveSurveyType` |
| `hooks/useSurveyResults.ts` | `useSurveyResults`, `useSurveyResultDetail` |
| `hooks/useSurveyAnalytics.ts` | `useSurveyAnalytics` (60s auto-refetch) |
| `hooks/useSurveyExport.ts` | `useSurveyCsvExport`, `useSurveyExcelExport` |

### 1.6 State Management (2)
| File | Purpose |
|------|---------|
| `store/useSurveyBuilderStore.ts` | Zustand store for builder form state |
| `store/useModalStore.ts` | `createSurveyOpen` / `activeSurveyId` flags |

### 1.7 Services & Utils (3)
| File | Purpose |
|------|---------|
| `lib/services/surveyAnalytics.ts` | Heavy aggregation pipelines (514 lines) |
| `lib/validators/survey.ts` | Zod schema for survey type creation |
| `lib/utils/idGen.ts` | `genSurveyTypeId`, `genSurveyId`, `genResponseId`, `genPublicSlug`, `genQuestionId` |

### 1.8 Other (2)
| File | Purpose |
|------|---------|
| `lib/queryKeys.ts` | React Query keys: `surveyTypes`, `surveys`, `surveyResults`, `surveyAnalytics` |
| `scripts/seed-survey-test.ts` | Dev seed script for test SurveyType |

---

## 2. Data Model Deep-Dive

### 2.1 SurveyType Schema
```
surveyTypeId  String    UNIQUE   "STYP-XXXXXXXX"
title         String    required  max 200
description   String    optional  max 1000
questions     [Question] 1–20 items
steps         [Step]    optional
isActive      Boolean   default true (soft-delete)
createdBy     ObjectId  → User
updatedBy     ObjectId  → User (optional)
timestamps    auto
```

**Question sub-document:**
```
questionId   String    "XXXXXX" (6-char nanoid)
label        String    max 500
type         Enum      SHORT_TEXT | LONG_TEXT | SINGLE_CHOICE | MULTIPLE_CHOICE | RATING | BOOLEAN | DATE | NUMBER
required     Boolean
order        Number
options      [String]  max 20 items (for choice types)
placeholder  String    optional
minValue     Number    optional (RATING/NUMBER)
maxValue     Number    optional (RATING/NUMBER)
step         {stepNumber, stepTitle}  optional
```

**Indexes:** `{isActive:1, createdAt:-1}`, `{surveyTypeId:1}` unique

### 2.2 Survey Schema
```
surveyId       String     UNIQUE   "SURV-XXXXXXXX"
surveyTypeId   ObjectId   → SurveyType (required)
clientId       ObjectId   → Client (optional)
createdBy      ObjectId   → User (required)
publicSlug     String     UNIQUE   12-char nanoid
expiresAt      Date|null
status         Enum       DRAFT | PUBLISHED | CLOSED | EXPIRED
responsesCount Number     default 0 (incremented on submission)
publishedAt    Date|null
closedAt       Date|null
timestamps     auto
```

**Indexes:** `{clientId:1, status:1}`, `{createdBy:1, createdAt:-1}`, `{surveyTypeId:1, createdAt:-1}`

### 2.3 SurveyResponse Schema
```
responseId   String     UNIQUE   "RESP-XXXXXXXX"
surveyId     ObjectId   → Survey (required)
answers      [{questionId, value:Mixed}]  min 1
submittedAt  Date       auto
ipAddress    String
userAgent    String
ipHash       String     SHA-256 truncated to 16 chars
browser      String     parsed from UA
device       String     Mobile | Tablet | Desktop
language     String     from Accept-Language
country      String     (empty — not implemented)
city         String     (empty — not implemented)
```

**Index:** `{surveyId:1, submittedAt:-1}`

### 2.4 Entity Relationships
```
SurveyType  1 ──── N  Survey
Client      1 ──── N  Survey (optional)
User        1 ──── N  Survey (createdBy)
Survey      1 ──── N  SurveyResponse
```

---

## 3. API Route Audit

### 3.1 `/api/survey-types` — GET
- **Auth:** ADMIN only (`requireRole`)
- **Filters:** `isActive: true` only
- **Projection:** `surveyTypeId title description questions steps createdAt`
- **Sort:** `createdAt: -1`
- ⚠️ **No pagination** — returns all active types

### 3.2 `/api/survey-types` — POST
- **Auth:** ADMIN only
- **Validation:** Manual checks (title required, 1–20 questions). Zod schema exists in `lib/validators/survey.ts` but is **NOT used** in route
- **ID generation:** Auto-generates `surveyTypeId` + `questionId` for each question
- **Audit log:** `SURVEY_TYPE_CREATE`

### 3.3 `/api/surveys` — GET
- **Auth:** Any authenticated user
- **Scoping:** Non-ADMIN sees only own surveys (`createdBy = user.id`)
- **Filters:** `surveyTypeId`, `clientId`, `status` (query params)
- **Pagination:** Server-side, default 20, max 100
- **Populates:** `surveyTypeId.title`, `clientId.name/email`, `createdBy.firstName/lastName`

### 3.4 `/api/surveys` — POST
- **Auth:** Any authenticated user
- **Required:** `surveyTypeId`
- **Creates:** DRAFT survey with auto-generated `surveyId` + `publicSlug`
- **Returns:** Survey object + `publicUrl`
- **Audit log:** `SURVEY_CREATE`

### 3.5 `/api/surveys/[id]` — GET
- **Auth:** Owner or ADMIN
- **Populates:** Full surveyType (title, description, questions, steps, surveyTypeId), clientId, createdBy

### 3.6 `/api/surveys/[id]/publish` — POST
- **Auth:** Any authenticated (no ownership check!)
- **Guard:** Only DRAFT → PUBLISHED
- **Sets:** `publishedAt = now`

### 3.7 `/api/surveys/[id]/close` — POST
- **Auth:** Any authenticated (no ownership check!)
- **Guard:** Only PUBLISHED → CLOSED
- **Sets:** `closedAt = now`

### 3.8 `/api/surveys/[id]/status` — PATCH
- **Auth:** ADMIN only
- **Accepts:** Any valid status (DRAFT, PUBLISHED, CLOSED, EXPIRED)
- **Uses:** `findOneAndUpdate` (bypasses Mongoose middleware)

### 3.9 `/api/surveys/[id]/response` — GET
- **Auth:** Owner or ADMIN
- **Pagination:** Server-side, default 20, max 100

### 3.10 `/api/surveys/[id]/duplicate` — POST
- **Auth:** Any authenticated
- **Validates:** Source survey type is active
- **Creates:** New DRAFT with same type/client/expiry, new slug
- **Audit log:** `SURVEY_CREATE` with `duplicatedFrom` payload

### 3.11 `/api/public/surveys/[slug]` — GET (Public)
- **No auth** — public endpoint
- **Guards:** 404 if not found, 410 if CLOSED/EXPIRED/past expiry
- **Returns:** title, description, questions, steps, status (no internal IDs exposed except `surveyId`)

### 3.12 `/api/public/surveys/[slug]` — POST (Public)
- **Rate limiting:** 10 requests per 60s per IP
- **Validation:** answers array required, required questions checked
- **Metadata captured:** IP, user-agent, ipHash, browser, device, language
- **Side effects:** `$inc responsesCount`, audit log `SURVEY_RESPONSE_SUBMIT`
- **Auto-expires:** If `expiresAt` is past, sets status to EXPIRED and returns 410

### 3.13 `/api/survey-results` — GET
- **Auth:** Any authenticated
- **Scoping:** Non-ADMIN sees only own surveys' responses
- **Filters:** `surveyTypeId`, `workerId` (ADMIN only), `clientId`, `dateFrom`, `dateTo`
- **Populates:** Deep — surveyId → clientId, createdBy, surveyTypeId

### 3.14 `/api/survey-analytics` — GET
- **Auth:** Any authenticated
- **Filters:** `surveyTypeId`, `workerId`, `clientId`, `dateFrom`, `dateTo`
- **Delegates to:** `lib/services/surveyAnalytics.ts`

### 3.15 Export Routes
- **CSV** (`/api/survey-responses/export`): Flat CSV with Survey ID, Title, Date, Question, Answer
- **Excel** (`/api/survey-responses/export/excel`): 3 sheets — Survey Summary, Responses, Analytics. Uses `exceljs`

---

## 4. Analytics Service Audit (`surveyAnalytics.ts` — 514 LOC)

### Pipeline Architecture
```
getSurveyAnalytics()
├── buildSurveyIds()        → filter surveys by owner/type
├── getSurveyCounts()        → $facet: total, published, completion rate, avg time
├── getResponseStats()       → total responses, avg rating (multi-$lookup)
├── getTrend()               → daily $dateTrunc grouping
├── getRatingDistribution()  → bucket by rating value (multi-$lookup)
└── getQuestionAnalytics()   → per-question: answers, skips, distribution, most common, avg
```

### KPIs Returned
- `totalSurveys`, `publishedSurveys`, `totalResponses`, `responseRate`
- `averageRating`, `totalQuestions`, `completionRate`, `averageCompletionTime`

### Chart Data
- **Trends:** `{date, count}[]` — daily response counts
- **Rating Distribution:** `{rating, count, percentage}[]`
- **Question Breakdown:** Per-question stats with choice distribution bars

---

## 5. Frontend Architecture

### 5.1 Navigation & RBAC
| Route | Roles | Sidebar |
|-------|-------|---------|
| `/surveys` | ADMIN, CC, COMMERCIAL | ✅ `⌘3` |
| `/survey-types` | ADMIN | ✅ `⌘4` |
| `/surveys/analytics` | ADMIN | ✅ `⌘A` |
| `/surveys/results` | ADMIN, CC, COMMERCIAL | Via button |
| `/surveys/[slug]` | **Public** (no auth) | N/A |

### 5.2 Tech Stack Mix
- **Dashboard pages:** MUI DataGrid + MUI components
- **Analytics page:** Recharts (AreaChart, PieChart) + **Tailwind CSS** classes
- **Public survey:** Pure **Tailwind CSS** + react-hook-form + custom components
- **Builder:** MUI + `@dnd-kit/core` + `@dnd-kit/sortable`

### 5.3 State Flow
```
SurveyTypeBuilder
  └── useSurveyBuilderStore (Zustand)
        ├── title, description, questions[], steps[]
        ├── CRUD: addQuestion, updateQuestion, removeQuestion, reorderQuestions
        └── Steps: addStep, removeStep, renameStep

New Survey Page
  └── Local useState (surveyTypeId, selectedClient, expiresAt)
        └── useCreateSurvey() mutation → POST /api/surveys

Public Survey Page
  └── Local useState (formValues, fieldErrors, pageState, currentIndex)
        └── One-question-at-a-time wizard with progress bar
```

### 5.4 Public Survey UX Flow
```
Loading → Welcome Screen → Form (question-by-question) → Submitted
                          ↘ Not Found / Expired / Closed / Error
```
- Progress bar with percentage
- Client-side required validation per question
- Back/Next navigation
- Keyboard hints (Tab/Enter)
- MM Pharma branded layout with header/footer

---

## 6. Middleware & Security

### 6.1 Route Protection (`middleware.ts`)
```typescript
'/survey-types':      [ADMIN]
'/surveys':           [ADMIN, CC, COMMERCIAL]
'/surveys/results':   [ADMIN, CC, COMMERCIAL]
'/surveys/analytics': [ADMIN]
```

### 6.2 Public Route Bypass
Middleware skips auth for paths matching:
```
pathname.startsWith('/surveys/') &&
pathname !== '/surveys' &&
!pathname.startsWith('/surveys/results') &&
!pathname.startsWith('/surveys/analytics')
```

### 6.3 Rate Limiting
- Public submission: `rateLimit(ip, 10, 60)` — 10 req/min per IP
- IP hashed with SHA-256 (truncated 16 chars) for privacy

### 6.4 Audit Trail
| Action | Target Type |
|--------|-------------|
| `SURVEY_TYPE_CREATE` | `SURVEY_TYPE` |
| `SURVEY_TYPE_UPDATE` | `SURVEY_TYPE` |
| `SURVEY_TYPE_DELETE` | `SURVEY_TYPE` |
| `SURVEY_CREATE` | `SURVEY` |
| `SURVEY_RESPONSE_SUBMIT` | `SURVEY_RESPONSE` |

---

## 7. Validation Audit

### 7.1 Zod Schema (`lib/validators/survey.ts`)
```
surveyTypeSchema {
  title:       string  1–200 chars
  description: string  max 1000 (optional, default '')
  questions:   array   1–20 items
    questionId:  string
    label:       string 1–500
    type:        QuestionType enum
    required:    boolean
    order:       int ≥ 0
    options:     string[] max 20, each max 200 (optional)
    placeholder: string max 200 (optional)
    minValue:    number (optional)
    maxValue:    number (optional)
    step:        {stepNumber: int ≥ 1, stepTitle: string 1–200} (optional)
  steps: array of {stepNumber, stepTitle} (optional, default [])
}
```

### 7.2 Mongoose-Level Validation
- SurveyType: 1–20 questions enforced
- SurveyResponse: min 1 answer enforced
- All schemas: `strict: true`, `versionKey: false`

---

## 8. ID Generation Strategy

| Entity | Pattern | Example | Length |
|--------|---------|---------|-------|
| SurveyType | `STYP-{nanoid8}` | `STYP-a1B2c3D4` | 13 |
| Survey | `SURV-{nanoid8}` | `SURV-x7Y8z9A0` | 13 |
| Response | `RESP-{nanoid8}` | `RESP-m3N4o5P6` | 13 |
| Question | `{nanoid6}` | `q1W2e3` | 6 |
| Public Slug | `{nanoid12}` | `a1B2c3D4e5F6` | 12 |

Alphabet: `0-9A-Za-z` (62 chars)

---

## 9. Issues & Recommendations

### 🔴 Critical

| # | Issue | File | Details |
|---|-------|------|---------|
| C1 | **No ownership check on publish/close** | `surveys/[id]/publish/route.ts`, `close/route.ts` | Any authenticated user can publish/close ANY survey. Should verify `createdBy === user.id` or ADMIN |
| C2 | **Zod validator not used in API** | `api/survey-types/route.ts` | Manual validation in POST handler; `surveyTypeSchema` from `lib/validators/survey.ts` is never imported/called |
| C3 | **No DELETE/PATCH route for survey-types by ID** | `api/survey-types/` | `useArchiveSurveyType` calls `DELETE /api/survey-types/${id}` and `useUpdateSurveyType` calls `PATCH /api/survey-types/${id}` — but no `[id]/route.ts` file exists. These mutations will 404 |

### 🟡 Important

| # | Issue | File | Details |
|---|-------|------|---------|
| I1 | **Status color mismatch** | `surveys/page.tsx` | Maps `PENDING`/`ANSWERED`/`EXPIRED` but model uses `DRAFT`/`PUBLISHED`/`CLOSED`/`EXPIRED` — chips will always show default color |
| I2 | **country/city fields never populated** | `SurveyResponse.ts` | Schema has `country`/`city` string fields but public route never sets them (always empty string) |
| I3 | **Duplicate SurveyStatus type** | `models/Survey.ts` + `types/index.ts` | `SurveyStatus` defined as both a type alias and an enum — can cause confusion |
| I4 | **Edit page doesn't hydrate questions** | `survey-types/[id]/edit/page.tsx` | Only hydrates `title` and `description` from fetched data — `questions` and `steps` are NOT loaded into builder store |
| I5 | **Export hooks bypass apiFetch** | `hooks/useSurveyExport.ts` | Uses raw `fetch()` instead of `apiFetch()` — skips any auth headers/error handling from the shared client |
| I6 | **No survey-type detail API used** | `hooks/useSurveyTypes.ts` | `useSurveyTypeDetail` calls `GET /api/survey-types/${id}` but no individual GET route exists |
| I7 | **Dead aggregation stage** | `surveyAnalytics.ts:190` | `$match: { 'surveys._id': { $in: [] } }` — empty array means this stage never matches anything |

### 🟢 Minor / Improvements

| # | Issue | Details |
|---|-------|---------|
| M1 | Survey types GET has no pagination | Returns all active types; fine for now but won't scale |
| M2 | `useSurveyResponse` reuses `surveys.detail` query key namespace | `QK.surveys.detail('response-${surveyId}')` — mixing concerns |
| M3 | Public survey hardcodes "2–3 min" estimate | Should calculate from question count |
| M4 | No survey deletion endpoint | Only soft-delete via status, no hard delete |
| M5 | `SurveyTypePreview` bug: `!title && questions.length === 0` | `!title && questions.length` — `.length` is 0 which is falsy; `=== 0` is correct but the `&&` makes it show preview when title exists but no questions |
| M6 | Builder "More..." button only adds LONG_TEXT | Missing DATE, MULTIPLE_CHOICE from quick-add |
| M7 | Results page columns reference `row.clientId`/`row.surveyTypeId` | But the response data nests these under `row.surveyId.clientId` — columns may show "-" |

---

## 10. Database Index Summary

### surveys
| Index | Type |
|-------|------|
| `{surveyId: 1}` | unique |
| `{publicSlug: 1}` | unique |
| `{surveyTypeId: 1}` | single |
| `{clientId: 1}` | single |
| `{createdBy: 1}` | single |
| `{clientId: 1, status: 1}` | compound |
| `{createdBy: 1, createdAt: -1}` | compound |
| `{surveyTypeId: 1, createdAt: -1}` | compound |
| `{status: 1}` | single |

### surveyresponses
| Index | Type |
|-------|------|
| `{responseId: 1}` | unique |
| `{surveyId: 1}` | single |
| `{surveyId: 1, submittedAt: -1}` | compound |

### surveytypes
| Index | Type |
|-------|------|
| `{surveyTypeId: 1}` | unique |
| `{isActive: 1, createdAt: -1}` | compound |

---

## 11. Query Key Map

```typescript
QK.surveyTypes.all()           // ['surveyTypes']
QK.surveyTypes.list(filters)   // ['surveyTypes', 'list', {...}]
QK.surveyTypes.detail(id)      // ['surveyTypes', 'detail', id]
QK.surveys.all()               // ['surveys']
QK.surveys.list(filters)       // ['surveys', 'list', {...}]
QK.surveys.detail(id)          // ['surveys', 'detail', id]
QK.surveyResults.list(filters) // ['surveyResults', 'list', {...}]
QK.surveyResults.detail(id)    // ['surveyResults', 'detail', id]
QK.surveyAnalytics.dashboard() // ['surveyAnalytics', 'dashboard', {...}]
```

---

## 12. Complete File Tree

```
models/
├── Survey.ts                    (49 LOC)
├── SurveyResponse.ts            (65 LOC)
└── SurveyType.ts                (101 LOC)

app/api/
├── survey-types/
│   └── route.ts                 (69 LOC)  — GET, POST
├── surveys/
│   ├── route.ts                 (83 LOC)  — GET, POST
│   └── [id]/
│       ├── route.ts             (32 LOC)  — GET
│       ├── publish/route.ts     (29 LOC)  — POST
│       ├── close/route.ts       (29 LOC)  — POST
│       ├── status/route.ts      (36 LOC)  — PATCH
│       ├── response/route.ts    (39 LOC)  — GET
│       └── duplicate/route.ts   (51 LOC)  — POST
├── survey-results/
│   └── route.ts                 (60 LOC)  — GET
├── survey-analytics/
│   └── route.ts                 (33 LOC)  — GET
├── survey-responses/export/
│   ├── route.ts                 (81 LOC)  — GET (CSV)
│   └── excel/route.ts           (158 LOC) — GET (XLSX)
└── public/surveys/[slug]/
    └── route.ts                 (144 LOC) — GET, POST

app/(dashboard)/
├── surveys/
│   ├── page.tsx                 (116 LOC)
│   ├── new/page.tsx             (152 LOC)
│   ├── results/page.tsx         (107 LOC)
│   ├── results/[id]/page.tsx    (96 LOC)
│   └── analytics/page.tsx       (280 LOC)
└── survey-types/
    ├── page.tsx                 (133 LOC)
    ├── new/page.tsx             (8 LOC)
    └── [id]/edit/page.tsx       (40 LOC)

app/surveys/[slug]/
├── layout.tsx                   (68 LOC)
└── page.tsx                     (649 LOC)

components/
├── organisms/survey/
│   ├── SurveyTypeBuilder.tsx    (190 LOC)
│   └── SurveyTypePreview.tsx    (100 LOC)
└── atoms/
    └── ResultsFilterDialog.tsx  (122 LOC)

hooks/
├── useSurveys.ts                (59 LOC)
├── useSurveyTypes.ts            (62 LOC)
├── useSurveyResults.ts          (25 LOC)
├── useSurveyAnalytics.ts        (18 LOC)
└── useSurveyExport.ts           (49 LOC)

store/
└── useSurveyBuilderStore.ts     (116 LOC)

lib/
├── services/surveyAnalytics.ts  (514 LOC)
├── validators/survey.ts         (28 LOC)
├── utils/idGen.ts               (18 LOC — shared)
└── queryKeys.ts                 (82 LOC — shared)

scripts/
└── seed-survey-test.ts          (53 LOC)
```

**Total survey-specific LOC: ~3,760**
