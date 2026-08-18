# Prompt 07 — Phone Number Array Migration & Normalization Utility

## Stack
Next.js 14 (App Router), Mongoose 8, MongoDB, TypeScript 5, Vercel

## Context
Currently, Client and Business models store `phoneNumber` as a single string with a unique index. This prompt migrates both models to `phoneNumbers: string[]` (an array), creates a phone normalization utility for consistent matching, and updates all API routes, validators, and frontend components that reference `phoneNumber`.

**IMPORTANT:** This is a DB schema migration. Existing data has `phoneNumber: "+213772605262"`. After migration, it must become `phoneNumbers: ["+213772605262"]`. The migration script must be idempotent and safe.

## Pre-Work — Read These Files First
1. `models/Client.ts` — current `phoneNumber: string` field + unique index
2. `models/Business.ts` — current `phoneNumber: string` field + compound unique index
3. `lib/validators/client.ts` — Zod schemas for client create/update
4. `lib/validators/import.ts` — Zod schema for business import
5. `app/api/clients/route.ts` — client CRUD
6. `app/api/clients/[id]/route.ts` — client detail/update
7. `app/api/businesses/route.ts` — business list, search uses `phoneNumber`
8. `app/(dashboard)/clients/page.tsx` — client table columns reference `phoneNumber`
9. `app/(dashboard)/clients/[id]/page.tsx` — client detail displays `phoneNumber`
10. `app/(dashboard)/businesses/page.tsx` — business table columns
11. `app/(dashboard)/businesses/[id]/page.tsx` — business detail displays `phoneNumber`
12. `app/(dashboard)/surveys/new/page.tsx` — client search options show `phoneNumber`

---

## Fix 1 — Create Phone Normalization Utility

**Create `lib/utils/phone.ts`:**

```typescript
/**
 * Normalize a phone number for storage and matching.
 * Removes spaces, dashes, parentheses, and leading zeros after country code.
 *
 * Examples:
 *   "+213 772 60 52 62"   → "+213772605262"
 *   "+213 0772 60 52 62"  → "+213772605262"
 *   "0772 60 52 62"       → "0772605262"  (no country code, just strip spaces)
 *   "+33 6 12 34 56 78"   → "+33612345678"
 */
export function normalizePhone(raw: string): string {
  // Strip all whitespace, dashes, parentheses, dots
  let cleaned = raw.replace(/[\s\-\(\)\.]/g, '');

  // Handle Algeria-specific: +2130XXX → +213XXX (remove leading 0 after +213)
  if (cleaned.startsWith('+213') && cleaned.length > 4) {
    const afterCode = cleaned.slice(4);
    if (afterCode.startsWith('0')) {
      cleaned = '+213' + afterCode.slice(1);
    }
  }

  return cleaned;
}

/**
 * Check if two phone numbers match after normalization.
 */
export function phonesMatch(a: string, b: string): boolean {
  return normalizePhone(a) === normalizePhone(b);
}

/**
 * Find a phone number in an array of phones (normalized comparison).
 */
export function findPhoneInArray(phone: string, phones: string[]): boolean {
  const normalized = normalizePhone(phone);
  return phones.some((p) => normalizePhone(p) === normalized);
}

/**
 * Format a phone number for display (add spaces for readability).
 * Only for Algerian numbers; others returned as-is.
 */
export function formatPhoneDisplay(phone: string): string {
  const norm = normalizePhone(phone);
  if (norm.startsWith('+213') && norm.length === 13) {
    // +213 XXX XX XX XX
    return `+213 ${norm.slice(4, 7)} ${norm.slice(7, 9)} ${norm.slice(9, 11)} ${norm.slice(11)}`;
  }
  return phone;
}
```

---

## Fix 2 — Migrate Client Model to phoneNumbers Array

**In `models/Client.ts`:**

### 2a. Update interface:
```typescript
// Before:
phoneNumber: string;

// After:
phoneNumbers: string[];
```

### 2b. Update schema field:
```typescript
// Before:
phoneNumber: { type: String, required: true },

// After:
phoneNumbers: {
  type: [String],
  required: true,
  validate: {
    validator: (arr: string[]) => arr.length >= 1,
    message: 'At least one phone number is required.',
  },
},
```

### 2c. Update indexes:
```typescript
// Before:
ClientSchema.index({ phoneNumber: 1 }, { unique: true });

// After (each phone number in the array is unique across all clients):
// NOTE: MongoDB array field unique index ensures no two documents
// share the same value within the array field.
// However, for phone matching we'll use normalized comparison at the app level.
// Remove the unique index on the array (unique on array fields behaves differently).
// Instead, create a regular index for fast lookups:
ClientSchema.index({ phoneNumbers: 1 });
```

### 2d. Import normalizePhone and add a pre-save hook:
```typescript
import { normalizePhone } from '@/lib/utils/phone';

ClientSchema.pre('save', function () {
  if (this.isModified('phoneNumbers')) {
    this.phoneNumbers = this.phoneNumbers.map(normalizePhone);
  }
});
```

---

## Fix 3 — Migrate Business Model to phoneNumbers Array

**In `models/Business.ts`:**

Apply the same pattern as Fix 2 — change `phoneNumber: string` → `phoneNumbers: string[]`, update schema field, update the compound index, add pre-save normalization hook.

### 3a. Update interface:
```typescript
phoneNumbers: string[];
```

### 3b. Update schema:
```typescript
phoneNumbers: {
  type: [String],
  required: true,
  validate: {
    validator: (arr: string[]) => arr.length >= 1,
    message: 'At least one phone number is required.',
  },
},
```

### 3c. Update indexes:
```typescript
// Before:
BusinessSchema.index({ phoneNumber: 1, wilayaCode: 1 }, { unique: true });
BusinessSchema.index({ businessName: 'text', phoneNumber: 'text' });

// After:
BusinessSchema.index({ phoneNumbers: 1, wilayaCode: 1 });
BusinessSchema.index({ businessName: 'text', phoneNumbers: 'text' });
```

### 3d. Add pre-save hook (same as Client).

---

## Fix 4 — Update Zod Validators

**In `lib/validators/client.ts`:**
```typescript
// Before:
phoneNumber: z.string().min(1),

// After:
phoneNumbers: z.array(z.string().min(1)).min(1, 'At least one phone number is required'),
```

Apply to both create and update schemas.

**In `lib/validators/import.ts`:**
```typescript
// Before:
phoneNumber: z.string().min(1, 'Phone number is required'),

// After:
phoneNumber: z.string().min(1, 'Phone number is required'),
// NOTE: Keep as single string in import (CSV rows have one phone per row).
// The API will convert to array on import: phoneNumbers: [normalizePhone(row.phoneNumber)]
```

---

## Fix 5 — Update API Routes

For EVERY API route that references `phoneNumber`:
1. **Client routes:** Update all `$set`, `find`, `populate`, `select`, and response shapes to use `phoneNumbers`
2. **Business routes:** Same treatment
3. **Import route:** Convert single `phoneNumber` from CSV row to `phoneNumbers: [normalizePhone(phoneNumber)]`
4. **Client search routes:** Change text search or regex match to search across the array:
   ```typescript
   // Before:
   filter.phoneNumber = { $regex: search, $options: 'i' };

   // After:
   filter.phoneNumbers = { $elemMatch: { $regex: normalizePhone(search), $options: 'i' } };
   // Or for simple search, just:
   filter.phoneNumbers = { $regex: search, $options: 'i' };
   // (MongoDB automatically matches any element in the array)
   ```

---

## Fix 6 — Update Frontend Components

**Every frontend file that displays `phoneNumber`** must be updated to display `phoneNumbers` (the first item, or a comma-joined list). Use `grep -rn "phoneNumber" app/ components/` to find all occurrences.

Key files:
- `app/(dashboard)/clients/page.tsx` — DataGrid column `field: 'phoneNumber'` → update valueGetter for array
- `app/(dashboard)/clients/[id]/page.tsx` — detail display
- `app/(dashboard)/businesses/page.tsx` — DataGrid column
- `app/(dashboard)/businesses/[id]/page.tsx` — detail display
- `app/(dashboard)/surveys/new/page.tsx` — client option label uses `opt.phoneNumber`

**For DataGrid columns, use a valueGetter:**
```typescript
{
  field: 'phoneNumbers',
  headerName: 'Phone',
  flex: 1,
  valueGetter: (_value, row) => (row.phoneNumbers as string[])?.join(', ') ?? '-',
}
```

---

## Fix 7 — Create Migration Script

**Create `scripts/migrate-phone-to-array.ts`:**

```typescript
import connectDB from '../lib/db';
import Client from '../models/Client';
import Business from '../models/Business';

async function migrate() {
  await connectDB();

  // Migrate clients
  const clients = await Client.collection.find({ phoneNumber: { $exists: true } }).toArray();
  for (const client of clients) {
    await Client.collection.updateOne(
      { _id: client._id },
      {
        $set: { phoneNumbers: [client.phoneNumber] },
        $unset: { phoneNumber: '' },
      }
    );
  }
  console.log(`Migrated ${clients.length} clients`);

  // Migrate businesses
  const businesses = await Business.collection.find({ phoneNumber: { $exists: true } }).toArray();
  for (const business of businesses) {
    await Business.collection.updateOne(
      { _id: business._id },
      {
        $set: { phoneNumbers: [business.phoneNumber] },
        $unset: { phoneNumber: '' },
      }
    );
  }
  console.log(`Migrated ${businesses.length} businesses`);

  // Drop old indexes
  try { await Client.collection.dropIndex('phoneNumber_1'); } catch {}
  try { await Business.collection.dropIndex('phoneNumber_1_wilayaCode_1'); } catch {}

  console.log('Migration complete');
  process.exit(0);
}

migrate().catch(console.error);
```

**Run with:** `npx tsx scripts/migrate-phone-to-array.ts`

---

## Verification Checklist

1. `npx tsc --noEmit` — zero errors
2. Migration script runs without errors on test data
3. All client/business pages render phone numbers correctly (showing array)
4. Client search by phone still works
5. Business import still works (converts single phone to array)
6. `normalizePhone` correctly handles: `+213 772 60 52 62`, `+213 0772 60 52 62`, `+33 6 12 34 56 78`
7. `next build` succeeds

## Files Modified
- `lib/utils/phone.ts` — **NEW** phone normalization utility
- `models/Client.ts` — phoneNumber → phoneNumbers array
- `models/Business.ts` — phoneNumber → phoneNumbers array
- `lib/validators/client.ts` — Zod schema update
- All client/business API routes — field name updates
- All client/business frontend pages — display updates
- `scripts/migrate-phone-to-array.ts` — **NEW** migration script

## Do NOT Change
- SurveyResponse model
- Survey model
- Analytics pipeline
- Auth/middleware

## New Files
- `lib/utils/phone.ts`
- `scripts/migrate-phone-to-array.ts`
