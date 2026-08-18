# Prompt 08 — Phone-Based Client Matching & Answer Assignment

## Stack
Next.js 14 (App Router), Mongoose 8, MongoDB, TypeScript 5, MUI, Vercel

## Context
After Prompt 06 (PHONE question type) and Prompt 07 (phoneNumbers array migration), this prompt connects the dots: when a public survey is submitted with a PHONE answer, the system attempts to match the phone number to an existing client. If matched, the response is linked to that client. If no match, the response shows "No Client" in the results UI, and an admin can manually assign it to a client (which also adds the phone number to that client's `phoneNumbers` array).

## Pre-Work — Read These Files First
1. `models/SurveyResponse.ts` — current schema (no `clientId` or `phoneNumber` field)
2. `models/Client.ts` — `phoneNumbers: string[]` (after Prompt 07)
3. `app/api/public/surveys/[slug]/route.ts` — POST handler (creates SurveyResponse)
4. `lib/utils/phone.ts` — `normalizePhone`, `findPhoneInArray` (after Prompt 07)
5. `app/(dashboard)/surveys/results/page.tsx` — results table
6. `app/(dashboard)/surveys/results/[id]/page.tsx` — single result detail page
7. `app/api/survey-results/route.ts` — results GET handler

---

## Fix 1 — Add clientId and respondentPhone to SurveyResponse Model

**In `models/SurveyResponse.ts`:**

### 1a. Add new fields to the interface:
```typescript
export interface ISurveyResponse extends Document {
  responseId:      string;
  surveyId:        mongoose.Types.ObjectId;
  clientId:        mongoose.Types.ObjectId | null;  // ← NEW
  respondentPhone: string;                           // ← NEW (normalized)
  answers:         { questionId: string; value: unknown }[];
  submittedAt:     Date;
  ipAddress:       string;
  // ... rest unchanged
}
```

### 1b. Add new fields to the schema:
```typescript
clientId:        { type: Schema.Types.ObjectId, ref: 'Client', default: null, index: true },
respondentPhone: { type: String, default: '' },
```

### 1c. Add index for phone-based lookups:
```typescript
SurveyResponseSchema.index({ respondentPhone: 1 });
```

---

## Fix 2 — Auto-Match Phone on Public Submission

**In `app/api/public/surveys/[slug]/route.ts` POST handler:**

After answers validation passes and before creating the SurveyResponse, extract the PHONE answer and try to match a client:

```typescript
import Client from '@/models/Client';
import { normalizePhone } from '@/lib/utils/phone';

// ... inside POST handler, after answers validation (line ~98):

// Extract phone answer if a PHONE question exists
let respondentPhone = '';
let matchedClientId: mongoose.Types.ObjectId | null = null;

const phoneQuestion = surveyType.questions.find(
  (q: { type: string }) => q.type === 'PHONE'
);

if (phoneQuestion) {
  const phoneAnswer = answers.find(
    (a: { questionId: string }) => a.questionId === phoneQuestion.questionId
  );
  if (phoneAnswer?.value && typeof phoneAnswer.value === 'string') {
    respondentPhone = normalizePhone(phoneAnswer.value);

    // Try to match against existing clients
    if (respondentPhone) {
      const matchedClient = await Client.findOne({
        phoneNumbers: respondentPhone,
        isActive: true,
      }).select('_id').lean();

      if (matchedClient) {
        matchedClientId = matchedClient._id;
      }
    }
  }
}

// Add to SurveyResponse.create():
const response = await SurveyResponse.create({
  responseId:      genResponseId(),
  surveyId:        survey._id,
  clientId:        matchedClientId,          // ← NEW
  respondentPhone: respondentPhone,          // ← NEW
  answers,
  // ... rest unchanged
});
```

**Important:** Import `mongoose` if not already imported for the ObjectId type.

---

## Fix 3 — Create Assign-Client-to-Response API Route

**Create `app/api/survey-responses/[id]/assign-client/route.ts`:**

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
  if (!clientId) {
    return errorResponse('VALIDATION_ERROR', 'clientId is required', 400);
  }

  const response = await SurveyResponse.findOne({ responseId: params.id });
  if (!response) {
    return errorResponse('NOT_FOUND', 'Survey response not found', 404);
  }

  const client = await Client.findById(clientId);
  if (!client) {
    return errorResponse('NOT_FOUND', 'Client not found', 404);
  }

  // Assign the client to this response
  response.clientId = client._id;
  await response.save();

  // If the response has a phone number and the client doesn't have it,
  // add it to the client's phoneNumbers array
  if (response.respondentPhone) {
    const normalizedPhone = normalizePhone(response.respondentPhone);
    const alreadyHas = client.phoneNumbers.some(
      (p: string) => normalizePhone(p) === normalizedPhone
    );
    if (!alreadyHas) {
      client.phoneNumbers.push(normalizedPhone);
      await client.save();
    }
  }

  // Also update all other responses with the same phone number
  // that don't have a client assigned
  if (response.respondentPhone) {
    await SurveyResponse.updateMany(
      {
        respondentPhone: normalizePhone(response.respondentPhone),
        clientId: null,
        _id: { $ne: response._id },
      },
      { $set: { clientId: client._id } }
    );
  }

  return successResponse({ assigned: true, clientId: client._id });
}
```

---

## Fix 4 — Update Results Page to Show Client Status

**In `app/(dashboard)/surveys/results/page.tsx`:**

The results table already has a `clientName` column. Update it to show "No Client" when the response has no clientId:

Find the `clientName` column `valueGetter` and update:
```typescript
valueGetter: (_value, row) => {
  // Direct clientId on the response itself (from auto-match)
  const directClient = row.clientId as Record<string, unknown> | undefined;
  if (directClient?.fullName) return directClient.fullName as string;
  
  // Fallback: nested through survey
  const survey = row.surveyId as Record<string, unknown> | undefined;
  const client = survey?.clientId as Record<string, unknown> | undefined;
  if (client?.name) return client.name as string;
  
  return 'No Client';
},
```

Add a `respondentPhone` column:
```typescript
{
  field: 'respondentPhone',
  headerName: 'Phone',
  width: 160,
  valueGetter: (_value, row) => row.respondentPhone || '-',
},
```

---

## Fix 5 — Update Single Result Page with Client Assignment

**In `app/(dashboard)/surveys/results/[id]/page.tsx`:**

Add a section that:
1. Shows the current client (or "No Client" with a yellow banner)
2. If no client, shows an "Assign to Client" Autocomplete + Button
3. On assignment, calls `POST /api/survey-responses/${responseId}/assign-client`

```typescript
// Add state for assignment
const [assignClient, setAssignClient] = useState<ClientOption | null>(null);
const [assigning, setAssigning] = useState(false);

// After the header section, add:
{!response?.clientId && (
  <Alert severity="warning" sx={{ mb: 2 }}>
    This response has no assigned client.
    {response?.respondentPhone && (
      <Typography variant="caption" display="block">
        Respondent phone: {response.respondentPhone}
      </Typography>
    )}
  </Alert>
)}

// Assignment form:
{!response?.clientId && (
  <Box sx={{ mb: 3, p: 2, border: '1px solid', borderColor: 'divider', borderRadius: 2 }}>
    <Typography variant="subtitle2" mb={1}>Assign to Client</Typography>
    <Stack direction="row" spacing={1} alignItems="center">
      <Autocomplete
        options={clientOptions}
        getOptionLabel={(opt) => `${opt.fullName} — ${opt.phoneNumbers?.[0] ?? ''}`}
        value={assignClient}
        onChange={(_, v) => setAssignClient(v)}
        sx={{ flex: 1 }}
        renderInput={(params) => (
          <TextField {...params} size="small" placeholder="Search client..." />
        )}
      />
      <Button
        variant="contained"
        size="small"
        disabled={!assignClient || assigning}
        onClick={handleAssign}
      >
        {assigning ? 'Assigning...' : 'Assign'}
      </Button>
    </Stack>
    <Typography variant="caption" color="text.secondary" mt={0.5}>
      The phone number will be added to the client's phone list automatically.
    </Typography>
  </Box>
)}
```

---

## Fix 6 — Update Survey Results API to Populate clientId on Responses

**In `app/api/survey-results/route.ts`:**

Add a populate for the response-level `clientId`:
```typescript
SurveyResponse.find(responseFilter)
  .populate({
    path: 'surveyId',
    // ... existing populate
  })
  .populate({
    path: 'clientId',           // ← ADD THIS
    select: 'fullName phoneNumbers clientId',
  })
  // ... rest unchanged
```

---

## Verification Checklist

1. `npx tsc --noEmit` — zero errors
2. Public survey with a PHONE question: submitting with an existing client's phone auto-links the response to that client
3. Public survey with unknown phone: response created with `clientId: null`, shows "No Client" in results
4. Admin can assign a client on the single result page → phone gets added to client's phoneNumbers
5. After assignment, future submissions with the same phone auto-match to the assigned client
6. `next build` succeeds

## Files Modified
- `models/SurveyResponse.ts` — add `clientId`, `respondentPhone` fields
- `app/api/public/surveys/[slug]/route.ts` — phone extraction + client matching
- `app/api/survey-responses/[id]/assign-client/route.ts` — **NEW** assignment endpoint
- `app/api/survey-results/route.ts` — populate response-level `clientId`
- `app/(dashboard)/surveys/results/page.tsx` — "No Client" display + phone column
- `app/(dashboard)/surveys/results/[id]/page.tsx` — client assignment UI

## Do NOT Change
- Client model (already migrated in Prompt 07)
- SurveyType model
- Analytics pipeline
- Builder components
