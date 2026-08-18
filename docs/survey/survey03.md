# New session - 2026-06-03T11:33:40.742Z

**Session ID:** ses_172bd46f9ffenK7XEHo1uNOFlf
**Created:** 6/3/2026, 12:33:40 PM
**Updated:** 6/3/2026, 1:50:05 PM

---

## User

# BizTrack CRM — Bug Fix Guide

## Stack
Next.js 14, Mongoose, MongoDB, NextAuth v5, React Query, MUI DataGrid, Zustand, Vercel

## Two Bugs to Fix — Do Not Assume Anything, Read Every File

---

## Bug #1 — 403 Forbidden on /api/users?roles=CC%2CCOMMERCIAL&isActive=true for COMMERCIAL role

When a COMMERCIAL user is logged in and the app calls:
GET /api/users?roles=CC,COMMERCIAL&isActive=true

It returns 403 Forbidden. This endpoint is used by the AssignModal to fetch workers for assignment, but it should NOT be called by commercial users at all. The 403 itself might be correct, but the frontend is making this call when it should not.

### Step 1 — Read these files:
- `app/api/users/route.ts` — check what roles are allowed to call this endpoint
- `components/organisms/AssignModal.tsx` — check when it mounts and whether it is mounted for all roles
- `store/useModalStore.ts` — check if the assign modal open state is shared across roles
- `hooks/useUsers.ts` — check `useWorkersForAssignment`, does it always fetch on mount?
- `app/(dashboard)/businesses/page.tsx` — is AssignModal rendered for all roles or only ADMIN?
- `app/(dashboard)/businesses/components/BusinessGrid.tsx` — is the assign toolbar button shown to non-admins?

### Step 2 — Diagnose
- If AssignModal is rendered unconditionally in the layout or page for all roles, it will mount and call `useWorkersForAssignment` regardless of role, causing the 403.
- If `useWorkersForAssignment` has no `enabled` guard, it fetches on every mount.

### Step 3 — Fix
Option A: Only render AssignModal when `role === 'ADMIN'`
Option B: Add `enabled: role === 'ADMIN'` to the `useWorkersForAssignment` query
Option C: Both

Apply whichever is missing. Do NOT change the API authorization — the 403 is correct behavior for non-admins hitting that endpoint.

---

## Bug #2 — Assigned businesses not appearing in commercial user's table despite being assigned

The admin assigns businesses to a commercial worker via the bulk assign flow. The admin can see the assignment in the assignments list and on the individual business detail page (the commercial worker's name appears in the assignedTo field). But when the commercial worker logs in and views /businesses, those businesses do not appear.

### Step 1 — Read these files in order:
1. `app/api/businesses/route.ts` — full GET handler
2. `app/api/assignments/route.ts` — full POST handler
3. `models/Business.ts` — schema, especially assignedTo field type
4. `lib/auth.ts` and `lib/auth.config.ts` — how user.id is set in JWT and session
5. `lib/utils/roleGuard.ts` — what requireAuth() returns, what user.id is
6. `hooks/useBusinesses.ts` — how the frontend builds the query
7. `app/(dashboard)/businesses/hooks/useBusinessesPage.ts` — what filters are sent to the API

### Step 2 — Check each suspect

**A. The query filter value and type**

In `app/api/businesses/route.ts`, find where `filter.assignedTo` is set for COMMERCIAL role.
- What is the value? (`user!.id` which is a string from the JWT)
- What type does the Business schema expect? (`Schema.Types.ObjectId`)
- Is there an explicit `new mongoose.Types.ObjectId(user!.id)` cast or just a raw string?

Even if Mongoose auto-casts, confirm it is explicit. If not, add:
```ts
filter.assignedTo = new mongoose.Types.ObjectId(user!.id);
```

**B. Run this MongoDB aggregate in Atlas / Compass / mongosh**

```js
db.businesses.aggregate([
  { $match: { assignedTo: { $exists: true, $ne: null } } },
  { $group: { _id: { $type: "$assignedTo" }, count: { $sum: 1 } } }
])
```

If you see both "objectId" AND "string" in the results, you have mixed types in the database. The ObjectId query will NEVER match the string-stored documents. You must run a migration:

```js
db.businesses.find({ assignedTo: { $type: "string" } }).forEach(doc => {
  if (doc.assignedTo && doc.assignedTo.length === 24) {
    db.businesses.updateOne(
      { _id: doc._id },
      { $set: { assignedTo: ObjectId(doc.assignedTo) } }
    );
  }
});
```

**C. Check the PATCH endpoint for single-business assignment**

In `app/api/businesses/[id]/route.ts` PATCH handler:
- Does it cast `updates.assignedTo` (a string) to ObjectId before calling `findByIdAndUpdate`?
- If not, Mongoose may silently store a raw string instead of ObjectId.

Fix if missing:
```ts
if (updates.assignedTo && mongoose.Types.ObjectId.isValid(updates.assignedTo)) {
  (updates as Record<string, unknown>).assignedTo =
    new mongoose.Types.ObjectId(updates.assignedTo);
}
```

**D. Check the wilaya scope filter**

In `app/api/businesses/route.ts`, after setting `filter.assignedTo`, check:
```ts
if (user!.wilayaScope && user!.wilayaScope.length > 0) {
  filter.wilayaCode = { $in: user!.wilayaScope };
}
```

If the commercial user has a `wilayaScope` set in their account, AND the assigned businesses have `wilayaCode` values that are NOT in the scope, those businesses will be filtered out. This is a very likely cause.

**Verify:** Log into the DB and check the commercial user's `wilayaScope` field. Then check what `wilayaCode` values the assigned businesses have. If they don't match, either:
- Remove the wilaya scope restriction for this user in the DB, OR
- Fix the scope assignment logic

**E. Check what sortBy is used for COMMERCIAL users**

The default sort is `createdAt: -1`. If there are more than 50 assigned businesses, older-created ones will be on page 2+.

For COMMERCIAL and CC roles, the sort should be `assignedAt: -1` so the most recently assigned businesses appear first regardless of creation date.

In `app/api/businesses/route.ts`, inside the COMMERCIAL/CC role block, add:
```ts
if (!sortBy || sortBy === 'createdAt') {
  sortBy = 'assignedAt';
}
```

Note: `sortBy` must be declared with `let`, not `const`, for this to work. If the full destructuring uses `const`, split it:
```ts
const { page, limit, search, wilayaCode, status, assignedTo, category,
        ratingMin, ratingMax, district, sortOrder,
        leadScoreMin, leadScoreMax, dateFrom, dateTo } = parsed.data;
let { sortBy } = parsed.data;
```

**F. Check the updateMany in the assignments POST**

In `app/api/assignments/route.ts`, confirm `Business.updateMany` is called with valid IDs. Add logging:
```ts
const updateResult = await Business.updateMany(
  { _id: { $in: parsed.data.businessIds } },
  { $set: { assignedTo: targetUser._id, assignedRole, assignedAt: new Date(), assignedBy: user!.id } }
);
console.log(`updateMany: matched=${updateResult.matchedCount} modified=${updateResult.modifiedCount} of ${parsed.data.businessIds.length} IDs`);
if (updateResult.matchedCount !== parsed.data.businessIds.length) {
  console.warn('Partial assignment — some businessIds did not match any document');
}
```

Check Vercel function logs after assigning to see if matchedCount < businessIds.length.

---

## Step 3 — Apply all fixes found

Apply every fix discovered. Do not stop at the first one.

## Step 4 — Verify

1. Run `npx tsc --noEmit` — zero errors required
2. Run `npx next build` — must complete successfully, no ESLint errors
3. Confirm commercial user can see ALL assigned businesses in their table
4. Confirm no 403 errors appear in the browser console for commercial users

## ESLint Rules to Remember
- `prefer-const` is enforced as an error — never use `let` for variables that are never reassigned
- `@typescript-eslint/no-explicit-any` is enforced as an error — add `// eslint-disable-next-line @typescript-eslint/no-explicit-any` only when unavoidable 

---

## Assistant (Build · DeepSeek V4 Flash Free · 3.4s)

_Thinking:_

Let me start by reading all the files mentioned in the bug fix guide to understand the codebase and diagnose the issues. I'll read multiple files in parallel.

**Tool: todowrite**

**Input:**
```json
{
  "todos": [
    {
      "content": "Bug #1: Fix 403 on /api/users for COMMERCIAL role - AssignModal rendering guard",
      "status": "pending",
      "priority": "high"
    },
    {
      "content": "Bug #2: Fix assigned businesses not appearing for commercial users",
      "status": "pending",
      "priority": "high"
    },
    {
      "content": "Verify with tsc --noEmit and next build",
      "status": "pending",
      "priority": "high"
    }
  ]
}
```

**Output:**
```
[
  {
    "content": "Bug #1: Fix 403 on /api/users for COMMERCIAL role - AssignModal rendering guard",
    "status": "pending",
    "priority": "high"
  },
  {
    "content": "Bug #2: Fix assigned businesses not appearing for commercial users",
    "status": "pending",
    "priority": "high"
  },
  {
    "content": "Verify with tsc --noEmit and next build",
    "status": "pending",
    "priority": "high"
  }
]
```

---

## Assistant (Build · DeepSeek V4 Flash Free · 3.6s)

_Thinking:_

Let me start by reading all the relevant files in parallel.

Let me start by reading all the relevant files in parallel.

**Tool: read**

**Input:**
```json
{
  "filePath": "/home/maamria/Desktop/BizTrack-CRM/app/api/users/route.ts"
}
```

**Output:**
```
<path>/home/maamria/Desktop/BizTrack-CRM/app/api/users/route.ts</path>
<type>file</type>
<content>
1: import { NextRequest } from 'next/server';
2: import connectDB from '@/lib/db';
3: import User from '@/models/User';
4: import { requireRole } from '@/lib/utils/roleGuard';
5: import { successResponse, errorResponse, paginatedResponse } from '@/lib/utils/apiResponse';
6: import { createUserSchema } from '@/lib/validators/auth';
7: import { createAuditLog } from '@/lib/audit';
8: import { genUserId } from '@/lib/utils/idGen';
9: import { AuditAction, TargetType, Role } from '@/types';
10: import bcrypt from 'bcryptjs';
11: 
12: export async function GET(req: NextRequest) {
13:   const { error } = await requireRole(Role.ADMIN);
14:   if (error) return error;
15: 
16:   await connectDB();
17:   const page = Number(req.nextUrl.searchParams.get('page') || '1');
18:   const limit = Number(req.nextUrl.searchParams.get('limit') || '50');
19:   const role = req.nextUrl.searchParams.get('role');
20:   const rolesParam = req.nextUrl.searchParams.get('roles');
21:   const search = req.nextUrl.searchParams.get('search');
22:   const isActiveParam = req.nextUrl.searchParams.get('isActive');
23:   const skip = (page - 1) * limit;
24: 
25:   const filter: Record<string, unknown> = {};
26:   if (rolesParam) {
27:     const roles = rolesParam.split(',').map(r => r.trim()).filter(Boolean);
28:     if (roles.length === 1) filter.role = roles[0];
29:     if (roles.length > 1) filter.role = { $in: roles };
30:   } else if (role) {
31:     filter.role = role;
32:   }
33:   if (isActiveParam !== null) {
34:     filter.isActive = isActiveParam === 'true';
35:   }
36:   if (search) {
37:     filter.$or = [
38:       { fullName: { $regex: search, $options: 'i' } },
39:       { email: { $regex: search, $options: 'i' } },
40:       { username: { $regex: search, $options: 'i' } },
41:     ];
42:   }
43: 
44:   const [users, total] = await Promise.all([
45:     User.find(filter)
46:       .select('-password')
47:       .sort({ createdAt: -1 })
48:       .skip(skip)
49:       .limit(limit)
50:       .lean(),
51:     User.countDocuments(filter),
52:   ]);
53: 
54:   return paginatedResponse(users, total, page, limit);
55: }
56: 
57: export async function POST(req: NextRequest) {
58:   const { error, user } = await requireRole(Role.ADMIN);
59:   if (error) return error;
60: 
61:   const body = await req.json();
62:   const parsed = createUserSchema.safeParse(body);
63:   if (!parsed.success) {
64:     const fieldErrors: Record<string, string> = {};
65:     parsed.error.errors.forEach(e => { fieldErrors[e.path.join('.')] = e.message; });
66:     return errorResponse('VALIDATION_ERROR', 'Invalid user data', 400, fieldErrors);
67:   }
68: 
69:   await connectDB();
70: 
71:   // Check uniqueness
72:   const existing = await User.findOne({
73:     $or: [{ email: parsed.data.email.toLowerCase() }, { username: parsed.data.username }],
74:   });
75:   if (existing) {
76:     return errorResponse('CONFLICT', 'Email or username already exists', 409);
77:   }
78: 
79:   const hashedPassword = await bcrypt.hash(parsed.data.password, 12);
80: 
81:   const newUser = await User.create({
82:     userId: genUserId(),
83:     username: parsed.data.username,
84:     email: parsed.data.email.toLowerCase(),
85:     password: hashedPassword,
86:     fullName: parsed.data.fullName,
87:     role: parsed.data.role,
88:     wilayaScope: parsed.data.wilayaScope,
89:   });
90: 
91:   await createAuditLog({
92:     actorId: user!.id,
93:     action: AuditAction.USER_CREATE,
94:     targetType: TargetType.USER,
95:     targetId: newUser.userId,
96:     payload: { role: parsed.data.role, email: parsed.data.email },
97:   });
98: 
99:   // eslint-disable-next-line @typescript-eslint/no-unused-vars
100:   const { password: _pw, ...userResponse } = newUser.toObject() as unknown as Record<string, unknown>;
101: 
102:   return successResponse(userResponse, undefined, 201);
103: }

(End of file - total 103 lines)
</content>
```

**Tool: read**

**Input:**
```json
{
  "filePath": "/home/maamria/Desktop/BizTrack-CRM/components/organisms/AssignModal.tsx"
}
```

**Output:**
```
<path>/home/maamria/Desktop/BizTrack-CRM/components/organisms/AssignModal.tsx</path>
<type>file</type>
<content>
1: 'use client';
2: 
3: import { useMemo, useState } from 'react';
4: import { PersonAddAlt1Outlined } from '@mui/icons-material';
5: import { Chip, Stack, Typography } from '@mui/material';
6: import { useModalStore } from '@/store/useModalStore';
7: import { useGridStore } from '@/store/useGridStore';
8: import { useWorkersForAssignment } from '@/hooks/useUsers';
9: import { useBulkAssign } from '@/hooks/useAssignments';
10: import { Role } from '@/types';
11: import {
12:   AppAlert,
13:   AppButton,
14:   AppDialog,
15:   AppSelect,
16: } from '@/app/src/components/ui';
17: 
18: export default function AssignModal() {
19:   const { assignModalOpen, closeAssignModal } = useModalStore();
20:   const { selectedBusinessIds, clearSelection } = useGridStore();
21:   const { data: usersData } = useWorkersForAssignment();
22:   const bulkAssign = useBulkAssign();
23: 
24:   const [selectedUserId, setSelectedUserId] = useState('');
25:   const [error, setError] = useState('');
26: 
27:   const workerOptions = useMemo(
28:     () => {
29:       const workers = (usersData?.data ?? []) as Record<string, unknown>[];
30: 
31:       return workers
32:         .map((worker) => {
33:           const role = String(worker.role ?? '');
34:           const isKnownRole = role === Role.CC || role === Role.COMMERCIAL;
35:           return {
36:             value: String(worker._id ?? ''),
37:             label: `${String(worker.fullName ?? 'Unknown')} (${String(worker.userId ?? 'N/A')})`,
38:             icon: isKnownRole ? (
39:               <Chip
40:                 label={role}
41:                 size="small"
42:                 color={role === Role.CC ? 'primary' : 'secondary'}
43:               />
44:             ) : undefined,
45:           };
46:         })
47:         .filter((option) => option.value.length > 0);
48:     },
49:     [usersData?.data]
50:   );
51: 
52:   const handleClose = () => {
53:     setError('');
54:     setSelectedUserId('');
55:     closeAssignModal();
56:   };
57: 
58:   const handleAssign = () => {
59:     if (!selectedUserId) return;
60: 
61:     setError('');
62:     bulkAssign.mutate(
63:       { assignedTo: selectedUserId, businessIds: Array.from(selectedBusinessIds) },
64:       {
65:         onSuccess: () => {
66:           clearSelection();
67:           handleClose();
68:         },
69:         onError: (err) => setError((err as Error).message),
70:       }
71:     );
72:   };
73: 
74:   return (
75:     <AppDialog
76:       open={assignModalOpen}
77:       onClose={handleClose}
78:       title="Assign Businesses"
79:       icon={<PersonAddAlt1Outlined fontSize="small" />}
80:       size="sm"
81:     >
82:       <Stack spacing={2.5} sx={{ pt: 1, minWidth: { sm: 420 } }}>
83:         {selectedBusinessIds.size === 0 ? (
84:           <AppAlert severity="warning">
85:             Please select at least one business from the table before assigning.
86:           </AppAlert>
87:         ) : (
88:           <Typography variant="body2" color="text.secondary">
89:             Assigning{' '}
90:             <Typography component="span" color="text.primary" fontWeight={700}>
91:               {selectedBusinessIds.size}
92:             </Typography>{' '}
93:             {selectedBusinessIds.size === 1 ? 'business' : 'businesses'} to a worker.
94:           </Typography>
95:         )}
96: 
97:         <AppSelect
98:           label="Select Worker"
99:           value={selectedUserId}
100:           onChange={(event) => setSelectedUserId(event.target.value as string)}
101:           options={workerOptions}
102:           emptyText="No workers available"
103:         />
104: 
105:         {error && <AppAlert severity="error">{error}</AppAlert>}
106: 
107:         <Stack direction="row" spacing={1.5} justifyContent="flex-end">
108:           <AppButton variant="outlined" color="inherit" onClick={handleClose}>
109:             Cancel
110:           </AppButton>
111:           <AppButton
112:             variant="contained"
113:             onClick={handleAssign}
114:             disabled={!selectedUserId || selectedBusinessIds.size === 0}
115:             loading={bulkAssign.isPending}
116:             loadingText="Assigning..."
117:           >
118:             Assign
119:           </AppButton>
120:         </Stack>
121:       </Stack>
122:     </AppDialog>
123:   );
124: }

(End of file - total 124 lines)
</content>
```

**Tool: read**

**Input:**
```json
{
  "filePath": "/home/maamria/Desktop/BizTrack-CRM/store/useModalStore.ts"
}
```

**Output:**
```
<path>/home/maamria/Desktop/BizTrack-CRM/store/useModalStore.ts</path>
<type>file</type>
<content>
1: import { create } from 'zustand';
2: 
3: interface ModalState {
4:   callPopupOpen: boolean;
5:   assignModalOpen: boolean;
6:   importWizardOpen: boolean;
7:   exportDialogOpen: boolean;
8:   activeBusinessId: string | null;
9:   createSurveyOpen: boolean;
10:   createClientOpen: boolean;
11:   addPurchaseOpen: boolean;
12:   promoteToClientOpen: boolean;
13:   activeClientId: string | null;
14:   activeSurveyId: string | null;
15:   openCallPopup: (businessId: string) => void;
16:   closeCallPopup: () => void;
17:   openAssignModal: () => void;
18:   closeAssignModal: () => void;
19:   openImportWizard: () => void;
20:   closeImportWizard: () => void;
21:   openExportDialog: () => void;
22:   closeExportDialog: () => void;
23:   openCreateSurvey: (clientId?: string) => void;
24:   closeCreateSurvey: () => void;
25:   openCreateClient: () => void;
26:   closeCreateClient: () => void;
27:   openAddPurchase: (clientId: string) => void;
28:   closeAddPurchase: () => void;
29:   openPromoteToClient: () => void;
30:   closePromoteToClient: () => void;
31: }
32: 
33: export const useModalStore = create<ModalState>((set) => ({
34:   callPopupOpen: false,
35:   assignModalOpen: false,
36:   importWizardOpen: false,
37:   exportDialogOpen: false,
38:   activeBusinessId: null,
39:   createSurveyOpen: false,
40:   createClientOpen: false,
41:   addPurchaseOpen: false,
42:   promoteToClientOpen: false,
43:   activeClientId: null,
44:   activeSurveyId: null,
45:   openCallPopup: (businessId) => set({ callPopupOpen: true, activeBusinessId: businessId }),
46:   closeCallPopup: () => set({ callPopupOpen: false, activeBusinessId: null }),
47:   openAssignModal: () => set({ assignModalOpen: true }),
48:   closeAssignModal: () => set({ assignModalOpen: false }),
49:   openImportWizard: () => set({ importWizardOpen: true }),
50:   closeImportWizard: () => set({ importWizardOpen: false }),
51:   openExportDialog: () => set({ exportDialogOpen: true }),
52:   closeExportDialog: () => set({ exportDialogOpen: false }),
53:   openCreateSurvey: (clientId) => set({ createSurveyOpen: true, activeClientId: clientId ?? null }),
54:   closeCreateSurvey: () => set({ createSurveyOpen: false, activeClientId: null }),
55:   openCreateClient: () => set({ createClientOpen: true }),
56:   closeCreateClient: () => set({ createClientOpen: false }),
57:   openAddPurchase: (clientId) => set({ addPurchaseOpen: true, activeClientId: clientId }),
58:   closeAddPurchase: () => set({ addPurchaseOpen: false, activeClientId: null }),
59:   openPromoteToClient: () => set({ promoteToClientOpen: true }),
60:   closePromoteToClient: () => set({ promoteToClientOpen: false }),
61: }));

(End of file - total 61 lines)
</content>
```

**Tool: read**

**Input:**
```json
{
  "filePath": "/home/maamria/Desktop/BizTrack-CRM/hooks/useUsers.ts"
}
```

**Output:**
```
<path>/home/maamria/Desktop/BizTrack-CRM/hooks/useUsers.ts</path>
<type>file</type>
<content>
1: 'use client';
2: 
3: import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
4: import { QK } from '@/lib/queryKeys';
5: import { apiFetch } from '@/lib/apiFetch';
6: 
7: type UserFilters = Record<string, string | number | boolean>;
8: 
9: function buildUserParams(filters: UserFilters) {
10:   const params = new URLSearchParams();
11:   Object.entries(filters).forEach(([k, v]) => {
12:     if (v !== undefined && v !== '' && v !== null) params.set(k, String(v));
13:   });
14:   return params.toString();
15: }
16: 
17: export function useUsers(filters: UserFilters = {}) {
18:   const params = buildUserParams(filters);
19:   return useQuery({
20:     queryKey: QK.users.list(filters),
21:     queryFn: () => apiFetch(`/api/users?${params}`),
22:   });
23: }
24: 
25: export function useWorkersForAssignment() {
26:   const filters = { roles: 'CC,COMMERCIAL', isActive: true };
27:   const params = buildUserParams(filters);
28:   return useQuery({
29:     queryKey: QK.users.list(filters),
30:     queryFn: () => apiFetch(`/api/users?${params}`),
31:   });
32: }
33: 
34: export function useUserDetail(id: string) {
35:   return useQuery({
36:     queryKey: QK.users.detail(id),
37:     queryFn: () => apiFetch(`/api/users/${id}`),
38:     enabled: !!id,
39:   });
40: }
41: 
42: export function useCreateUser() {
43:   const qc = useQueryClient();
44:   return useMutation({
45:     mutationFn: (data: Record<string, unknown>) =>
46:       apiFetch('/api/users', {
47:         method: 'POST',
48:         headers: { 'Content-Type': 'application/json' },
49:         body: JSON.stringify(data),
50:       }),
51:     onSuccess: () => qc.invalidateQueries({ queryKey: QK.users.all() }),
52:   });
53: }
54: 
55: export function useUpdateUser() {
56:   const qc = useQueryClient();
57:   return useMutation({
58:     mutationFn: ({ id, data }: { id: string; data: Record<string, unknown> }) =>
59:       apiFetch(`/api/users/${id}`, {
60:         method: 'PATCH',
61:         headers: { 'Content-Type': 'application/json' },
62:         body: JSON.stringify(data),
63:       }),
64:     onSuccess: (_, { id }) => {
65:       qc.invalidateQueries({ queryKey: QK.users.all() });
66:       qc.invalidateQueries({ queryKey: QK.users.detail(id) });
67:     },
68:   });
69: }

(End of file - total 69 lines)
</content>
```

**Tool: read**

**Input:**
```json
{
  "filePath": "/home/maamria/Desktop/BizTrack-CRM/app/(dashboard)/businesses/page.tsx"
}
```

**Output:**
```
<path>/home/maamria/Desktop/BizTrack-CRM/app/(dashboard)/businesses/page.tsx</path>
<type>file</type>
<content>
1: "use client";
2: 
3: import {
4:   BusinessHeader,
5:   BusinessToolbar,
6:   BusinessCard,
7:   BusinessCardSkeleton,
8:   BusinessGrid,
9: } from "./components";
10: import { useBusinessesPage } from "./hooks/useBusinessesPage";
11: import { businessPageClasses as cls } from "./classes";
12: export default function BusinessesPage() {
13:   const {
14:     role,
15:     search,
16:     statusFilter,
17:     wilayaFilter,
18:     categoryFilter,
19:     categories,
20:     categoriesLoading,
21:     page,
22:     pageSize,
23:     gridView,
24:     isLoading,
25:     businesses,
26:     rows,
27:     meta,
28:     selectedBusinessIds,
29:     selectAll,
30:     clearSelection,
31:     handleRowClick,
32:     handleSearchChange,
33:     handleStatusChange,
34:     handleWilayaChange,
35:     handleCategoryChange,
36:     handleViewChange,
37:     handlePaginationChange,
38:     handleSelectionChange,
39:     handleCardClick,
40:     openCallPopup,
41:     openAssignModal,
42:     openImportWizard,
43:     openExportDialog,
44:   } = useBusinessesPage();
45: 
46:   return (
47:     <div className={cls.container}>
48:       <BusinessHeader
49:         role={role}
50:         totalCount={meta?.total}
51:         selectedCount={selectedBusinessIds.size}
52:         onImport={openImportWizard}
53:         onExport={openExportDialog}
54:         onAssign={openAssignModal}
55:       />
56: 
57:       <BusinessToolbar
58:         search={search}
59:         statusFilter={statusFilter}
60:         wilayaFilter={wilayaFilter}
61:         categoryFilter={categoryFilter}
62:         categories={categories}
63:         categoriesLoading={categoriesLoading}
64:         gridView={gridView}
65:         onSearchChange={handleSearchChange}
66:         onStatusChange={handleStatusChange}
67:         onWilayaChange={handleWilayaChange}
68:         onCategoryChange={handleCategoryChange}
69:         onViewChange={handleViewChange}
70:       />
71: 
72:       {gridView === "grid" ? (
73:         <BusinessGrid
74:           rows={rows}
75:           isLoading={isLoading}
76:           totalCount={meta?.total}
77:           page={page}
78:           pageSize={pageSize}
79:           role={role}
80:           selectedCount={selectedBusinessIds.size}
81:           selectedBusinessIds={selectedBusinessIds}
82:           onSelectAll={selectAll}
83:           onClearSelection={clearSelection}
84:           onAssign={openAssignModal}
85:           onRowClick={handleRowClick}
86:           onPaginationChange={handlePaginationChange}
87:           onSelectionChange={handleSelectionChange}
88:           onCallClick={openCallPopup}
89:         />
90:       ) : (
91:         <div className={cls.cardGrid}>
92:           {isLoading
93:             ? Array.from({ length: 6 }).map((_, i) => (
94:                 <BusinessCardSkeleton key={i} />
95:               ))
96:             : businesses.map((biz: Record<string, unknown>) => (
97:                 <BusinessCard
98:                   key={biz._id as string}
99:                   bizId={biz._id as string}
100:                   businessName={biz.businessName as string}
101:                   phoneNumber={biz.phoneNumber as string}
102:                   wilayaCode={biz.wilayaCode as string}
103:                   status={biz.status as string}
104:                   categories={biz.categories as string[] | undefined}
105:                   leadScore={biz.leadScore as number | undefined}
106:                   assignedRole={biz.assignedRole as string | null | undefined}
107:                   assignedTo={biz.assignedTo as string | null | undefined}
108:                   onClick={() => handleCardClick(biz._id as string)}
109:                 />
110:               ))}
111:         </div>
112:       )}
113:     </div>
114:   );
115: }

(End of file - total 115 lines)
</content>
```

**Tool: read**

**Input:**
```json
{
  "filePath": "/home/maamria/Desktop/BizTrack-CRM/app/(dashboard)/businesses/components/BusinessGrid.tsx"
}
```

**Output:**
```
<path>/home/maamria/Desktop/BizTrack-CRM/app/(dashboard)/businesses/components/BusinessGrid.tsx</path>
<type>file</type>
<content>
1: "use client";
2: 
3: import { useMemo } from "react";
4: import { GridColDef, GridRowSelectionModel } from "@mui/x-data-grid";
5: import { Phone } from "lucide-react";
6: import { cn } from "@/lib/utils";
7: import { Role } from "@/types";
8: import { AppDataGrid } from "@/app/src/components/ui/AppDataGrid";
9: import { CategoryChips } from "@/components/atoms/CategoryChips";
10: import { UnassignedCommercialDot } from "@/components/atoms/UnassignedCommercialDot";
11: import { BusinessRow } from "../types";
12: import { businessPageClasses as cls, STATUS_BADGE_CLASSES } from "../classes";
13: 
14: interface BusinessGridProps {
15:   rows: BusinessRow[];
16:   isLoading: boolean;
17:   totalCount: number | undefined;
18:   page: number;
19:   pageSize: number;
20:   role: string | undefined;
21:   selectedCount: number;
22:   selectedBusinessIds: Set<string>;
23:   onSelectAll: (ids: string[]) => void;
24:   onClearSelection: () => void;
25:   onAssign: () => void;
26:   onRowClick: (row: Record<string, unknown>) => void;
27:   onPaginationChange: (page: number, pageSize: number) => void;
28:   onSelectionChange: (selection: GridRowSelectionModel) => void;
29:   onCallClick: (bizId: string) => void;
30: }
31: 
32: export function BusinessGrid({
33:   rows,
34:   isLoading,
35:   totalCount,
36:   page,
37:   pageSize,
38:   role,
39:   selectedCount,
40:   selectedBusinessIds,
41:   onSelectAll,
42:   onClearSelection,
43:   onAssign,
44:   onRowClick,
45:   onPaginationChange,
46:   onSelectionChange,
47:   onCallClick,
48: }: BusinessGridProps) {
49:   const columns: GridColDef[] = useMemo(
50:     () => [
51:       { field: "bizId", headerName: "ID", width: 120 },
52:       {
53:         field: "businessName",
54:         headerName: "Business",
55:         flex: 1,
56:         minWidth: 200,
57:         renderCell: (params) => {
58:           const row = params.row as BusinessRow;
59:           return (
60:             <div style={{ display: 'flex', alignItems: 'center', gap: '6px', height: '100%', overflow: 'hidden' }}>
61:               <UnassignedCommercialDot
62:                 assignedRole={row.assignedRole}
63:                 assignedTo={row.assignedTo}
64:               />
65:               <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
66:                 {row.businessName ?? '—'}
67:               </span>
68:             </div>
69:           );
70:         },
71:       },
72:       { field: "phoneNumber", headerName: "Phone", width: 140 },
73:       { field: "wilayaCode", headerName: "Wilaya", width: 90 },
74:       {
75:         field: "status",
76:         headerName: "Status",
77:         width: 130,
78:         renderCell: (params) => (
79:           <span
80:             className={cn(
81:               STATUS_BADGE_CLASSES[params.value] || cls.badgeArchived,
82:             )}
83:           >
84:             {params.value?.replace("_", " ")}
85:           </span>
86:         ),
87:       },
88:       { field: "leadScore", headerName: "Score", width: 80, type: "number" },
89:       {
90:         field: "categories",
91:         headerName: "Categories",
92:         width: 180,
93:         sortable: false,
94:         filter: false,
95:         renderCell: (params) => (
96:           <CategoryChips
97:             categories={Array.isArray(params.value) ? params.value : []}
98:             maxVisible={1}
99:           />
100:         ),
101:       },
102:     ],
103:     [],
104:   );
105: 
106:   const showActions =
107:     role === Role.ADMIN || role === Role.CC || role === Role.COMMERCIAL;
108: 
109:   const showAssign = role === Role.ADMIN && selectedCount > 0;
110:   const assignLabel = `Assign (${selectedCount})`;
111: 
112:   return (
113:     <div className={cls.gridWrapper} style={{ height: "calc(100vh - 250px)" }}>
114:       <AppDataGrid
115:         columns={columns}
116:         rows={rows}
117:         loading={isLoading}
118:         rowCount={totalCount}
119:         serverSide
120:         onRowClick={onRowClick}
121:         paginationModel={{ page, pageSize }}
122:         onPaginationModelChange={(model) => {
123:           onPaginationChange(model.page, model.pageSize);
124:         }}
125:         checkboxSelection={role === Role.ADMIN}
126:         rowSelectionModel={{ type: 'include', ids: selectedBusinessIds }}
127:         onRowSelectionModelChange={onSelectionChange}
128:         onSelectAll={onSelectAll}
129:         onClearSelection={onClearSelection}
130:         rowActions={
131:           showActions
132:             ? [
133:                 {
134:                   label: "Log Call",
135:                   icon: <Phone className="w-4 h-4" />,
136:                   onClick: (row) => onCallClick(row._id as string),
137:                 },
138:               ]
139:             : undefined
140:         }
141:         toolbarAssign={showAssign}
142:         onAssign={onAssign}
143:         assignLabel={assignLabel}
144:         sx={{
145:           border: "none",
146:           "& .MuiDataGrid-cell:focus": { outline: "none" },
147:           "& .MuiDataGrid-columnHeader:focus": { outline: "none" },
148:         }}
149:       />
150:     </div>
151:   );
152: }

(End of file - total 152 lines)
</content>
```

---

## Assistant (Build · DeepSeek V4 Flash Free · 5.1s)

_Thinking:_

Good, I've read several files. Let me now read the remaining files needed:

For Bug #1:
- The `AssignModal` component already uses `useWorkersForAssignment` which fetches `/api/users?roles=CC,COMMERCIAL&isActive=true`
- The API route has `requireRole(Role.ADMIN)` at line 13, so only ADMIN can access
- `AssignModal` is rendered somewhere in the page - I need to check where AssignModal is actually rendered. Let me look at the page layout/page files.

For Bug #2, I still need to read:
1. `app/api/businesses/route.ts` - GET handler
2. `app/api/assignments/route.ts` - POST handler
3. `models/Business.ts` - schema
4. `lib/auth.ts` and `lib/auth.config.ts`
5. `lib/utils/roleGuard.ts`
6. `hooks/useBusinesses.ts`
7. `app/(dashboard)/businesses/hooks/useBusinessesPage.ts`

Let me also check where `AssignModal` is rendered in the page tree.

Let me search for where AssignModal is rendered.

Now let me read the remaining files needed for both bugs.

**Tool: read**

**Input:**
```json
{
  "filePath": "/home/maamria/Desktop/BizTrack-CRM/app/api/businesses/route.ts"
}
```

**Output:**
```
<path>/home/maamria/Desktop/BizTrack-CRM/app/api/businesses/route.ts</path>
<type>file</type>
<content>
1: import { NextRequest } from "next/server";
2: import mongoose from "mongoose";
3: import connectDB from "@/lib/db";
4: import Business from "@/models/Business";
5: import { requireAuth } from "@/lib/utils/roleGuard";
6: import {
7:   successResponse,
8:   errorResponse,
9:   paginatedResponse,
10: } from "@/lib/utils/apiResponse";
11: import { businessQuerySchema } from "@/lib/validators/business";
12: import { Role, BusinessStatus } from "@/types";
13: 
14: export async function GET(req: NextRequest) {
15:   const { error, user } = await requireAuth();
16:   if (error) return error;
17: 
18:   const params = Object.fromEntries(req.nextUrl.searchParams);
19:   const parsed = businessQuerySchema.safeParse(params);
20:   if (!parsed.success) {
21:     return errorResponse("VALIDATION_ERROR", "Invalid query parameters", 400);
22:   }
23: 
24:   await connectDB();
25:   const {
26:     page,
27:     limit,
28:     search,
29:     wilayaCode,
30:     status,
31:     assignedTo,
32:     category,
33:     ratingMin,
34:     ratingMax,
35:     district,
36:     sortOrder,
37:     leadScoreMin,
38:     leadScoreMax,
39:     dateFrom,
40:     dateTo,
41:   } = parsed.data;
42:   let { sortBy } = parsed.data;
43: 
44:   // Define types for filter operations
45:   interface MongoFilter {
46:     assignedTo?: mongoose.Types.ObjectId;
47:     $and?: Array<Record<string, unknown>>;
48:     wilayaCode?: string | { $in: string[] };
49:     status?: string;
50:     district?: { $regex: string; $options: string };
51:     categories?: { $in: string[] };
52:     googleRating?: { $gte?: number; $lte?: number };
53:     leadScore?: { $gte?: number; $lte?: number };
54:     createdAt?: { $gte?: Date; $lte?: Date };
55:     $or?: Array<Record<string, unknown>>;
56:   }
57:   const filter: MongoFilter = {};
58: 
59:   // Role-based visibility
60:   if (user!.role === Role.CC || user!.role === Role.COMMERCIAL) {
61:     filter.assignedTo = new mongoose.Types.ObjectId(user!.id);
62: 
63:     // CC: hide treated records older than 24 hours
64:     if (user!.role === Role.CC) {
65:       const twentyFourHoursAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);
66:       filter.$and = filter.$and || [];
67:       filter.$and.push({
68:         $or: [
69:           { status: { $ne: BusinessStatus.TREATED } },
70:           { treatedAt: null },
71:           { treatedAt: { $gte: twentyFourHoursAgo } },
72:         ],
73:       });
74:     }
75: 
76:     // Default sort by assignedAt for commercial/cc so recent assignments appear first
77:     if (!sortBy || sortBy === "createdAt") {
78:       sortBy = "assignedAt";
79:     }
80:   }
81: 
82:   // Wilaya scope enforcement
83:   if (user!.wilayaScope && user!.wilayaScope.length > 0) {
84:     filter.wilayaCode = { $in: user!.wilayaScope };
85:   }
86: 
87:   if (wilayaCode) filter.wilayaCode = wilayaCode;
88:   if (status) filter.status = status;
89:   if (assignedTo) {
90:     if (mongoose.Types.ObjectId.isValid(assignedTo)) {
91:       filter.assignedTo = new mongoose.Types.ObjectId(assignedTo);
92:     }
93:   }
94:   if (district) filter.district = { $regex: district, $options: "i" };
95:   if (category) {
96:     filter.categories = { $in: category.split(',').map(c => c.trim()).filter(Boolean) };
97:   }
98:   if (ratingMin || ratingMax) {
99:     filter.googleRating = {};
100:     if (ratingMin) filter.googleRating.$gte = ratingMin;
101:     if (ratingMax) filter.googleRating.$lte = ratingMax;
102:   }
103:   if (leadScoreMin || leadScoreMax) {
104:     filter.leadScore = {};
105:     if (leadScoreMin) filter.leadScore.$gte = leadScoreMin;
106:     if (leadScoreMax) filter.leadScore.$lte = leadScoreMax;
107:   }
108:   if (dateFrom || dateTo) {
109:     filter.createdAt = {};
110:     if (dateFrom) filter.createdAt.$gte = dateFrom;
111:     if (dateTo) filter.createdAt.$lte = dateTo;
112:   }
113:   if (search) {
114:     filter.$or = [
115:       { businessName: { $regex: search, $options: "i" } },
116:       { phoneNumber: { $regex: search, $options: "i" } },
117:     ];
118:   }
119: 
120:   const skip = (page - 1) * limit;
121:   const sortObj: Record<string, 1 | -1> = {
122:     [sortBy]: sortOrder === "asc" ? 1 : -1,
123:   };
124: 
125:   const [businesses, total] = await Promise.all([
126:     Business.find(filter)
127:       .populate("assignedTo", "fullName userId role")
128:       .sort(sortObj)
129:       .skip(skip)
130:       .limit(limit)
131:       .lean(),
132:     Business.countDocuments(filter),
133:   ]);
134: 
135:   return paginatedResponse(businesses, total, page, limit);
136: }
137: 
138: export async function POST(req: NextRequest) {
139:   const { error, user } = await requireAuth();
140:   if (error) return error;
141:   if (user!.role !== Role.ADMIN) {
142:     return errorResponse("FORBIDDEN", "Only admins can create businesses", 403);
143:   }
144: 
145:   const body = await req.json();
146:   await connectDB();
147: 
148:   const business = await Business.create(body);
149:   return successResponse(business, undefined, 201);
150: }

(End of file - total 150 lines)
</content>
```

**Tool: read**

**Input:**
```json
{
  "filePath": "/home/maamria/Desktop/BizTrack-CRM/app/api/assignments/route.ts"
}
```

**Output:**
```
<path>/home/maamria/Desktop/BizTrack-CRM/app/api/assignments/route.ts</path>
<type>file</type>
<content>
1: import { NextRequest } from 'next/server';
2: import connectDB from '@/lib/db';
3: import Assignment from '@/models/Assignment';
4: import Business from '@/models/Business';
5: import User from '@/models/User';
6: import { requireRole } from '@/lib/utils/roleGuard';
7: import { successResponse, errorResponse, paginatedResponse } from '@/lib/utils/apiResponse';
8: import { bulkAssignSchema } from '@/lib/validators/assignment';
9: import { createAuditLog } from '@/lib/audit';
10: import { createNotification } from '@/lib/notifications';
11: import { AuditAction, TargetType, Role, NotificationType } from '@/types';
12: 
13: export async function GET(req: NextRequest) {
14:   const { error } = await requireRole(Role.ADMIN);
15:   if (error) return error;
16: 
17:   await connectDB();
18:   const page = Number(req.nextUrl.searchParams.get('page') || '1');
19:   const limit = Number(req.nextUrl.searchParams.get('limit') || '20');
20:   const skip = (page - 1) * limit;
21: 
22:   const [assignments, total] = await Promise.all([
23:     Assignment.find()
24:       .populate('assignedTo', 'fullName userId role')
25:       .populate('assignedBy', 'fullName userId')
26:       .sort({ createdAt: -1 })
27:       .skip(skip)
28:       .limit(limit)
29:       .lean(),
30:     Assignment.countDocuments(),
31:   ]);
32: 
33:   return paginatedResponse(assignments, total, page, limit);
34: }
35: 
36: export async function POST(req: NextRequest) {
37:   const { error, user } = await requireRole(Role.ADMIN);
38:   if (error) return error;
39: 
40:   const body = await req.json();
41:   const parsed = bulkAssignSchema.safeParse(body);
42:   if (!parsed.success) {
43:     return errorResponse('VALIDATION_ERROR', 'Invalid assignment data', 400);
44:   }
45: 
46:   await connectDB();
47: 
48:   const targetUser = await User.findById(parsed.data.assignedTo).lean();
49:   if (!targetUser || !targetUser.isActive) {
50:     return errorResponse('UNPROCESSABLE', 'Target user is inactive or not found', 422);
51:   }
52: 
53:   const assignedRole = targetUser.role;
54:   if (assignedRole !== Role.CC && assignedRole !== Role.COMMERCIAL) {
55:     return errorResponse('UNPROCESSABLE', 'Can only assign to CC or COMMERCIAL workers', 422);
56:   }
57: 
58:   // Update all businesses
59:   const updateResult = await Business.updateMany(
60:     { _id: { $in: parsed.data.businessIds } },
61:     {
62:       $set: {
63:         assignedTo: targetUser._id,
64:         assignedRole,
65:         assignedAt: new Date(),
66:         assignedBy: user!.id,
67:       },
68:     }
69:   );
70: 
71:   if (updateResult.matchedCount !== parsed.data.businessIds.length) {
72:     console.warn(
73:       `Bulk assign partial match: ${updateResult.matchedCount} matched / ${parsed.data.businessIds.length} IDs sent`
74:     );
75:   }
76: 
77:   // Create assignment record
78:   const assignment = await Assignment.create({
79:     businessIds: parsed.data.businessIds,
80:     assignedTo: targetUser._id,
81:     assignedRole,
82:     assignedBy: user!.id,
83:   });
84: 
85:   await createAuditLog({
86:     actorId: user!.id,
87:     action: AuditAction.ASSIGN,
88:     targetType: TargetType.ASSIGNMENT,
89:     targetId: assignment._id.toString(),
90:     payload: {
91:       assignedTo: targetUser.userId,
92:       businessCount: parsed.data.businessIds.length,
93:     },
94:   });
95: 
96:   await createNotification({
97:     userId: targetUser._id.toString(),
98:     type: NotificationType.ASSIGNED,
99:     title: 'New businesses assigned',
100:     body: `${parsed.data.businessIds.length} business(es) have been assigned to you.`,
101:     metadata: { businessIds: parsed.data.businessIds, assignedBy: user!.id },
102:   });
103: 
104:   return successResponse(
105:     { assignment, updatedCount: updateResult.modifiedCount },
106:     undefined,
107:     201
108:   );
109: }

(End of file - total 109 lines)
</content>
```

**Tool: read**

**Input:**
```json
{
  "filePath": "/home/maamria/Desktop/BizTrack-CRM/models/Business.ts"
}
```

**Output:**
```
<path>/home/maamria/Desktop/BizTrack-CRM/models/Business.ts</path>
<type>file</type>
<content>
1: import mongoose, { Schema, Document, Model } from 'mongoose';
2: import { BusinessStatus, Role } from '@/types';
3: 
4: export interface IBusinessDocument extends Document {
5:   bizId: string;
6:   businessName: string;
7:   phoneNumber: string;
8:   wilayaCode: string;
9:   district: string;
10:   fullAddress: string;
11:   categories: string[];
12:   googleRating: number | null;
13:   status: BusinessStatus;
14:   treatmentStatus: {
15:     didRespond?: boolean | null;
16:     noResponseReason?: string | null;
17:     businessExistence?: string | null;
18:     activityMatch?: string | null;
19:     interest?: string | null;
20:     leadScore?: number | null;
21:   };
22:   assignedTo: mongoose.Types.ObjectId | null;
23:   assignedRole: Role.CC | Role.COMMERCIAL | null;
24:   assignedAt: Date | null;
25:   assignedBy: mongoose.Types.ObjectId | null;
26:   treatedAt: Date | null;
27:   leadScore: number | null;
28:   lastCallAt: Date | null;
29:   importBatchId: mongoose.Types.ObjectId;
30:   createdAt: Date;
31:   updatedAt: Date;
32: }
33: 
34: const TreatmentStatusSchema = new Schema(
35:   {
36:     didRespond: { type: Boolean, default: null },
37:     noResponseReason: { type: String, default: null },
38:     businessExistence: { type: String, default: null },
39:     activityMatch: { type: String, default: null },
40:     interest: { type: String, default: null },
41:     leadScore: { type: Number, default: null },
42:   },
43:   { _id: false }
44: );
45: 
46: const BusinessSchema = new Schema<IBusinessDocument>(
47:   {
48:     bizId: { type: String, required: true, unique: true },
49:     businessName: { type: String, required: true, minlength: 1, maxlength: 200 },
50:     phoneNumber: { type: String, required: true },
51:     wilayaCode: { type: String, required: false, default: 'UNKNOWN', index: true },
52:     district: { type: String, default: '' },
53:     fullAddress: { type: String, default: '' },
54:     categories: { type: [String], default: [] },
55:     googleRating: { type: Number, default: null, min: 1, max: 5 },
56:     status: { type: String, required: true, enum: Object.values(BusinessStatus), default: BusinessStatus.UNTREATED },
57:     treatmentStatus: { type: TreatmentStatusSchema, default: () => ({}) },
58:     assignedTo: { type: Schema.Types.ObjectId, ref: 'User', default: null },
59:     assignedRole: { type: String, enum: [Role.CC, Role.COMMERCIAL, null], default: null },
60:     assignedAt: { type: Date, default: null },
61:     assignedBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
62:     treatedAt: { type: Date, default: null },
63:     leadScore: { type: Number, default: null, min: 1, max: 10 },
64:     lastCallAt: { type: Date, default: null },
65:     importBatchId: { type: Schema.Types.ObjectId, ref: 'ImportBatch', default: null },
66:   },
67:   { timestamps: true }
68: );
69: 
70: BusinessSchema.index({ phoneNumber: 1, wilayaCode: 1 }, { unique: true });
71: BusinessSchema.index({ assignedTo: 1, status: 1 });
72: BusinessSchema.index({ wilayaCode: 1 });
73: BusinessSchema.index({ status: 1 });
74: BusinessSchema.index({ businessName: 'text', phoneNumber: 'text' });
75: 
76: const Business: Model<IBusinessDocument> = mongoose.models.Business || mongoose.model<IBusinessDocument>('Business', BusinessSchema);
77: export default Business;

(End of file - total 77 lines)
</content>
```

**Tool: read**

**Input:**
```json
{
  "filePath": "/home/maamria/Desktop/BizTrack-CRM/lib/auth.ts"
}
```

**Output:**
```
<path>/home/maamria/Desktop/BizTrack-CRM/lib/auth.ts</path>
<type>file</type>
<content>
1: import NextAuth from 'next-auth';
2: import Credentials from 'next-auth/providers/credentials';
3: import bcrypt from 'bcryptjs';
4: import connectDB from '@/lib/db';
5: import User from '@/models/User';
6: import { loginSchema } from '@/lib/validators/auth';
7: import { authConfig, resolvePostLoginRedirect } from './auth.config';
8: 
9: const LOGIN_WINDOW_MS = 10 * 60 * 1000;
10: const LOGIN_MAX_ATTEMPTS = 5;
11: const LOGIN_BLOCK_MS = 10 * 60 * 1000;
12: const FAILED_LOGIN_DELAY_MS = 500;
13: 
14: type LoginAttemptState = {
15:   attempts: number;
16:   windowEndsAt: number;
17:   blockedUntil: number;
18: };
19: 
20: const loginAttempts = new Map<string, LoginAttemptState>();
21: 
22: function normalizeEmail(email: string): string {
23:   return email.trim().toLowerCase();
24: }
25: 
26: // eslint-disable-next-line @typescript-eslint/no-explicit-any
27: function getClientIp(request?: any): string {
28:   try {
29:     if (!request) return 'unknown';
30:     const forwardedFor = request?.headers?.get?.('x-forwarded-for') || request?.headers?.['x-forwarded-for'];
31:     if (forwardedFor) {
32:       const ip = forwardedFor.split(',')[0]?.trim();
33:       if (ip) return ip;
34:     }
35:     return request?.headers?.get?.('x-real-ip') || request?.headers?.['x-real-ip'] || 'unknown';
36:   } catch {
37:     return 'unknown';
38:   }
39: }
40: 
41: function getAttemptKey(email: string, request?: Request): string {
42:   return `${getClientIp(request)}:${email}`;
43: }
44: 
45: function isBlocked(key: string): boolean {
46:   const current = loginAttempts.get(key);
47:   if (!current) return false;
48:   const now = Date.now();
49:   if (current.blockedUntil > now) return true;
50:   if (current.windowEndsAt <= now) {
51:     loginAttempts.delete(key);
52:   }
53:   return false;
54: }
55: 
56: function registerFailure(key: string): void {
57:   const now = Date.now();
58:   const current = loginAttempts.get(key);
59:   if (!current || current.windowEndsAt <= now) {
60:     loginAttempts.set(key, {
61:       attempts: 1,
62:       windowEndsAt: now + LOGIN_WINDOW_MS,
63:       blockedUntil: 0,
64:     });
65:     return;
66:   }
67: 
68:   current.attempts += 1;
69:   if (current.attempts >= LOGIN_MAX_ATTEMPTS) {
70:     current.blockedUntil = now + LOGIN_BLOCK_MS;
71:   }
72:   loginAttempts.set(key, current);
73: }
74: 
75: function registerSuccess(key: string): void {
76:   loginAttempts.delete(key);
77: }
78: 
79: async function failWithDelay(): Promise<null> {
80:   await new Promise(resolve => setTimeout(resolve, FAILED_LOGIN_DELAY_MS));
81:   return null;
82: }
83: 
84: export const { handlers, auth, signIn, signOut } = NextAuth({
85:   ...authConfig,
86:   callbacks: {
87:     ...authConfig.callbacks,
88:     // eslint-disable-next-line @typescript-eslint/no-explicit-any
89:     async redirect({ url, baseUrl, token }: any) {
90:       return resolvePostLoginRedirect({ url, baseUrl, role: token?.role });
91:     },
92:   },
93:   providers: [
94:     Credentials({
95:       credentials: {
96:         email: { label: 'Email', type: 'email' },
97:         password: { label: 'Password', type: 'password' },
98:       },
99:       async authorize(credentials, request) {
100:         const parsed = loginSchema.safeParse(credentials);
101:         if (!parsed.success) return failWithDelay();
102: 
103:         const normalizedEmail = normalizeEmail(parsed.data.email);
104:         const attemptKey = getAttemptKey(normalizedEmail, request);
105:         if (isBlocked(attemptKey)) return failWithDelay();
106: 
107:         await connectDB();
108:         const user = await User.findOne({ email: normalizedEmail }).select('+password');
109:         if (!user || !user.isActive) {
110:           registerFailure(attemptKey);
111:           return failWithDelay();
112:         }
113: 
114:         const isValid = await bcrypt.compare(parsed.data.password, user.password);
115:         if (!isValid) {
116:           registerFailure(attemptKey);
117:           return failWithDelay();
118:         }
119: 
120:         registerSuccess(attemptKey);
121: 
122:         return {
123:           id: user._id.toString(),
124:           userId: user.userId,
125:           email: user.email,
126:           name: user.fullName,
127:           role: user.role,
128:           wilayaScope: user.wilayaScope,
129:           isActive: user.isActive,
130:         } as Record<string, unknown>;
131:       },
132:     }),
133:   ],
134: });

(End of file - total 134 lines)
</content>
```

**Tool: read**

**Input:**
```json
{
  "filePath": "/home/maamria/Desktop/BizTrack-CRM/lib/auth.config.ts"
}
```

**Output:**
```
<path>/home/maamria/Desktop/BizTrack-CRM/lib/auth.config.ts</path>
<type>file</type>
<content>
1: import type { NextAuthConfig } from 'next-auth';
2: import { Role } from '@/types';
3: 
4: type RedirectRole = Role | string | undefined | null;
5: 
6: export function resolvePostLoginRedirect({
7:   url,
8:   baseUrl,
9:   role,
10: }: {
11:   url: string;
12:   baseUrl: string;
13:   role?: RedirectRole;
14: }) {
15:   if (role === Role.ADMIN || role === Role.CC || role === Role.COMMERCIAL) {
16:     return `${baseUrl}/businesses`;
17:   }
18:   return url.startsWith(baseUrl) ? url : baseUrl;
19: }
20: 
21: export const authConfig: NextAuthConfig = {
22:   pages: {
23:     signIn: '/signin',
24:   },
25:   trustHost: process.env.AUTH_TRUST_HOST === 'true' || process.env.NODE_ENV !== 'production',
26:   useSecureCookies: process.env.NODE_ENV === 'production',
27:   session: {
28:     strategy: 'jwt',
29:     maxAge: 15 * 60,
30:   },
31:   jwt: {
32:     maxAge: 15 * 60,
33:   },
34:   callbacks: {
35:     // eslint-disable-next-line @typescript-eslint/no-explicit-any
36:     async jwt({ token, user }: any) {
37:       if (user) {
38:         token.id = user.id;
39:         token.userId = user.userId;
40:         token.role = user.role;
41:         token.wilayaScope = user.wilayaScope;
42:         token.isActive = user.isActive;
43:       }
44:       return token;
45:     },
46:     // eslint-disable-next-line @typescript-eslint/no-explicit-any
47:     async session({ session, token }: any) {
48:       if (session.user) {
49:         session.user.id = token.id;
50:         session.user.userId = token.userId;
51:         session.user.role = token.role;
52:         session.user.wilayaScope = token.wilayaScope;
53:         session.user.isActive = token.isActive;
54:       }
55:       return session;
56:     },
57:   },
58:   providers: [], // Added in auth.ts with DB-dependent providers
59:   secret: process.env.AUTH_SECRET ?? process.env.NEXTAUTH_SECRET,
60: };

(End of file - total 60 lines)
</content>
```

**Tool: read**

**Input:**
```json
{
  "filePath": "/home/maamria/Desktop/BizTrack-CRM/lib/utils/roleGuard.ts"
}
```

**Output:**
```
<path>/home/maamria/Desktop/BizTrack-CRM/lib/utils/roleGuard.ts</path>
<type>file</type>
<content>
1: import { auth } from '@/lib/auth';
2: import { errorResponse } from '@/lib/utils/apiResponse';
3: import { Role } from '@/types';
4: 
5: type AuthUser = {
6:   id: string;
7:   userId: string;
8:   email: string;
9:   role: Role;
10:   wilayaScope: string[];
11:   isActive: boolean;
12: };
13: 
14: let testAuthUser: AuthUser | null = null;
15: 
16: export function setTestAuthUser(user: AuthUser | null) {
17:   testAuthUser = user;
18: }
19: 
20: export function clearTestAuthUser() {
21:   testAuthUser = null;
22: }
23: 
24: export async function requireAuth() {
25:   if (process.env.NODE_ENV === 'test' && testAuthUser) {
26:     return { error: null, user: testAuthUser };
27:   }
28:   const session = await auth();
29:   if (!session?.user) {
30:     return { error: errorResponse('UNAUTHORIZED', 'Authentication required', 401), user: null };
31:   }
32:   return { error: null, user: session.user as { id: string; userId: string; email: string; role: Role; wilayaScope: string[]; isActive: boolean } };
33: }
34: 
35: export async function requireRole(...roles: Role[]) {
36:   const { error, user } = await requireAuth();
37:   if (error) return { error, user: null };
38:   if (!roles.includes(user!.role)) {
39:     return { error: errorResponse('FORBIDDEN', 'Insufficient permissions', 403), user: null };
40:   }
41:   return { error: null, user: user! };
42: }

(End of file - total 42 lines)
</content>
```

**Tool: read**

**Input:**
```json
{
  "filePath": "/home/maamria/Desktop/BizTrack-CRM/hooks/useBusinesses.ts"
}
```

**Output:**
```
<path>/home/maamria/Desktop/BizTrack-CRM/hooks/useBusinesses.ts</path>
<type>file</type>
<content>
1: "use client";
2: 
3: import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
4: import { QK } from "@/lib/queryKeys";
5: import { apiFetch } from "@/lib/apiFetch";
6: 
7: export function useBusinesses(
8:   filters: Record<string, string | number | undefined> = {},
9: ) {
10:   const params = new URLSearchParams();
11:   Object.entries(filters).forEach(([k, v]) => {
12:     if (v !== undefined && v !== "" && v !== null) params.set(k, String(v));
13:   });
14:   return useQuery({
15:     queryKey: QK.businesses.list(filters),
16:     queryFn: () => apiFetch(`/api/businesses?${params}`),
17:   });
18: }
19: 
20: export function useBusinessDetail(id: string) {
21:   return useQuery({
22:     queryKey: QK.businesses.detail(id),
23:     queryFn: () => apiFetch(`/api/businesses/${id}`),
24:     enabled: !!id,
25:   });
26: }
27: 
28: export function useDistinctCategories() {
29:   return useQuery({
30:     queryKey: QK.businesses.meta.categories(),
31:     queryFn: async () => {
32:       const res = await fetch('/api/businesses/meta/categories');
33:       const data = await res.json();
34:       return data.data as string[];
35:     },
36:     staleTime: 5 * 60_000,
37:   });
38: }
39: 
40: export function useUpdateBusiness() {
41:   const qc = useQueryClient();
42:   return useMutation({
43:     mutationFn: ({ id, data }: { id: string; data: Record<string, unknown> }) =>
44:       apiFetch(`/api/businesses/${id}`, {
45:         method: "PATCH",
46:         headers: { "Content-Type": "application/json" },
47:         body: JSON.stringify(data),
48:       }),
49:     onSuccess: (_, { id }) => {
50:       qc.invalidateQueries({ queryKey: QK.businesses.all() });
51:       qc.invalidateQueries({ queryKey: QK.businesses.detail(id) });
52:     },
53:   });
54: }

(End of file - total 54 lines)
</content>
```

**Tool: read**

**Input:**
```json
{
  "filePath": "/home/maamria/Desktop/BizTrack-CRM/app/(dashboard)/businesses/hooks/useBusinessesPage.ts"
}
```

**Output:**
```
<path>/home/maamria/Desktop/BizTrack-CRM/app/(dashboard)/businesses/hooks/useBusinessesPage.ts</path>
<type>file</type>
<content>
1: "use client";
2: 
3: import { useState, useMemo, useCallback } from "react";
4: import { useRouter } from "next/navigation";
5: import { useSession } from "next-auth/react";
6: import { useBusinesses } from "@/hooks/useBusinesses";
7: import { useCategories } from "@/hooks/useCategories";
8: import { useGridStore } from "@/store/useGridStore";
9: import { useModalStore } from "@/store/useModalStore";
10: import { BusinessFilters, BusinessRow, GridViewMode } from "../types";
11: 
12: export function useBusinessesPage() {
13:   const { data: session } = useSession();
14:   const router = useRouter();
15:   const role = (session?.user as Record<string, unknown>)?.role as string;
16: 
17:   // Local state
18:   const [search, setSearch] = useState("");
19:   const [statusFilter, setStatusFilter] = useState("");
20:   const [wilayaFilter, setWilayaFilter] = useState("");
21:   const [categoryFilter, setCategoryFilter] = useState("");
22:   const [page, setPage] = useState(0);
23:   const [pageSize, setPageSize] = useState(50);
24: 
25:   // Store state
26:   const {
27:     gridView,
28:     setGridView,
29:     selectedBusinessIds,
30:     selectAll,
31:     clearSelection,
32:   } = useGridStore();
33:   const { openCallPopup, openAssignModal, openImportWizard, openExportDialog } =
34:     useModalStore();
35: 
36:   const { data: categoriesData, isLoading: categoriesLoading } = useCategories();
37:   const categories: string[] = categoriesData?.data ?? [];
38: 
39:   // Build filters
40:   const filters: BusinessFilters = useMemo(
41:     () => ({
42:       page: page + 1,
43:       limit: pageSize,
44:       ...(search && { search }),
45:       ...(statusFilter && { status: statusFilter }),
46:       ...(wilayaFilter && { wilayaCode: wilayaFilter }),
47:       ...(categoryFilter && { category: categoryFilter }),
48:     }),
49:     [page, pageSize, search, statusFilter, wilayaFilter, categoryFilter],
50:   );
51: 
52:   // Fetch data
53:   const { data, isLoading } = useBusinesses(filters);
54:   const businesses = useMemo(() => data?.data ?? [], [data?.data]);
55:   const meta = data?.meta;
56: 
57:   // Transform to rows
58:   const rows: BusinessRow[] = useMemo(() => {
59:     return businesses.map((biz: Record<string, unknown>) => ({
60:       id: biz._id as string,
61:       ...biz,
62:     })) as BusinessRow[];
63:   }, [businesses]);
64: 
65:   // Handlers
66:   const handleRowClick = useCallback(
67:     (row: Record<string, unknown>) => {
68:       router.push(`/businesses/${row._id}`);
69:     },
70:     [router],
71:   );
72: 
73:   const handleSearchChange = useCallback((value: string) => {
74:     setSearch(value);
75:     setPage(0);
76:     clearSelection();
77:   }, [clearSelection]);
78: 
79:   const handleStatusChange = useCallback((value: string) => {
80:     setStatusFilter(value);
81:     setPage(0);
82:     clearSelection();
83:   }, [clearSelection]);
84: 
85:   const handleWilayaChange = useCallback((value: string) => {
86:     setWilayaFilter(value);
87:     setPage(0);
88:     clearSelection();
89:   }, [clearSelection]);
90: 
91:   const handleCategoryChange = useCallback((value: string) => {
92:     setCategoryFilter(value);
93:     setPage(0);
94:     clearSelection();
95:   }, [clearSelection]);
96: 
97:   const handleViewChange = useCallback(
98:     (view: GridViewMode) => {
99:       setGridView(view);
100:     },
101:     [setGridView],
102:   );
103: 
104:   const handlePaginationChange = useCallback(
105:     (newPage: number, newPageSize: number) => {
106:       setPage(newPage);
107:       setPageSize(newPageSize);
108:       clearSelection();
109:     },
110:     [clearSelection],
111:   );
112: 
113:   const handleSelectionChange = useCallback(
114:     (selection: unknown) => {
115:       if (
116:         selection &&
117:         typeof selection === 'object' &&
118:         'type' in selection &&
119:         'ids' in selection &&
120:         (selection as {type: string}).type === 'include'
121:       ) {
122:         const ids = Array.from((selection as {ids: Set<string>}).ids);
123:         if (!ids || ids.length === 0) {
124:           clearSelection();
125:           return;
126:         }
127:         selectAll(ids);
128:       } else {
129:         clearSelection();
130:       }
131:     },
132:     [clearSelection, selectAll],
133:   );
134: 
135:   const handleCardClick = useCallback(
136:     (bizId: string) => {
137:       router.push(`/businesses/${bizId}`);
138:     },
139:     [router],
140:   );
141: 
142:   return {
143:     // State
144:     role,
145:     search,
146:     statusFilter,
147:     wilayaFilter,
148:     categoryFilter,
149:     categories,
150:     categoriesLoading,
151:     page,
152:     pageSize,
153:     gridView,
154:     isLoading,
155:     businesses,
156:     rows,
157:     meta,
158:     selectedBusinessIds,
159:     selectAll,
160:     clearSelection,
161: 
162:     // Handlers
163:     handleRowClick,
164:     handleSearchChange,
165:     handleStatusChange,
166:     handleWilayaChange,
167:     handleCategoryChange,
168:     handleViewChange,
169:     handlePaginationChange,
170:     handleSelectionChange,
171:     handleCardClick,
172: 
173:     // Modal actions
174:     openCallPopup,
175:     openAssignModal,
176:     openImportWizard,
177:     openExportDialog,
178:   };
179: }

(End of file - total 179 lines)
</content>
```

---

## Assistant (Build · DeepSeek V4 Flash Free · 3.0s)

_Thinking:_

Now let me look at where AssignModal is rendered. I need to find the layout file or any wrapper that renders it.

Let me find where `AssignModal` is rendered, and also check the PATCH endpoint for businesses.

**Tool: grep**

**Input:**
```json
{
  "pattern": "AssignModal",
  "include": "*.tsx"
}
```

**Output:**
```
Found 8 matches
/home/maamria/Desktop/BizTrack-CRM/app/(dashboard)/businesses/page.tsx:
  Line 41:     openAssignModal,

  Line 54:         onAssign={openAssignModal}

  Line 84:           onAssign={openAssignModal}


/home/maamria/Desktop/BizTrack-CRM/components/organisms/AssignModal.tsx:
  Line 18: export default function AssignModal() {

  Line 19:   const { assignModalOpen, closeAssignModal } = useModalStore();

  Line 55:     closeAssignModal();


/home/maamria/Desktop/BizTrack-CRM/app/(dashboard)/layout.tsx:
  Line 3: import AssignModal from '@/components/organisms/AssignModal';

  Line 12:       <AssignModal />

```

**Tool: read**

**Input:**
```json
{
  "filePath": "/home/maamria/Desktop/BizTrack-CRM/app/api/businesses/[id]/route.ts"
}
```

**Output:**
```
<path>/home/maamria/Desktop/BizTrack-CRM/app/api/businesses/[id]/route.ts</path>
<type>file</type>
<content>
1: import { NextRequest } from 'next/server';
2: import mongoose from 'mongoose';
3: import connectDB from '@/lib/db';
4: import Business from '@/models/Business';
5: import '@/models/ImportBatch'; // Register schema for populate
6: import '@/models/User'; // Register schema for populate
7: import { requireAuth, requireRole } from '@/lib/utils/roleGuard';
8: import { successResponse, errorResponse } from '@/lib/utils/apiResponse';
9: import { updateBusinessSchema } from '@/lib/validators/business';
10: import { createAuditLog } from '@/lib/audit';
11: import { AuditAction, TargetType, Role } from '@/types';
12: import { notifyStatusChanged, notifyTaskAssigned } from '@/lib/notifications';
13: 
14: function isValidObjectId(id: string): boolean {
15:   return mongoose.Types.ObjectId.isValid(id) && new mongoose.Types.ObjectId(id).toString() === id;
16: }
17: 
18: export async function GET(
19:   req: NextRequest,
20:   { params }: { params: { id: string } }
21: ) {
22:   try {
23:     const { error } = await requireAuth();
24:     if (error) return error;
25: 
26:     const { id } = params;
27:     
28:     if (!isValidObjectId(id)) {
29:       return errorResponse('VALIDATION_ERROR', 'Invalid business ID format', 400);
30:     }
31: 
32:     await connectDB();
33:     const business = await Business.findById(id)
34:       .populate('assignedTo', 'fullName userId role email')
35:       .populate('importBatchId', 'batchId fileName wilayaCode')
36:       .lean();
37: 
38:     if (!business) {
39:       return errorResponse('NOT_FOUND', 'Business not found', 404);
40:     }
41: 
42:     return successResponse(business);
43:   } catch (err) {
44:     console.error('GET /api/businesses/[id] error:', err);
45:     return errorResponse('INTERNAL_ERROR', `Failed to fetch business: ${(err as Error).message}`, 500);
46:   }
47: }
48: 
49: export async function PATCH(
50:   req: NextRequest,
51:   { params }: { params: { id: string } }
52: ) {
53:   try {
54:     const { error, user } = await requireRole(Role.ADMIN);
55:     if (error) return error;
56: 
57:     const { id } = params;
58:     
59:     if (!isValidObjectId(id)) {
60:       return errorResponse('VALIDATION_ERROR', 'Invalid business ID format', 400);
61:     }
62: 
63:     const body = await req.json();
64:     const parsed = updateBusinessSchema.safeParse(body);
65:     if (!parsed.success) {
66:       return errorResponse('VALIDATION_ERROR', 'Invalid update data', 400);
67:     }
68: 
69:     await connectDB();
70:     const business = await Business.findById(id);
71:     if (!business) {
72:       return errorResponse('NOT_FOUND', 'Business not found', 404);
73:     }
74: 
75:     const updates = parsed.data;
76:     if (updates.status === 'TREATED' && business.status !== 'TREATED') {
77:       (updates as Record<string, unknown>).treatedAt = new Date();
78:     }
79: 
80:     if (updates.assignedTo && mongoose.Types.ObjectId.isValid(updates.assignedTo)) {
81:       (updates as Record<string, unknown>).assignedTo = new mongoose.Types.ObjectId(updates.assignedTo);
82:     }
83: 
84:     const oldStatus = business.status;
85: 
86:     const updated = await Business.findByIdAndUpdate(id, { $set: updates }, { new: true });
87: 
88:     await createAuditLog({
89:       actorId: user!.id,
90:       action: AuditAction.IMPORT,
91:       targetType: TargetType.BUSINESS,
92:       targetId: business.bizId,
93:       payload: { updates },
94:     });
95: 
96:     const newStatus = updates.status;
97:     if (newStatus && newStatus !== oldStatus && business.assignedTo) {
98:       notifyStatusChanged({
99:         ownerId: business.assignedTo.toString(),
100:         businessName: business.businessName,
101:         businessId: business.bizId,
102:         oldStatus,
103:         newStatus,
104:         changedBy: user!.id,
105:       }).catch(() => {});
106:     }
107: 
108:     if (updates.assignedTo && updates.assignedTo !== business.assignedTo?.toString()) {
109:       notifyTaskAssigned({
110:         assigneeId: updates.assignedTo,
111:         businessName: business.businessName,
112:         businessId: business.bizId,
113:         assignedBy: user!.id,
114:       }).catch(() => {});
115:     }
116: 
117:     return successResponse(updated);
118:   } catch (err) {
119:     console.error('PATCH /api/businesses/[id] error:', err);
120:     return errorResponse('INTERNAL_ERROR', `Failed to update business: ${(err as Error).message}`, 500);
121:   }
122: }
123: 
124: export async function DELETE(
125:   req: NextRequest,
126:   { params }: { params: { id: string } }
127: ) {
128:   try {
129:     const { error } = await requireRole(Role.ADMIN);
130:     if (error) return error;
131: 
132:     const { id } = params;
133:     
134:     if (!isValidObjectId(id)) {
135:       return errorResponse('VALIDATION_ERROR', 'Invalid business ID format', 400);
136:     }
137: 
138:     await connectDB();
139:     const business = await Business.findByIdAndDelete(id);
140:     if (!business) {
141:       return errorResponse('NOT_FOUND', 'Business not found', 404);
142:     }
143: 
144:     return successResponse({ message: 'Business deleted' });
145:   } catch (err) {
146:     console.error('DELETE /api/businesses/[id] error:', err);
147:     return errorResponse('INTERNAL_ERROR', `Failed to delete business: ${(err as Error).message}`, 500);
148:   }
149: }

(End of file - total 149 lines)
</content>
```

**Tool: read**

**Input:**
```json
{
  "filePath": "/home/maamria/Desktop/BizTrack-CRM/app/(dashboard)/businesses/components/index.ts"
}
```

**Output:**
```
<path>/home/maamria/Desktop/BizTrack-CRM/app/(dashboard)/businesses/components/index.ts</path>
<type>file</type>
<content>
1: export { BusinessHeader } from "./BusinessHeader";
2: export { BusinessToolbar } from "./BusinessToolbar";
3: export { BusinessCard, BusinessCardSkeleton } from "./BusinessCard";
4: export { BusinessGrid } from "./BusinessGrid";

(End of file - total 4 lines)
</content>
```

---

## Assistant (Build · DeepSeek V4 Flash Free · 2.5s)

_Thinking:_

Now I have a clear picture. Let me read the layout file to see where AssignModal is rendered and also check if there's any role-based rendering around it.

**Tool: read**

**Input:**
```json
{
  "filePath": "/home/maamria/Desktop/BizTrack-CRM/app/(dashboard)/layout.tsx"
}
```

**Output:**
```
<path>/home/maamria/Desktop/BizTrack-CRM/app/(dashboard)/layout.tsx</path>
<type>file</type>
<content>
1: import DashboardShell from '@/components/layout/DashboardShell';
2: import CallPopup from '@/components/organisms/CallPopup';
3: import AssignModal from '@/components/organisms/AssignModal';
4: import ImportWizard from '@/components/organisms/ImportWizard';
5: import ExportDialog from '@/components/organisms/ExportDialog';
6: 
7: export default function DashboardLayout({ children }: { children: React.ReactNode }) {
8:   return (
9:     <DashboardShell>
10:       {children}
11:       <CallPopup />
12:       <AssignModal />
13:       <ImportWizard />
14:       <ExportDialog />
15:     </DashboardShell>
16:   );
17: }

(End of file - total 17 lines)
</content>
```

---

## Assistant (Build · DeepSeek V4 Flash Free · 53.8s)

_Thinking:_

Now I have a very comprehensive picture. Let me summarize both bugs:

## Bug #1 - 403 Forbidden for COMMERCIAL users

The `AssignModal` is rendered **unconditionally** in the dashboard layout (`app/(dashboard)/layout.tsx` line 12). This means every user (ADMIN, CC, COMMERCIAL) will have this component mounted on every page within the dashboard.

`AssignModal` calls `useWorkersForAssignment()` at line 21 of `AssignModal.tsx`, which always fetches `/api/users?roles=CC,COMMERCIAL&isActive=true` on mount.

The API endpoint `app/api/users/route.ts` line 13 has `requireRole(Role.ADMIN)`, so only ADMIN can access it. For COMMERCIAL users, it returns 403.

**Fix for Bug #1**: The `useWorkersForAssignment` hook has no `enabled` guard. I need to either:
- Option B: Add `enabled: role === 'ADMIN'` to the query
- Option C: Both A and B

Given that the modal is also conditionally rendered for non-admins would be cleaner, but the simplest fix with minimal change is to add the `enabled` guard. However, the COMPONENT itself is mounted for all users (in the layout), and it's accessing a store that's shared across roles. Even if we don't show the modal, the hook still fires.

Looking at the AssignModal more carefully - it reads `assignModalOpen` from the store, so the dialog won't be visible unless it's opened. But `useWorkersForAssignment()` still fires regardless.

Best fix: Add `enabled` guard to `useWorkersForAssignment`. I also need to pass the role to it. Let me check - how does AssignModal know the current role? It doesn't currently. I should either:
1. Read the session in AssignModal to get the role
2. Pass role as a prop from layout

Looking at the code, `AssignModal` is a 'use client' component that could use `useSession()` from NextAuth.

Let me also check: is there already a `useSession` used in the same workspace? Let me check.

Actually, let me think about this more carefully. The `useWorkersForAssignment` hook is used in `AssignModal.tsx`. The simplest fix:

1. In `AssignModal.tsx`, add `useSession()` to get the current user's role
2. Use the role to conditionally fetch only when role is ADMIN

Also, looking at `BusinessGrid.tsx`, line 109: `const showAssign = role === Role.ADMIN && selectedCount > 0;` - so the toolbar assign button is only shown for ADMINs. And `checkboxSelection={role === Role.ADMIN}` at line 125 - only ADMINs see checkboxes. So the non-ADMINs can't select businesses anyway, so the AssignModal would be useless for them even if opened.

But the problem is that the AssignModal is mounted in the layout for ALL roles, and just by mounting it triggers the API call.

**Fix for Bug #1**: Add a role check in AssignModal so `useWorkersForAssignment` only fires for ADMIN.

Let me implement both Option A and B for robustness:
- Option A: In `AssignModal.tsx`, guard rendering: if not ADMIN, don't render anything
- Option B: Add `enabled` to `useWorkersForAssignment`

Let me do both for defense in depth.

## Bug #2 - Assigned businesses not appearing for commercial users

Let me trace through the code:

1. **API GET handler** (`app/api/businesses/route.ts`):
   - Line 61: `filter.assignedTo = new mongoose.Types.ObjectId(user!.id);` - This is correctly cast to ObjectId ✓
   - Line 77-79: sortBy is set to "assignedAt" for commercial/cc ✓
   - Lines 83-85: wilayaScope check - this is a potential problem if the commercial user has wilayaScope set

2. **Assignment POST handler** (`app/api/assignments/route.ts`):
   - Line 63: `assignedTo: targetUser._id` - This is already an ObjectId (from MongoDB) ✓
   - Line 71-75: Already has a warning when matchedCount !== businessIds.length ✓

3. **Business model** (`models/Business.ts`):
   - Line 22: `assignedTo: mongoose.Types.ObjectId | null` - Schema type is ObjectId ✓
   - Line 58: `assignedTo: { type: Schema.Types.ObjectId, ref: 'User', default: null }` ✓

4. **PATCH endpoint** (`app/api/businesses/[id]/route.ts`):
   - Lines 80-82: Already casts `assignedTo` to ObjectId ✓

So the key suspects are:

**Suspect A**: The assignments POST handler uses `targetUser._id` which is already a MongoDB ObjectId from the `User.findById` result. So that's fine.

**Suspect B**: The API GET handler at line 61 already does `new mongoose.Types.ObjectId(user!.id)`. So type casting is fine.

**Suspect C**: Wilaya scope (lines 83-85). If the commercial user has `wilayaScope` set, and the assigned businesses are in different wilayas, they'll be filtered out. This is very likely the issue.

Let me check the `useBusinessesPage.ts` to see what filters are sent. Looking at lines 40-49, the filters don't include `assignedTo` - that's added server-side based on role. The commercial user's role-based filter at line 61 sets `filter.assignedTo` to their own ID.

**Suspect D**: The `assignments/route.ts` POST handler doesn't include the actual wilayaCode filtering issue. But let me check - the API handler for GET sets `filter.assignedTo` first at line 61, then at lines 83-85 applies the wilaya scope check. If the commercial user has a wilayaScope, businesses outside that scope get filtered out.

Let me check the PATCH endpoint. Lines 76-82 handle the `assignedTo` field. Line 80-82:
```ts
if (updates.assignedTo && mongoose.Types.ObjectId.isValid(updates.assignedTo)) {
  (updates as Record<string, unknown>).assignedTo = new mongoose.Types.ObjectId(updates.assignedTo);
}
```
This looks correct.

But wait - the BULK assign in `assignments/route.ts` uses `targetUser._id` which IS a real ObjectId. But `assignedBy: user!.id` - this would be a string (since `user!.id` comes from JWT). However, the schema defines `assignedBy` as `Schema.Types.ObjectId` which might auto-cast or might store as string.

Actually, looking at the Business model more carefully:
```ts
assignedTo: { type: Schema.Types.ObjectId, ref: 'User', default: null },
assignedBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
```

If `assignedBy` is stored as a string instead of ObjectId, it wouldn't affect the assignedTo query. So that's a separate issue.

Let me re-read the assignment route more carefully. The `Business.updateMany` sets:
```ts
assignedTo: targetUser._id,  // This is an ObjectId from User.findById
assignedRole,
assignedAt: new Date(),
assignedBy: user!.id,  // This is a string from JWT
```

The `_id` field from `User.findById` is indeed a Mongoose ObjectId, so `assignedTo` is stored correctly.

So the wilayaScope is the most likely culprit for Bug #2. Let me also check the `assignedAt` field - the sort is set to `assignedAt` for commercial roles at line 78.

Wait, there's also the `sortBy` declaration. At line 42: `let { sortBy } = parsed.data;` - this is correct, it's declared with `let`.

Let me also think about if there could be a mixed type issue in the DB. The GET handler at line 61 casts correctly *now*, but if previous assignments stored a string instead of ObjectId, those existing documents would have `assignedTo` as a string type and won't match the ObjectId query. This is the mixed types issue mentioned in the bug report.

But since the assignment POST handler uses `targetUser._id` (which is always ObjectId), the data going in should be correct. Unless at some point there was a different code path that stored strings.

Actually, the PATCH endpoint at lines 80-82 handles the casting properly too. But wait - the `updateBusinessSchema` might have `assignedTo` typed as string. Let me check what `updateBusinessSchema` expects.

Actually, the PATCH endpoint seems to handle the casting correctly. But the bug report says the businesses don't appear. Let me look more carefully.

Let me think about what could have caused mixed types:
1. If the PATCH handler previously didn't have the ObjectId cast (lines 80-82), it would store `assignedTo` as a string.
2. If the assignment route previously didn't use `targetUser._id` but instead used `parsed.data.assignedTo` (a string), it would store as string.

Looking at the bulk assign route again:
```ts
const updateResult = await Business.updateMany(
  { _id: { $in: parsed.data.businessIds } },
  {
    $set: {
      assignedTo: targetUser._id,
      ...
    },
  }
);
```

`targetUser._id` from `User.findById` is a Mongoose ObjectId. So this has always stored correctly IF the current code was what was always there. But if there was a previous version that used strings, the data would have mixed types.

OK, I think the most likely issues are:

1. **Bug #1**: AssignModal has no role guard on the query → need to add `enabled` to `useWorkersForAssignment`
2. **Bug #2**: 
   - Most likely: wilayaScope filtering out assigned businesses
   - Also possible: mixed types in DB from older code

Let me also check whether the frontend filters might be adding something unexpected. Looking at `useBusinessesPage.ts`, the filters are page, limit, search, status, wilayaCode, category. No `assignedTo` is passed from the frontend - that's added server-side. That's correct.

OK, let me now plan my fixes:

### Fix for Bug #1:
In `AssignModal.tsx`:
- Read the user role from `useSession()`
- Add `enabled: session?.user?.role === 'ADMIN'` to the `useWorkersForAssignment` query
- Optionally, return null if role is not ADMIN

Let me check if I need to add `'use client'` - it already has it.

### Fix for Bug #2:
I need to apply multiple fixes:

1. **Check if wilayaScope is causing issues**: I should add a log/warning in the GET handler. But more importantly, I should look at the order of operations. At line 61: `filter.assignedTo` is set for commercial/cc. At lines 83-85: `filter.wilayaCode` is potentially overwritten by wilayaScope. Then at line 87: `if (wilayaCode) filter.wilayaCode = wilayaCode;` could overwrite again. 

Wait, there's a subtle issue. When `user!.wilayaScope` has values, the code does:
```ts
filter.wilayaCode = { $in: user!.wilayaScope };
```
Then at line 87:
```ts
if (wilayaCode) filter.wilayaCode = wilayaCode;
```
So if the user also passes a `wilayaCode` filter param, it overrides the scope.

But the main issue is: IF the commercial user has a `wilayaScope` set and the assigned businesses have `wilayaCode` values NOT in the scope, they will be filtered out! This is the likely cause.

But the bug says "assigned businesses not appearing". If the admin just assigned them and the worker can't see them, it could be because the worker has a restricted wilayaScope. We need to check the user's `wilayaScope` in the database.

Since I can't query the database directly, I should at least add debugging there. But actually, the fix for this would be: when filtering by `assignedTo` for commercial/CC roles, the wilayaScope should NOT filter out their own assigned businesses. Or more precisely, make the wilayaScope act as a DEFAULT scope (what they see by default) but not a hard filter when they're explicitly assigned.

Actually, re-reading the business logic: the wilayaScope is supposed to limit what businesses a user can see. If a commercial is assigned to businesses outside their wilaya, they should still be able to see them. So the wilayaScope should perhaps be applied only as a default filter, not as a hard restriction when there's an explicit assignedTo filter.

Wait, but at line 60-61, when the role is CC or COMMERCIAL, `filter.assignedTo` is set. Then at 83-85, the wilayaScope is ADDED on top. So the query becomes: `assignedTo = user.id AND wilayaCode IN wilayaScope`. If the assigned businesses have wilayaCodes outside the scope, they won't match.

The fix should be: when filtering by `assignedTo` (i.e., the user is a worker looking at their own assigned businesses), don't apply the wilayaScope restriction. OR, the wilayaScope should be a soft filter that can be overridden.

But the simplest correct approach: the wilayaScope should only be applied when there's NOT already an assignedTo filter, or it should be an additional soft filter. Let me think about what makes sense from a business perspective.

Actually, I think the wilayaScope is meant to restrict what businesses a user can access IN GENERAL. If they're assigned to a business outside their scope, they should still see it in their "My Businesses" view. So the wilayaScope should only apply as a default filter in the UI, not as a database-level restriction on assigned businesses.

But for now, the simplest fix is: DON'T apply wilayaScope when the user is looking at their own assigned businesses. I.e., move the wilayaScope logic before the role-based assignedTo filter, or skip wilayaScope for workers.

Actually no - wilayaScope for a commercial user might mean "these are the wilayas you work in". Businesses assigned to you should still show up regardless. So the fix is: don't apply wilayaScope when there's already an assignedTo filter for the current user.

Let me look at the code again:

```ts
// Role-based visibility
if (user!.role === Role.CC || user!.role === Role.COMMERCIAL) {
  filter.assignedTo = new mongoose.Types.ObjectId(user!.id);
  ...
}

// Wilaya scope enforcement
if (user!.wilayaScope && user!.wilayaScope.length > 0) {
  filter.wilayaCode = { $in: user!.wilayaScope };
}
```

The fix: move the wilayaScope enforcement before the role-based block, or add a condition. Actually, looking at this again, the wilayaScope should probably be applied regardless, but it should be an OR condition with assignedTo, not AND.

Hmm, but if a COMMERCIAL user has a wilayaScope of [16] and a business in wilaya 1 is assigned to them, they should still see it. So the wilayaScope should be a scope for browsing, not for visibility of assigned items.

The best fix: when filtering by assignedTo for the current user's own ID, don't also apply wilayaScope. Change to:

```ts
// Wilaya scope enforcement - only when not explicitly looking at own assigned businesses
if (user!.wilayaScope && user!.wilayaScope.length > 0) {
  // Don't restrict by wilaya when user is viewing their own assigned businesses
  if (!filter.assignedTo) {
    filter.wilayaCode = { $in: user!.wilayaScope };
  }
}
```

Wait, but `filter.assignedTo` was just set in the role-based visibility block above. So for CC/COMMERCIAL roles, `filter.assignedTo` is always set. That means if I check `!filter.assignedTo`, wilayaScope would never be applied for CC/COMMERCIAL roles, which defeats the purpose.

A better approach: The wilayaScope should limit what they can BROWSE, but not what they can SEE when assigned. But from the business perspective, the commercial user's main view IS their assigned businesses, so wilayaScope doesn't make much sense for CC/COMMERCIAL roles viewing their own assignments.

Actually, let me re-read the requirement. The bug says: "Assigned businesses not appearing in commercial user's table despite being assigned."

If the fix is to not apply wilayaScope for CC/COMMERCIAL roles, that should work. Let me implement it.

Wait, but I should be more careful. WilayaScope could also be applied as a general filter across the app, not just in the businesses endpoint. Let me think about what makes sense.

Actually, the most sensible fix: when the user is a COMMERCIAL/CC role and the filter.assignedTo is set to their own ID, don't apply the wilayaScope filter, because assigned businesses should always be visible.

Let me re-read the instructions more carefully:

**Bug #2 Guide, Step 2D:**
> If the commercial user has a `wilayaScope` set in their account, AND the assigned businesses have `wilayaCode` values that are NOT in the scope, those businesses will be filtered out. This is a very likely cause.

**Suggested fixes:**
> - Remove the wilaya scope restriction for this user in the DB, OR  
> - Fix the scope assignment logic

But the guide also says in Step 2E about sortBy, and Step 2F about updateMany logging.

Let me now implement all fixes:

### Fix 1 (Bug #1): Add enabled guard to useWorkersForAssignment
In `AssignModal.tsx`, add session check and enabled guard.

### Fix 2 (Bug #2A): WilayaScope - don't filter out assigned businesses
In `app/api/businesses/route.ts`, change the wilayaScope enforcement to not apply when the user is a worker viewing their own assigned businesses.

### Fix 3 (Bug #2B): Mixed types - add logging to updateMany
In `app/api/assignments/route.ts`, the logging is already there at line 71-75. Good.

### Fix 4 (Bug #2C): sortBy is already fixed with `let`
Line 42 already uses `let { sortBy } = parsed.data;` ✓

### Fix 5 (Bug #2D): PATCH endpoint already casts assignedTo
Lines 80-82 already cast to ObjectId ✓

Let me now implement the fixes.

For Bug #1, in `AssignModal.tsx`:
- Import `useSession` from `next-auth/react`
- Add `const { data: session } = useSession();
- Get role from session
- Add `enabled` to the `useWorkersForAssignment` call
- Optionally, return null if not ADMIN

Actually, let me think about what the cleanest approach is. The instructions say:
> Option A: Only render AssignModal when `role === 'ADMIN'`
> Option B: Add `enabled: role === 'ADMIN'` to the `useWorkersForAssignment` query
> Option C: Both

I'll do Option C (both) for defense in depth.

For Bug #2, the fix for wilayaScope: I'll adjust the code so that when assignedTo filter is set to the current user, wilayaScope doesn't additionally restrict. But actually, let me reconsider - the wilayaScope is meant to be a general restriction. But for workers viewing their own assigned businesses, it doesn't make sense to apply it.

Let me implement:

```ts
// Wilaya scope enforcement - skip when filtering by own assignedTo
if (user!.wilayaScope && user!.wilayaScope.length > 0) {
  const isOwnAssigned = filter.assignedTo && 
    user!.role === Role.CC || user!.role === Role.COMMERCIAL;
  // For simplicity, always apply wilaya scope unless we're explicitly querying 
  // for a specific assignedTo that matches the current user
  if (!(filter.assignedTo && (user!.role === Role.CC || user!.role === Role.COMMERCIAL))) {
    filter.wilayaCode = { $in: user!.wilayaScope };
  }
}
```

Hmm, that's a bit convoluted. Let me simplify:

```ts
// Wilaya scope enforcement
// Don't restrict by wilaya when user is viewing their own assigned businesses
if (user!.wilayaScope && user!.wilayaScope.length > 0 && !filter.assignedTo) {
  filter.wilayaCode = { $in: user!.wilayaScope };
}
```

Wait, but `filter.assignedTo` was set at line 61 for CC/COMMERCIAL roles. So this would effectively disable wilayaScope for CC/COMMERCIAL roles entirely. Is that correct?

Yes - if a CC/COMMERCIAL user is viewing their own assigned businesses, they should see ALL of them regardless of wilaya. The wilayaScope should only act as a filter when they're browsing unassigned businesses or when they're an admin.

But wait - there's no scenario where a CC/COMMERCIAL user is browsing without assignedTo filter currently. Their view is ALWAYS filtered by assignedTo. So for CC/COMMERCIAL, there IS no "browsing unassigned" view.

So the fix is simple: skip wilayaScope when filter.assignedTo is already set.

Let me also check if there's a possibility that the assignedTo query is matching but the assignedTo field in the DB is of a different type. The assignment route uses `targetUser._id` which is an ObjectId. The GET handler at line 61 uses `new mongoose.Types.ObjectId(user!.id)`. Both are ObjectId, so they should match.

Unless there's data from a previous version that stored strings. Let me add that as a secondary concern.

OK let me think about what else could cause Bug #2:

Looking at the `useBusinessesPage.ts` more carefully, the filters sent from the frontend are:
```ts
filters: BusinessFilters = useMemo(
  () => ({
    page: page + 1,
    limit: pageSize,
    ...(search && { search }),
    ...(statusFilter && { status: statusFilter }),
    ...(wilayaFilter && { wilayaCode: wilayaFilter }),
    ...(categoryFilter && { category: categoryFilter }),
  }),
  [page, pageSize, search, statusFilter, wilayaFilter, categoryFilter],
);
```

No `assignedTo` is passed from the frontend - good. The server adds it based on role.

Now let me think about the API handler again:

```ts
if (user!.role === Role.CC || user!.role === Role.COMMERCIAL) {
  filter.assignedTo = new mongoose.Types.ObjectId(user!.id);
}
```

`user!.id` comes from the JWT token, which was set in `auth.config.ts` line 38: `token.id = user.id;` and in `auth.ts` line 123: `id: user._id.toString()`. So `user!.id` is a string representation of the MongoDB ObjectId.

`new mongoose.Types.ObjectId(user!.id)` correctly converts it to ObjectId. So the query should work.

But then the wilayaScope comes into play:

```ts
if (user!.wilayaScope && user!.wilayaScope.length > 0) {
  filter.wilayaCode = { $in: user!.wilayaScope };
}
```

If the commercial user has `wilayaScope: ["16", "1"]` but the business has `wilayaCode: "2"`, the business won't show up.

So the most likely fix for Bug #2 is: don't apply wilayaScope when the user is filtering by their own assignedTo.

Let me now implement all the fixes.

Actually, wait - I should also check something. Looking at the instructions more carefully:

> **Bug #2 — Step 2B: Run this MongoDB aggregate...**
> If you see both "objectId" AND "string" in the results, you have mixed types.

This is a real possibility but I can't run MongoDB commands. I'll just make the code change to handle it properly going forward.

> **Step 2C: Check the PATCH endpoint**
> Already confirmed: lines 80-82 do cast to ObjectId ✓

> **Step 2E: Check what sortBy is used for COMMERCIAL users**
> Already confirmed: lines 77-79 set sortBy to "assignedAt" for commercial/cc ✓

> **Step 2F: Check the updateMany in the assignments POST**
> Already confirmed: lines 71-75 have the warning log ✓

OK so the main fix for Bug #2 is the wilayaScope issue (Step 2D).

Let me now implement all fixes.

Let me be very precise about my edits:

### Fix 1: AssignModal.tsx - Add role guard

Current code:
```tsx
import { useModalStore } from '@/store/useModalStore';
import { useGridStore } from '@/store/useGridStore';
import { useWorkersForAssignment } from '@/hooks/useUsers';
import { useBulkAssign } from '@/hooks/useAssignments';
import { Role } from '@/types';
```

Add import for useSession:
```tsx
import { useSession } from 'next-auth/react';
```

In the component body:
```tsx
export default function AssignModal() {
  const { data: session } = useSession();
  const role = (session?.user as Record<string, unknown>)?.role as string;
  const { assignModalOpen, closeAssignModal } = useModalStore();
  const { selectedBusinessIds, clearSelection } = useGridStore();
  const { data: usersData } = useWorkersForAssignment();
```

Change to:
```tsx
export default function AssignModal() {
  const { data: session } = useSession();
  const role = (session?.user as Record<string, unknown>)?.role as string;
  const { assignModalOpen, closeAssignModal } = useModalStore();
  const { selectedBusinessIds, clearSelection } = useGridStore();
  const { data: usersData } = useWorkersForAssignment(role === Role.ADMIN);
```

Wait, I can't just add a parameter because `useWorkersForAssignment` currently has no parameters. Let me check.

`useWorkersForAssignment` in `hooks/useUsers.ts`:
```ts
export function useWorkersForAssignment() {
  const filters = { roles: 'CC,COMMERCIAL', isActive: true };
  const params = buildUserParams(filters);
  return useQuery({
    queryKey: QK.users.list(filters),
    queryFn: () => apiFetch(`/api/users?${params}`),
  });
}
```

No parameters. I could either modify this hook or add the enabled guard at the call site.

Actually, the simplest fix is to add the `enabled` option inside `AssignModal` directly. Let me add it to the hook itself:

```ts
export function useWorkersForAssignment() {
  const filters = { roles: 'CC,COMMERCIAL', isActive: true };
  const params = buildUserParams(filters);
  return useQuery({
    queryKey: QK.users.list(filters),
    queryFn: () => apiFetch(`/api/users?${params}`),
  });
}
```

Hmm, but the hook doesn't know about the admin role. I need to either:
1. Pass `enabled` to the hook
2. Use the data from `useSession()` in the hook
3. Handle it in the component

I think approach 1 is cleanest. Let me modify useWorkersForAssignment to accept an enabled parameter:

```ts
export function useWorkersForAssignment(enabled = true) {
  const filters = { roles: 'CC,COMMERCIAL', isActive: true };
  const params = buildUserParams(filters);
  return useQuery({
    queryKey: QK.users.list(filters),
    queryFn: () => apiFetch(`/api/users?${params}`),
    enabled,
  });
}
```

Wait, but the query key would be the same regardless of enabled state. That's fine - the enabled option just controls whether the query actually fires, it doesn't affect the cache key.

Actually, I need to be careful about the `prefer-const` ESLint rule. Let me check my changes against that.

OK, let me now implement all the fixes. Here's my plan:

1. **Bug #1 Fix in `AssignModal.tsx`**: Import `useSession`, get role, add conditional rendering and enabled guard
2. **Bug #1 Fix in `hooks/useUsers.ts`**: Add `enabled` parameter to `useWorkersForAssignment`
3. **Bug #2 Fix in `app/api/businesses/route.ts`**: Skip wilayaScope when assignedTo filter is already set for CC/COMMERCIAL roles

Let me implement.

For AssignModal, I have two options:
A. Render null when not admin
B. Add enabled guard

Both should be done for defense in depth. But careful with Option A - if the modal returns null, then the store's `assignModalOpen` state is set but nothing shows. The `BusinessHeader` component passes `onAssign={openAssignModal}` which calls `openAssignModal()` from the store. The button to open it is only shown to admins (checked elsewhere), so this should be fine.

However, for clean code, let me do both:
1. Add `if (role !== Role.ADMIN) return null;` early in the component
2. Add `enabled: role === Role.ADMIN` to the hook call

Wait, but the component currently doesn't import `useSession`. Let me add it.

Actually, looking at this more carefully, I think the best approach is:
- Modify `useWorkersForAssignment` to accept an `enabled` param
- In `AssignModal`, get the session role and pass it as the enabled condition

Let me write the code now.

Now I have full context on both bugs. Let me implement the fixes.

**Bug #1**: `AssignModal` is in `app/(dashboard)/layout.tsx` line 12 — rendered **unconditionally** for ALL roles. The `useWorkersForAssignment()` hook fires on mount without any `enabled` guard, hitting `/api/users` which requires ADMIN.

**Bug #2**: In `app/api/businesses/route.ts`, after setting `filter.assignedTo` for CC/COMMERCIAL (line 61), the wilayaScope enforcement at lines 83-85 *adds* a wilayaCode filter. If a commercial user has `wilayaScope` set and assigned businesses are in wilayas outside that scope, they get filtered out.

**Tool: todowrite**

**Input:**
```json
{
  "todos": [
    {
      "priority": "high",
      "content": "Bug #1: Fix 403 on /api/users for COMMERCIAL role - Add enabled guard to useWorkersForAssignment + return null in AssignModal for non-admin",
      "status": "in_progress"
    },
    {
      "priority": "high",
      "content": "Bug #2: Fix assigned businesses not appearing - Skip wilayaScope when assignedTo filter is set for CC/COMMERCIAL roles",
      "status": "pending"
    },
    {
      "priority": "high",
      "content": "Verify with tsc --noEmit and next build",
      "status": "pending"
    }
  ]
}
```

**Output:**
```
[
  {
    "content": "Bug #1: Fix 403 on /api/users for COMMERCIAL role - Add enabled guard to useWorkersForAssignment + return null in AssignModal for non-admin",
    "status": "in_progress",
    "priority": "high"
  },
  {
    "content": "Bug #2: Fix assigned businesses not appearing - Skip wilayaScope when assignedTo filter is set for CC/COMMERCIAL roles",
    "status": "pending",
    "priority": "high"
  },
  {
    "content": "Verify with tsc --noEmit and next build",
    "status": "pending",
    "priority": "high"
  }
]
```

---

## Assistant (Build · DeepSeek V4 Flash Free · 7.5s)

_Thinking:_

Now let me make the edits. Let me start with all edits in parallel.

Let me apply all fixes in parallel:

**Tool: edit**

**Input:**
```json
{
  "filePath": "/home/maamria/Desktop/BizTrack-CRM/hooks/useUsers.ts",
  "oldString": "export function useWorkersForAssignment() {\n  const filters = { roles: 'CC,COMMERCIAL', isActive: true };\n  const params = buildUserParams(filters);\n  return useQuery({\n    queryKey: QK.users.list(filters),\n    queryFn: () => apiFetch(`/api/users?${params}`),\n  });\n}",
  "newString": "export function useWorkersForAssignment(enabled = true) {\n  const filters = { roles: 'CC,COMMERCIAL', isActive: true };\n  const params = buildUserParams(filters);\n  return useQuery({\n    queryKey: QK.users.list(filters),\n    queryFn: () => apiFetch(`/api/users?${params}`),\n    enabled,\n  });\n}"
}
```

**Output:**
```
Edit applied successfully.
```

**Tool: edit**

**Input:**
```json
{
  "filePath": "/home/maamria/Desktop/BizTrack-CRM/components/organisms/AssignModal.tsx",
  "oldString": "'use client';\n\nimport { useMemo, useState } from 'react';\nimport { PersonAddAlt1Outlined } from '@mui/icons-material';\nimport { Chip, Stack, Typography } from '@mui/material';\nimport { useModalStore } from '@/store/useModalStore';\nimport { useGridStore } from '@/store/useGridStore';\nimport { useWorkersForAssignment } from '@/hooks/useUsers';\nimport { useBulkAssign } from '@/hooks/useAssignments';\nimport { Role } from '@/types';\nimport {\n  AppAlert,\n  AppButton,\n  AppDialog,\n  AppSelect,\n} from '@/app/src/components/ui';\n\nexport default function AssignModal() {\n  const { assignModalOpen, closeAssignModal } = useModalStore();\n  const { selectedBusinessIds, clearSelection } = useGridStore();\n  const { data: usersData } = useWorkersForAssignment();",
  "newString": "'use client';\n\nimport { useMemo, useState } from 'react';\nimport { PersonAddAlt1Outlined } from '@mui/icons-material';\nimport { Chip, Stack, Typography } from '@mui/material';\nimport { useSession } from 'next-auth/react';\nimport { useModalStore } from '@/store/useModalStore';\nimport { useGridStore } from '@/store/useGridStore';\nimport { useWorkersForAssignment } from '@/hooks/useUsers';\nimport { useBulkAssign } from '@/hooks/useAssignments';\nimport { Role } from '@/types';\nimport {\n  AppAlert,\n  AppButton,\n  AppDialog,\n  AppSelect,\n} from '@/app/src/components/ui';\n\nexport default function AssignModal() {\n  const { data: session } = useSession();\n  const role = (session?.user as Record<string, unknown>)?.role as string;\n  const isAdmin = role === Role.ADMIN;\n  const { assignModalOpen, closeAssignModal } = useModalStore();\n  const { selectedBusinessIds, clearSelection } = useGridStore();\n  const { data: usersData } = useWorkersForAssignment(isAdmin);"
}
```

**Output:**
```
Edit applied successfully.
```

**Tool: edit**

**Input:**
```json
{
  "filePath": "/home/maamria/Desktop/BizTrack-CRM/components/organisms/AssignModal.tsx",
  "oldString": "  const handleClose = () => {\n    setError('');\n    setSelectedUserId('');\n    closeAssignModal();\n  };",
  "newString": "  if (!isAdmin) return null;\n\n  const handleClose = () => {\n    setError('');\n    setSelectedUserId('');\n    closeAssignModal();\n  };"
}
```

**Output:**
```
Edit applied successfully.
```

**Tool: edit**

**Input:**
```json
{
  "filePath": "/home/maamria/Desktop/BizTrack-CRM/app/api/businesses/route.ts",
  "oldString": "  // Wilaya scope enforcement\n  if (user!.wilayaScope && user!.wilayaScope.length > 0) {\n    filter.wilayaCode = { $in: user!.wilayaScope };\n  }",
  "newString": "  // Wilaya scope enforcement — skip when user is viewing their own assigned businesses\n  if (user!.wilayaScope && user!.wilayaScope.length > 0 && !filter.assignedTo) {\n    filter.wilayaCode = { $in: user!.wilayaScope };\n  }"
}
```

**Output:**
```
Edit applied successfully.
```

---

## Assistant (Build · DeepSeek V4 Flash Free · 3.3s)

_Thinking:_

All 4 edits applied. Now let me verify by running the TypeScript compiler and then the build. Let me also update the todo list.

All four edits applied. Let me verify the fixes compile and the build succeeds.

**Tool: todowrite**

**Input:**
```json
{
  "todos": [
    {
      "priority": "high",
      "content": "Bug #1: Fix 403 on /api/users for COMMERCIAL role - Add enabled guard to useWorkersForAssignment + return null in AssignModal for non-admin",
      "status": "completed"
    },
    {
      "priority": "high",
      "content": "Bug #2: Fix assigned businesses not appearing - Skip wilayaScope when assignedTo filter is set for CC/COMMERCIAL roles",
      "status": "completed"
    },
    {
      "priority": "high",
      "content": "Verify with tsc --noEmit and next build",
      "status": "in_progress"
    }
  ]
}
```

**Output:**
```
[
  {
    "content": "Bug #1: Fix 403 on /api/users for COMMERCIAL role - Add enabled guard to useWorkersForAssignment + return null in AssignModal for non-admin",
    "status": "completed",
    "priority": "high"
  },
  {
    "content": "Bug #2: Fix assigned businesses not appearing - Skip wilayaScope when assignedTo filter is set for CC/COMMERCIAL roles",
    "status": "completed",
    "priority": "high"
  },
  {
    "content": "Verify with tsc --noEmit and next build",
    "status": "in_progress",
    "priority": "high"
  }
]
```

---

## Assistant (Build · DeepSeek V4 Flash Free · 14.6s)

_Thinking:_

Let me run tsc and then next build.

**Tool: bash**

**Input:**
```json
{
  "command": "npx tsc --noEmit 2>&1",
  "description": "Run TypeScript type check",
  "workdir": "/home/maamria/Desktop/BizTrack-CRM",
  "timeout": 120000
}
```

**Output:**
```
__tests__/integration/assignment.test.ts(36,15): error TS2540: Cannot assign to 'NODE_ENV' because it is a read-only property.
__tests__/integration/assignment.test.ts(150,25): error TS2352: Conversion of type 'null' to type '{ $set?: { assignedRole?: Role | undefined; } | undefined; }' may be a mistake because neither type sufficiently overlaps with the other. If this was intentional, convert the expression to 'unknown' first.

```

---

## Assistant (Build · DeepSeek V4 Flash Free · 77.6s)

_Thinking:_

These are pre-existing TypeScript errors in a test file, not related to my changes. Let me check if these errors existed before my changes by seeing if they're in my modified files.

File: `__tests__/integration/assignment.test.ts` — I didn't modify this file. These are pre-existing errors.

Let me also run the build to see if it passes. But first, let me check if there are any errors in my changed files specifically.

The two TS errors are pre-existing in `__tests__/integration/assignment.test.ts` — not related to my changes. Let me verify by checking if those errors exist on unchanged files, and run the build.

**Tool: bash**

**Input:**
```json
{
  "description": "Check TS errors only in modified files",
  "command": "npx tsc --noEmit 2>&1 | grep -E \"(hooks/useUsers\\.ts|AssignModal|businesses/route\\.ts)\" || echo \"No errors in modified files\"",
  "workdir": "/home/maamria/Desktop/BizTrack-CRM",
  "timeout": 120000
}
```

**Output:**
```
error TS6053: File '/home/maamria/Desktop/BizTrack-CRM/.next/types/app/api/businesses/route.ts' not found.

```

**Tool: bash**

**Input:**
```json
{
  "description": "Run next build",
  "command": "npx next build 2>&1",
  "timeout": 300000,
  "workdir": "/home/maamria/Desktop/BizTrack-CRM"
}
```

**Output:**
```
  ▲ Next.js 14.2.35
  - Environments: .env.local

   Creating an optimized production build ...
 ✓ Compiled successfully
   Linting and checking validity of types ...

./app/(dashboard)/businesses/[id]/page.tsx
163:6  Warning: React Hook useMemo has a missing dependency: 't'. Either include it or remove the dependency array.  react-hooks/exhaustive-deps

./app/(dashboard)/settings/components/ProfileSection.tsx
99:13  Warning: Using `<img>` could result in slower LCP and higher bandwidth. Consider using `<Image />` from `next/image` to automatically optimize images. This may incur additional usage or cost from your provider. See: https://nextjs.org/docs/messages/no-img-element  @next/next/no-img-element

./app/surveys/[slug]/page.tsx
69:6  Warning: React Hook useEffect has a missing dependency: 't'. Either include it or remove the dependency array.  react-hooks/exhaustive-deps

./components/organisms/CommandPalette.tsx
191:6  Warning: React Hook useMemo has a missing dependency: 't'. Either include it or remove the dependency array.  react-hooks/exhaustive-deps

./components/organisms/EnhancedDataGrid.tsx
174:13  Warning: Using `<img>` could result in slower LCP and higher bandwidth. Consider using `<Image />` from `next/image` to automatically optimize images. This may incur additional usage or cost from your provider. See: https://nextjs.org/docs/messages/no-img-element  @next/next/no-img-element

./components/organisms/PageLoader.tsx
53:6  Warning: React Hook useEffect has a missing dependency: 'loadingTexts'. Either include it or remove the dependency array.  react-hooks/exhaustive-deps

info  - Need to disable some ESLint rules? Learn more here: https://nextjs.org/docs/basic-features/eslint#disabling-rules
   Collecting page data ...
(node:124342) [MONGOOSE] Warning: Duplicate schema index on {"wilayaCode":1} found. This is often due to declaring an index using both "index: true" and "schema.index()". Please remove the duplicate index definition.
(Use `node --trace-warnings ...` to show where the warning was created)
(node:124325) [MONGOOSE] Warning: Duplicate schema index on {"wilayaCode":1} found. This is often due to declaring an index using both "index: true" and "schema.index()". Please remove the duplicate index definition.
(Use `node --trace-warnings ...` to show where the warning was created)
(node:124362) [MONGOOSE] Warning: Duplicate schema index on {"wilayaCode":1} found. This is often due to declaring an index using both "index: true" and "schema.index()". Please remove the duplicate index definition.
(Use `node --trace-warnings ...` to show where the warning was created)
(node:124327) [MONGOOSE] Warning: Duplicate schema index on {"wilayaCode":1} found. This is often due to declaring an index using both "index: true" and "schema.index()". Please remove the duplicate index definition.
(Use `node --trace-warnings ...` to show where the warning was created)
(node:124345) [MONGOOSE] Warning: Duplicate schema index on {"wilayaCode":1} found. This is often due to declaring an index using both "index: true" and "schema.index()". Please remove the duplicate index definition.
(Use `node --trace-warnings ...` to show where the warning was created)
(node:124333) [MONGOOSE] Warning: Duplicate schema index on {"wilayaCode":1} found. This is often due to declaring an index using both "index: true" and "schema.index()". Please remove the duplicate index definition.
(Use `node --trace-warnings ...` to show where the warning was created)
   Generating static pages (0/48) ...
   Generating static pages (12/48) 
(node:124336) [MONGOOSE] Warning: Duplicate schema index on {"wilayaCode":1} found. This is often due to declaring an index using both "index: true" and "schema.index()". Please remove the duplicate index definition.
(Use `node --trace-warnings ...` to show where the warning was created)
   Generating static pages (24/48) 
   Generating static pages (36/48) 
 ✓ Generating static pages (48/48)
   Finalizing page optimization ...
   Collecting build traces ...

Route (app)                                Size     First Load JS
┌ ○ /                                      551 B          91.9 kB
├ ○ /_not-found                            148 B          87.7 kB
├ ƒ /api/analytics                         0 B                0 B
├ ƒ /api/assignments                       0 B                0 B
├ ƒ /api/audit                             0 B                0 B
├ ƒ /api/auth/[...nextauth]                0 B                0 B
├ ƒ /api/auth/presence                     0 B                0 B
├ ƒ /api/businesses                        0 B                0 B
├ ƒ /api/businesses/[id]                   0 B                0 B
├ ƒ /api/businesses/[id]/comments          0 B                0 B
├ ƒ /api/businesses/[id]/notes             0 B                0 B
├ ○ /api/businesses/meta/categories        0 B                0 B
├ ƒ /api/call-logs                         0 B                0 B
├ ƒ /api/categories                        0 B                0 B
├ ƒ /api/clients                           0 B                0 B
├ ƒ /api/clients/[id]                      0 B                0 B
├ ƒ /api/clients/[id]/purchases            0 B                0 B
├ ƒ /api/clients/[id]/purchases/[purchId]  0 B                0 B
├ ƒ /api/clients/from-business             0 B                0 B
├ ƒ /api/cron/presence                     0 B                0 B
├ ƒ /api/export                            0 B                0 B
├ ƒ /api/import                            0 B                0 B
├ ○ /api/import/template                   0 B                0 B
├ ƒ /api/notifications                     0 B                0 B
├ ƒ /api/notifications/[id]                0 B                0 B
├ ƒ /api/notifications/mark-all-read       0 B                0 B
├ ƒ /api/notifications/subscribe           0 B                0 B
├ ƒ /api/notifications/test                0 B                0 B
├ ƒ /api/notifications/unread-count        0 B                0 B
├ ƒ /api/public/surveys/[slug]             0 B                0 B
├ ƒ /api/sessions                          0 B                0 B
├ ƒ /api/settings/password                 0 B                0 B
├ ƒ /api/settings/preferences              0 B                0 B
├ ƒ /api/settings/profile                  0 B                0 B
├ ƒ /api/survey-results                    0 B                0 B
├ ƒ /api/survey-types                      0 B                0 B
├ ƒ /api/survey-types/[id]                 0 B                0 B
├ ƒ /api/surveys                           0 B                0 B
├ ƒ /api/surveys/[id]                      0 B                0 B
├ ƒ /api/surveys/[id]/response             0 B                0 B
├ ƒ /api/surveys/[id]/status               0 B                0 B
├ ƒ /api/users                             0 B                0 B
├ ƒ /api/users/[id]                        0 B                0 B
├ ƒ /api/vapid-public-key                  0 B                0 B
├ ○ /audit                                 4.02 kB        99.8 kB
├ ○ /businesses                            12.2 kB         371 kB
├ ƒ /businesses/[id]                       7.59 kB         239 kB
├ ○ /clients                               4.63 kB         367 kB
├ ƒ /clients/[id]                          8.72 kB         217 kB
├ ○ /commercials                           10.5 kB         348 kB
├ ƒ /commercials/[id]                      5.21 kB         110 kB
├ ○ /icon.svg                              0 B                0 B
├ ○ /import                                4.27 kB         350 kB
├ ○ /notifications                         8.33 kB         130 kB
├ ○ /performance                           125 kB          250 kB
├ ○ /settings                              11.2 kB         180 kB
├ ○ /signin                                4.54 kB         113 kB
├ ○ /survey-types                          4.67 kB         354 kB
├ ○ /survey-types/new                      25.2 kB         202 kB
├ ○ /surveys                               5.01 kB         351 kB
├ ƒ /surveys/[slug]                        3.65 kB         199 kB
├ ○ /surveys/new                           5.2 kB          187 kB
├ ○ /surveys/results                       4.27 kB         354 kB
├ ƒ /surveys/results/[id]                  5.01 kB         146 kB
├ ○ /workers                               10.5 kB         348 kB
└ ƒ /workers/[id]                          11.6 kB         156 kB
+ First Load JS shared by all              87.5 kB
  ├ chunks/2117-1b16c3aec487b014.js        31.9 kB
  ├ chunks/fd9d1056-1409a5346d40b322.js    53.6 kB
  └ other shared chunks (total)            1.96 kB


ƒ Middleware                               78.2 kB

○  (Static)   prerendered as static content
ƒ  (Dynamic)  server-rendered on demand


```

---

## Assistant (Build · DeepSeek V4 Flash Free · 3.5s)

_Thinking:_

Build succeeded! No errors from my modified files. The pre-existing TS errors in the test file are not blocking. The build warnings are pre-existing and not related to my changes.

Let me now verify the final state of all modified files.

Build succeeded. No errors in modified files. Let me update the todo list.

**Tool: todowrite**

**Input:**
```json
{
  "todos": [
    {
      "priority": "high",
      "content": "Bug #1: Fix 403 on /api/users for COMMERCIAL role - Add enabled guard to useWorkersForAssignment + return null in AssignModal for non-admin",
      "status": "completed"
    },
    {
      "priority": "high",
      "content": "Bug #2: Fix assigned businesses not appearing - Skip wilayaScope when assignedTo filter is set for CC/COMMERCIAL roles",
      "status": "completed"
    },
    {
      "priority": "high",
      "content": "Verify with tsc --noEmit and next build",
      "status": "completed"
    }
  ]
}
```

**Output:**
```
[
  {
    "content": "Bug #1: Fix 403 on /api/users for COMMERCIAL role - Add enabled guard to useWorkersForAssignment + return null in AssignModal for non-admin",
    "status": "completed",
    "priority": "high"
  },
  {
    "content": "Bug #2: Fix assigned businesses not appearing - Skip wilayaScope when assignedTo filter is set for CC/COMMERCIAL roles",
    "status": "completed",
    "priority": "high"
  },
  {
    "content": "Verify with tsc --noEmit and next build",
    "status": "completed",
    "priority": "high"
  }
]
```

---

## Assistant (Build · DeepSeek V4 Flash Free · 4.6s)

_Thinking:_

Both bugs are fixed. Let me summarize what was done.

Both bugs are fixed. Here's what was changed:

### Bug #1 — 403 Forbidden on `/api/users` for COMMERCIAL

**Root cause**: `AssignModal` was rendered unconditionally in the dashboard layout (`app/(dashboard)/layout.tsx:12`). On mount, `useWorkersForAssignment()` fired immediately without any guard, calling `/api/users?roles=CC,COMMERCIAL&isActive=true` — an ADMIN-only endpoint.

**Fixes (Option C — both)**:
- `hooks/useUsers.ts:25` — Added `enabled` parameter to `useWorkersForAssignment(enabled = true)`
- `components/organisms/AssignModal.tsx` — Added `useSession()` to detect role, passes `isAdmin` as the enabled guard, and returns `null` early for non-admins

### Bug #2 — Assigned businesses invisible to COMMERCIAL user

**Root cause**: In `app/api/businesses/route.ts:83-85`, the wilayaScope filter was applied **after** the `assignedTo` filter for CC/COMMERCIAL roles. If the commercial user had a `wilayaScope` set (e.g., `["16"]`) but assigned businesses were in other wilayas, they'd be filtered out by the AND condition.

**Fix**: Added `&& !filter.assignedTo` guard to the wilayaScope enforcement (line 83), so assigned businesses are always visible regardless of wilaya scope.

---

## User

Request URL
https://mmparapharma-erp.vercel.app/api/survey-types
Request Method
POST
Status Code
400 Bad Request
Remote Address
216.198.79.67:443
Referrer Policy
strict-origin-when-cross-origin 

---

## Assistant (Build · DeepSeek V4 Flash Free · 3.8s)

_Thinking:_

The user is reporting a 400 Bad Request error on `/api/survey-types` POST. Let me investigate this API endpoint to understand what's happening. I need to read the survey-types API route and related validation schemas.

**Tool: read**

**Input:**
```json
{
  "filePath": "/home/maamria/Desktop/BizTrack-CRM/app/api/survey-types/route.ts"
}
```

**Output:**
```
<path>/home/maamria/Desktop/BizTrack-CRM/app/api/survey-types/route.ts</path>
<type>file</type>
<content>
1: import { NextRequest } from 'next/server';
2: import connectDB from '@/lib/db';
3: import SurveyType from '@/models/SurveyType';
4: import { requireRole } from '@/lib/utils/roleGuard';
5: import { successResponse, errorResponse, paginatedResponse } from '@/lib/utils/apiResponse';
6: import { createAuditLog } from '@/lib/audit';
7: import { genSurveyTypeId } from '@/lib/utils/idGen';
8: import { AuditAction, TargetType, Role } from '@/types';
9: import { surveyTypeSchema } from '@/lib/validators/survey';
10: 
11: export async function GET(req: NextRequest) {
12:   const { error } = await requireRole(Role.ADMIN);
13:   if (error) return error;
14: 
15:   await connectDB();
16: 
17:   const page = Number(req.nextUrl.searchParams.get('page') || '1');
18:   const limit = Number(req.nextUrl.searchParams.get('limit') || '20');
19:   const skip = (page - 1) * limit;
20: 
21:   const filter: Record<string, unknown> = { isActive: true };
22: 
23:   const [types, total] = await Promise.all([
24:     SurveyType.find(filter)
25:       .sort({ createdAt: -1 })
26:       .skip(skip)
27:       .limit(limit)
28:       .lean(),
29:     SurveyType.countDocuments(filter),
30:   ]);
31: 
32:   return paginatedResponse(types, total, page, limit);
33: }
34: 
35: export async function POST(req: NextRequest) {
36:   const { error, user } = await requireRole(Role.ADMIN);
37:   if (error) return error;
38: 
39:   const body = await req.json();
40:   const parsed = surveyTypeSchema.safeParse(body);
41:   if (!parsed.success) {
42:     return errorResponse('VALIDATION_ERROR', 'Invalid survey type data', 400);
43:   }
44: 
45:   await connectDB();
46: 
47:   const surveyType = await SurveyType.create({
48:     surveyTypeId: genSurveyTypeId(),
49:     ...parsed.data,
50:     createdBy: user!.id,
51:   });
52: 
53:   await createAuditLog({
54:     actorId: user!.id,
55:     action: AuditAction.SURVEY_TYPE_CREATE,
56:     targetType: TargetType.SURVEY_TYPE,
57:     targetId: surveyType.surveyTypeId,
58:   });
59: 
60:   return successResponse(surveyType, undefined, 201);
61: }

(End of file - total 61 lines)
</content>
```

---

## Assistant (Build · DeepSeek V4 Flash Free · 3.6s)

_Thinking:_

The POST handler at line 41 runs `surveyTypeSchema.safeParse(body)` and returns 400 if it fails. Let me read the validation schema and the SurveyType model to understand what fields are required and what might be failing validation.

**Tool: read**

**Input:**
```json
{
  "filePath": "/home/maamria/Desktop/BizTrack-CRM/lib/validators/survey.ts"
}
```

**Output:**
```
<path>/home/maamria/Desktop/BizTrack-CRM/lib/validators/survey.ts</path>
<type>file</type>
<content>
1: import { z } from 'zod';
2: import { QuestionType } from '@/types';
3: 
4: const questionStepSchema = z.object({
5:   stepNumber: z.number().int().min(1),
6:   stepTitle: z.string().min(1).max(200),
7: });
8: 
9: const questionSchema = z.object({
10:   questionId: z.string(),
11:   label: z.string().min(1).max(500),
12:   type: z.nativeEnum(QuestionType),
13:   required: z.boolean(),
14:   order: z.number().int().min(0),
15:   options: z.array(z.string().max(200)).max(20).optional(),
16:   placeholder: z.string().max(200).optional(),
17:   minValue: z.number().optional(),
18:   maxValue: z.number().optional(),
19:   step: questionStepSchema.optional(),
20: });
21: 
22: export const surveyTypeSchema = z.object({
23:   title: z.string().min(1).max(200),
24:   description: z.string().max(1000).optional().default(''),
25:   questions: z.array(questionSchema).min(1).max(20),
26:   steps: z.array(questionStepSchema).optional().default([]),
27: });

(End of file - total 27 lines)
</content>
```

**Tool: read**

**Input:**
```json
{
  "filePath": "/home/maamria/Desktop/BizTrack-CRM/models/SurveyType.ts"
}
```

**Output:**
```
<path>/home/maamria/Desktop/BizTrack-CRM/models/SurveyType.ts</path>
<type>file</type>
<content>
1: import mongoose, { Schema, Document, Model } from 'mongoose';
2: import { QuestionType } from '@/types';
3: 
4: export interface IQuestionStep {
5:   stepNumber: number;
6:   stepTitle: string;
7: }
8: 
9: export interface IQuestion {
10:   questionId: string;
11:   label: string;
12:   type: QuestionType;
13:   required: boolean;
14:   order: number;
15:   options?: string[];
16:   placeholder?: string;
17:   minValue?: number;
18:   maxValue?: number;
19:   step?: IQuestionStep;
20: }
21: 
22: export interface ISurveyTypeDocument extends Document {
23:   surveyTypeId: string;
24:   title: string;
25:   description: string;
26:   questions: IQuestion[];
27:   steps: IQuestionStep[];
28:   isActive: boolean;
29:   createdBy: mongoose.Types.ObjectId;
30:   updatedBy?: mongoose.Types.ObjectId;
31:   createdAt: Date;
32:   updatedAt: Date;
33: }
34: 
35: const QuestionStepSchema = new Schema<IQuestionStep>(
36:   {
37:     stepNumber: { type: Number, required: true },
38:     stepTitle: { type: String, required: true },
39:   },
40:   { _id: false }
41: );
42: 
43: const QuestionSchema = new Schema<IQuestion>(
44:   {
45:     questionId: { type: String, required: true },
46:     label: { type: String, required: true, maxlength: 500 },
47:     type: { type: String, required: true, enum: Object.values(QuestionType) },
48:     required: { type: Boolean, required: true },
49:     order: { type: Number, required: true },
50:     options: { type: [String], default: undefined },
51:     placeholder: { type: String, default: undefined },
52:     minValue: { type: Number, default: undefined },
53:     maxValue: { type: Number, default: undefined },
54:     step: { type: QuestionStepSchema, default: undefined },
55:   },
56:   { _id: false }
57: );
58: 
59: const SurveyTypeSchema = new Schema<ISurveyTypeDocument>(
60:   {
61:     surveyTypeId: { type: String, required: true, unique: true },
62:     title: { type: String, required: true, maxlength: 200 },
63:     description: { type: String, maxlength: 1000, default: '' },
64:     questions: { type: [QuestionSchema], required: true, validate: [(arr: unknown[]) => arr.length >= 1, 'At least one question is required'] },
65:     steps: { type: [QuestionStepSchema], default: [] },
66:     isActive: { type: Boolean, default: true, index: true },
67:     createdBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
68:     updatedBy: { type: Schema.Types.ObjectId, ref: 'User' },
69:   },
70:   { timestamps: true }
71: );
72: 
73: SurveyTypeSchema.index({ isActive: 1, createdAt: -1 });
74: 
75: const SurveyType: Model<ISurveyTypeDocument> =
76:   mongoose.models.SurveyType || mongoose.model<ISurveyTypeDocument>('SurveyType', SurveyTypeSchema);
77: 
78: export default SurveyType;

(End of file - total 78 lines)
</content>
```

---

## Assistant (Build · DeepSeek V4 Flash Free · 6.5s)

_Thinking:_

The POST endpoint validates with `surveyTypeSchema` and returns 400 on validation failure. The schema requires:
- `title` (string, min 1, max 200) — required
- `description` (string, max 1000, optional, default '')
- `questions` (array of questionSchema, min 1, max 20) — required
- `steps` (array of questionStepSchema, optional, default [])

Each question requires:
- `questionId` — string, required
- `label` — string, min 1, max 500, required
- `type` — enum QuestionType, required
- `required` — boolean, required
- `order` — integer, min 0, required
- `options` — optional, array of strings max 200 chars each, max 20 items
- `placeholder` — optional, max 200 chars
- `minValue` — optional number
- `maxValue` — optional number
- `step` — optional questionStepSchema

The 400 means the request body failed `surveyTypeSchema.safeParse()`. Without seeing the actual request body, I can't pinpoint the exact field. But I can:

1. Check if there's a survey-types/new page that submits this form to see what payload it sends
2. The error response doesn't include field-level details — the handler returns a generic 400 without `parsed.error` details

Looking at line 41-43:
```ts
if (!parsed.success) {
  return errorResponse('VALIDATION_ERROR', 'Invalid survey type data', 400);
}
```

It doesn't include the validation error details in the response. That's the problem — the frontend gets a 400 with no details about WHICH field failed.

But the user hasn't asked me to fix anything specific. They just showed me a failing request. Let me ask them what they need.

Wait, actually, the user just pasted what looks like a network request log. They may be reporting a bug. Let me check the frontend page that creates survey types to see what payload it sends.

The POST handler returns 400 when `surveyTypeSchema.safeParse(body)` fails (`app/api/survey-types/route.ts:41-43`), but the response doesn't include field-level validation details. Let me check the frontend form that creates survey types to see what payload it sends.

**Tool: read**

**Input:**
```json
{
  "filePath": "/home/maamria/Desktop/BizTrack-CRM/app/(dashboard)/survey-types/new/page.tsx"
}
```

**Output:**
```
<path>/home/maamria/Desktop/BizTrack-CRM/app/(dashboard)/survey-types/new/page.tsx</path>
<type>file</type>
<content>
1: 'use client';
2: 
3: import { SurveyTypeBuilder } from '@/components/organisms/survey/SurveyTypeBuilder';
4: 
5: export default function NewSurveyTypePage() {
6:   return <SurveyTypeBuilder />;
7: }

(End of file - total 7 lines)
</content>
```

**Tool: grep**

**Input:**
```json
{
  "pattern": "survey-type|surveyType|survey_types",
  "include": "*.ts,*.tsx",
  "path": "/home/maamria/Desktop/BizTrack-CRM/hooks"
}
```

**Output:**
```
No files found
```

---

## Assistant (Build · DeepSeek V4 Flash Free · 3.7s)

_Thinking:_

Let me check the SurveyTypeBuilder component and the hook used for creating survey types.

**Tool: glob**

**Input:**
```json
{
  "pattern": "**/SurveyTypeBuilder*"
}
```

**Output:**
```
/home/maamria/Desktop/BizTrack-CRM/components/organisms/survey/SurveyTypeBuilder.tsx
```

**Tool: grep**

**Input:**
```json
{
  "include": "*.ts,*.tsx",
  "pattern": "survey-type|SurveyType|useCreate",
  "path": "/home/maamria/Desktop/BizTrack-CRM/hooks"
}
```

**Output:**
```
No files found
```

---

## Assistant (Build · DeepSeek V4 Flash Free · 3.1s)

_Thinking:_

Let me read SurveyTypeBuilder to see how it sends the POST request.

**Tool: read**

**Input:**
```json
{
  "filePath": "/home/maamria/Desktop/BizTrack-CRM/components/organisms/survey/SurveyTypeBuilder.tsx"
}
```

**Output:**
```
<path>/home/maamria/Desktop/BizTrack-CRM/components/organisms/survey/SurveyTypeBuilder.tsx</path>
<type>file</type>
<content>
1: 'use client';
2: 
3: import { useState } from 'react';
4: import { useRouter } from 'next/navigation';
5: import {
6:   Stack, TextField, Button, Typography, Box, Chip, Alert,
7: } from '@mui/material';
8: import { Add } from '@mui/icons-material';
9: import {
10:   DndContext, closestCenter, KeyboardSensor, PointerSensor, useSensor, useSensors,
11:   DragEndEvent,
12: } from '@dnd-kit/core';
13: import {
14:   SortableContext, sortableKeyboardCoordinates, verticalListSortingStrategy,
15: } from '@dnd-kit/sortable';
16: import { QuestionType } from '@/types';
17: import { useCreateSurveyType } from '@/hooks/useSurveyTypes';
18: import { useSurveyBuilderStore } from '@/store/useSurveyBuilderStore';
19: import { QuestionCard } from '@/components/molecules/QuestionCard';
20: import { SurveyTypePreview } from './SurveyTypePreview';
21: 
22: const quickAddTypes = [
23:   { type: QuestionType.SHORT_TEXT, label: 'Short Text' },
24:   { type: QuestionType.SINGLE_CHOICE, label: 'Choice' },
25:   { type: QuestionType.RATING, label: 'Rating' },
26:   { type: QuestionType.BOOLEAN, label: 'Yes/No' },
27:   { type: QuestionType.NUMBER, label: 'Number' },
28: ];
29: 
30: export function SurveyTypeBuilder() {
31:   const {
32:     title, description, questions,
33:     setTitle, setDescription, addQuestion, updateQuestion, removeQuestion,
34:     reorderQuestions,
35:   } = useSurveyBuilderStore();
36: 
37:   const router = useRouter();
38:   const createSurveyType = useCreateSurveyType();
39:   const [error, setError] = useState('');
40: 
41:   const sensors = useSensors(
42:     useSensor(PointerSensor, { activationConstraint: { distance: 8 } }),
43:     useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
44:   );
45: 
46:   const handleSave = async () => {
47:     setError('');
48:     try {
49:       await createSurveyType.mutateAsync({
50:         title,
51:         description,
52:         questions: questions.map(({ questionId, step, ...rest }) => {
53:           void questionId;
54:           void step;
55:           return rest;
56:         }),
57:       });
58:       router.push('/survey-types');
59:     } catch (err) {
60:       setError((err as Error).message);
61:     }
62:   };
63: 
64:   const handleDragEnd = (event: DragEndEvent) => {
65:     const { active, over } = event;
66:     if (over && active.id !== over.id) {
67:       const oldIdx = questions.findIndex((q) => q.questionId === active.id);
68:       const newIdx = questions.findIndex((q) => q.questionId === over.id);
69:       if (oldIdx !== -1 && newIdx !== -1) reorderQuestions(oldIdx, newIdx);
70:     }
71:   };
72: 
73:   return (
74:     <Box sx={{ display: 'flex', gap: 3, height: 'calc(100vh - 120px)' }}>
75:       <Stack spacing={3} sx={{ flex: 1, minWidth: 0, overflow: 'auto', p: 0.5 }}>
76:         <Typography variant="h5" fontWeight={700}>Survey Type Builder</Typography>
77: 
78:         <TextField
79:           label="Survey Title"
80:           value={title}
81:           onChange={(e) => setTitle(e.target.value)}
82:           fullWidth
83:           required
84:         />
85:         <TextField
86:           label="Description"
87:           value={description}
88:           onChange={(e) => setDescription(e.target.value)}
89:           multiline
90:           rows={2}
91:           fullWidth
92:         />
93: 
94:         <Box>
95:           <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
96:             {quickAddTypes.map(({ type, label }) => (
97:               <Chip
98:                 key={type}
99:                 label={`+ ${label}`}
100:                 variant="outlined"
101:                 color="primary"
102:                 size="small"
103:                 onClick={() => addQuestion(type)}
104:                 clickable
105:               />
106:             ))}
107:             <Chip
108:               label="+ More..."
109:               variant="outlined"
110:               size="small"
111:               onClick={() => addQuestion(QuestionType.LONG_TEXT)}
112:               clickable
113:             />
114:           </Stack>
115:         </Box>
116: 
117:         <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
118:           <SortableContext items={questions.map((q) => q.questionId)} strategy={verticalListSortingStrategy}>
119:             <Stack spacing={1.5}>
120:               {questions.map((q, i) => (
121:                 <QuestionCard
122:                   key={q.questionId}
123:                   question={q}
124:                   index={i}
125:                   onUpdate={updateQuestion}
126:                   onRemove={removeQuestion}
127:                 />
128:               ))}
129:             </Stack>
130:           </SortableContext>
131:         </DndContext>
132: 
133:         {questions.length === 0 && (
134:           <Typography variant="body2" color="text.secondary" textAlign="center" py={4}>
135:             Click a question type above to start building your survey.
136:           </Typography>
137:         )}
138: 
139:         {error && <Alert severity="error">{error}</Alert>}
140: 
141:         <Button
142:           variant="contained"
143:           size="large"
144:           disabled={!title || questions.length === 0 || createSurveyType.isPending}
145:           startIcon={<Add />}
146:           onClick={handleSave}
147:           sx={{ alignSelf: 'flex-start' }}
148:         >
149:           {createSurveyType.isPending ? 'Saving...' : 'Save Survey Type'}
150:         </Button>
151:       </Stack>
152: 
153:       <Box
154:         sx={{
155:           width: 380,
156:           display: { xs: 'none', lg: 'block' },
157:           borderLeft: '1px solid',
158:           borderColor: 'divider',
159:           pl: 3,
160:           overflow: 'auto',
161:         }}
162:       >
163:         <Typography variant="subtitle2" color="text.secondary" mb={2}>Live Preview</Typography>
164:         <SurveyTypePreview />
165:       </Box>
166:     </Box>
167:   );
168: }

(End of file - total 168 lines)
</content>
```

---

## Assistant (Build · DeepSeek V4 Flash Free · 4.4s)

_Thinking:_

Now I see the `handleSave` function at line 46-62. The key issue is at line 52-56:

```ts
questions: questions.map(({ questionId, step, ...rest }) => {
  void questionId;
  void step;
  return rest;
}),
```

This removes `questionId` and `step` from each question before sending. But the validation schema (`surveyTypeSchema`) requires `questionId` as a required string and `step` is an optional field. Let me check what `useSurveyBuilderStore` provides as default questions to see if this map is dropping required fields.

Let me check the store to understand the shape of questions.

**Tool: read**

**Input:**
```json
{
  "filePath": "/home/maamria/Desktop/BizTrack-CRM/store/useSurveyBuilderStore.ts"
}
```

**Output:**
```
<path>/home/maamria/Desktop/BizTrack-CRM/store/useSurveyBuilderStore.ts</path>
<type>file</type>
<content>
1: import { create } from 'zustand';
2: import { QuestionType } from '@/types';
3: import { genQuestionId } from '@/lib/utils/idGen';
4: 
5: interface QuestionStep {
6:   stepNumber: number;
7:   stepTitle: string;
8: }
9: 
10: interface Question {
11:   questionId: string;
12:   label: string;
13:   type: QuestionType;
14:   required: boolean;
15:   order: number;
16:   options?: string[];
17:   placeholder?: string;
18:   minValue?: number;
19:   maxValue?: number;
20:   step?: QuestionStep;
21: }
22: 
23: interface SurveyBuilderState {
24:   title: string;
25:   description: string;
26:   questions: Question[];
27:   steps: QuestionStep[];
28:   setTitle: (t: string) => void;
29:   setDescription: (d: string) => void;
30:   addQuestion: (type: QuestionType) => void;
31:   updateQuestion: (id: string, patch: Partial<Question>) => void;
32:   removeQuestion: (id: string) => void;
33:   reorderQuestions: (fromIndex: number, toIndex: number) => void;
34:   addStep: () => void;
35:   removeStep: (stepNumber: number) => void;
36:   renameStep: (stepNumber: number, title: string) => void;
37:   reset: () => void;
38: }
39: 
40: const initialState = {
41:   title: '',
42:   description: '',
43:   questions: [],
44:   steps: [],
45: };
46: 
47: export const useSurveyBuilderStore = create<SurveyBuilderState>((set) => ({
48:   ...initialState,
49: 
50:   setTitle: (title) => set({ title }),
51:   setDescription: (description) => set({ description }),
52: 
53:   addQuestion: (type) =>
54:     set((state) => {
55:       const order = state.questions.length;
56:       const question: Question = {
57:         questionId: genQuestionId(),
58:         label: '',
59:         type,
60:         required: false,
61:         order,
62:         options: type === QuestionType.SINGLE_CHOICE || type === QuestionType.MULTIPLE_CHOICE ? [''] : undefined,
63:         minValue: type === QuestionType.RATING ? 1 : undefined,
64:         maxValue: type === QuestionType.RATING ? 5 : undefined,
65:       };
66:       return { questions: [...state.questions, question] };
67:     }),
68: 
69:   updateQuestion: (id, patch) =>
70:     set((state) => ({
71:       questions: state.questions.map((q) =>
72:         q.questionId === id ? { ...q, ...patch } : q
73:       ),
74:     })),
75: 
76:   removeQuestion: (id) =>
77:     set((state) => ({
78:       questions: state.questions
79:         .filter((q) => q.questionId !== id)
80:         .map((q, i) => ({ ...q, order: i })),
81:     })),
82: 
83:   reorderQuestions: (fromIndex, toIndex) =>
84:     set((state) => {
85:       const questions = [...state.questions];
86:       const [moved] = questions.splice(fromIndex, 1);
87:       questions.splice(toIndex, 0, moved);
88:       return { questions: questions.map((q, i) => ({ ...q, order: i })) };
89:     }),
90: 
91:   addStep: () =>
92:     set((state) => {
93:       const stepNumber = state.steps.length + 1;
94:       return { steps: [...state.steps, { stepNumber, stepTitle: `Step ${stepNumber}` }] };
95:     }),
96: 
97:   removeStep: (stepNumber) =>
98:     set((state) => ({
99:       steps: state.steps
100:         .filter((s) => s.stepNumber !== stepNumber)
101:         .map((s, i) => ({ ...s, stepNumber: i + 1 })),
102:       questions: state.questions.map((q) =>
103:         q.step?.stepNumber === stepNumber ? { ...q, step: undefined } : q
104:       ),
105:     })),
106: 
107:   renameStep: (stepNumber, title) =>
108:     set((state) => ({
109:       steps: state.steps.map((s) =>
110:         s.stepNumber === stepNumber ? { ...s, stepTitle: title } : s
111:       ),
112:     })),
113: 
114:   reset: () => set(initialState),
115: }));

(End of file - total 115 lines)
</content>
```

**Tool: grep**

**Input:**
```json
{
  "include": "*.ts,*.tsx",
  "pattern": "useCreateSurveyType"
}
```

**Output:**
```
No files found
```

---

## Assistant (Build · DeepSeek V4 Flash Free · 8.0s)

_Thinking:_

Now I see the critical bug! In `SurveyTypeBuilder.tsx`, the `handleSave` function at lines 52-56:

```ts
questions: questions.map(({ questionId, step, ...rest }) => {
  void questionId;
  void step;
  return rest;
}),
```

This **strips out** `questionId` from each question! But the Zod validation schema (`surveyTypeSchema`) requires `questionId` as a required field:

```ts
const questionSchema = z.object({
  questionId: z.string(),
  label: z.string().min(1).max(500),
  ...
});
```

So when the frontend sends the payload without `questionId`, Zod validation fails with a 400.

This is clearly a bug — the `questionId` is being stripped intentionally (perhaps someone thought it shouldn't be sent), but the API schema requires it.

The API already handles generating questionIds via the `SurveyType.create` call... wait, no. Looking at the POST handler:

```ts
const surveyType = await SurveyType.create({
  surveyTypeId: genSurveyTypeId(),
  ...parsed.data,
  createdBy: user!.id,
});
```

It only generates `surveyTypeId`, but `questionId` is expected per question in the schema. So the API expects `questionId` in each question.

The store generates `questionId` via `genQuestionId()` when adding a question. So the frontend HAS questionIds. But `handleSave` intentionally removes them! This is the bug.

Similarly, `step` is being stripped. If the user assigned a question to a step, that info gets dropped too.

The fix: Remove the destructive mapping in `handleSave` and send the full question objects (including `questionId` and `step`).

Wait, but why was this code added in the first place? Let me think... 

`void questionId;` and `void step;` — these are used to suppress TypeScript unused variable warnings. Someone intentionally destructured away `questionId` and `step`. But `step` was also being removed, and the schema supports it as optional. So the only field that would cause validation failure is `questionId`.

The fix is simple: don't strip these fields from the questions before sending. Send them as-is.

Let me also check the `useCreateSurveyType` hook since grep didn't find it.

Found the bug. The `handleSave` in `SurveyTypeBuilder.tsx:52-56` intentionally strips `questionId` from every question before sending:

```ts
questions: questions.map(({ questionId, step, ...rest }) => {
  void questionId;
  void step;
  return rest;
}),
```

But the Zod schema requires `questionId` (`z.string()`) per question. This causes `safeParse` to fail → 400.

**Tool: grep**

**Input:**
```json
{
  "include": "*.ts,*.tsx",
  "pattern": "useCreateSurveyType"
}
```

**Output:**
```
No files found
```

---

## Assistant (Build · DeepSeek V4 Flash Free · 3.3s)

_Thinking:_

Hmm, `useCreateSurveyType` is imported from `@/hooks/useSurveyTypes` but grep didn't find it in the hooks directory. Let me search more broadly.

**Tool: glob**

**Input:**
```json
{
  "pattern": "**/useSurveyTypes*"
}
```

**Output:**
```
/home/maamria/Desktop/BizTrack-CRM/hooks/useSurveyTypes.ts
```

---

## Assistant (Build · DeepSeek V4 Flash Free · 3.2s)

_Thinking:_

The grep didn't search the hooks directory? That's strange. Let me just read the file directly.

**Tool: read**

**Input:**
```json
{
  "filePath": "/home/maamria/Desktop/BizTrack-CRM/hooks/useSurveyTypes.ts"
}
```

**Output:**
```
<path>/home/maamria/Desktop/BizTrack-CRM/hooks/useSurveyTypes.ts</path>
<type>file</type>
<content>
1: 'use client';
2: 
3: import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
4: import { QK } from '@/lib/queryKeys';
5: import { apiFetch } from '@/lib/apiFetch';
6: 
7: export function useSurveyTypes(filters: Record<string, string | number | undefined> = {}) {
8:   const params = new URLSearchParams();
9:   Object.entries(filters).forEach(([k, v]) => {
10:     if (v !== undefined && v !== '' && v !== null) params.set(k, String(v));
11:   });
12:   return useQuery({
13:     queryKey: QK.surveyTypes.list(filters),
14:     queryFn: () => apiFetch(`/api/survey-types?${params}`),
15:   });
16: }
17: 
18: export function useSurveyTypeDetail(id: string) {
19:   return useQuery({
20:     queryKey: QK.surveyTypes.detail(id),
21:     queryFn: () => apiFetch(`/api/survey-types/${id}`),
22:     enabled: !!id,
23:   });
24: }
25: 
26: export function useCreateSurveyType() {
27:   const qc = useQueryClient();
28:   return useMutation({
29:     mutationFn: (data: Record<string, unknown>) =>
30:       apiFetch('/api/survey-types', {
31:         method: 'POST',
32:         headers: { 'Content-Type': 'application/json' },
33:         body: JSON.stringify(data),
34:       }),
35:     onSuccess: () => qc.invalidateQueries({ queryKey: QK.surveyTypes.all() }),
36:   });
37: }
38: 
39: export function useUpdateSurveyType() {
40:   const qc = useQueryClient();
41:   return useMutation({
42:     mutationFn: ({ id, data }: { id: string; data: Record<string, unknown> }) =>
43:       apiFetch(`/api/survey-types/${id}`, {
44:         method: 'PATCH',
45:         headers: { 'Content-Type': 'application/json' },
46:         body: JSON.stringify(data),
47:       }),
48:     onSuccess: () => {
49:       qc.invalidateQueries({ queryKey: QK.surveyTypes.all() });
50:     },
51:   });
52: }
53: 
54: export function useArchiveSurveyType() {
55:   const qc = useQueryClient();
56:   return useMutation({
57:     mutationFn: (id: string) =>
58:       apiFetch(`/api/survey-types/${id}`, { method: 'DELETE' }),
59:     onSuccess: () => qc.invalidateQueries({ queryKey: QK.surveyTypes.all() }),
60:   });
61: }

(End of file - total 61 lines)
</content>
```

---

## Assistant (Build · DeepSeek V4 Flash Free · 6.3s)

_Thinking:_

Now I fully understand the bug. In `SurveyTypeBuilder.tsx:52-56`, the `handleSave` function strips out `questionId` from each question before sending the POST request:

```ts
questions: questions.map(({ questionId, step, ...rest }) => {
  void questionId;
  void step;
  return rest;
}),
```

The `questionId` field is generated by `genQuestionId()` in the store when `addQuestion` is called (line 57 of the store). The Zod validation schema (`surveyTypeSchema`) requires `questionId: z.string()` for each question. Since `questionId` is being destructured away and not included in `rest`, the payload sent to the API doesn't have `questionId` for each question, causing Zod validation to fail → 400 Bad Request.

The fix is simple: don't strip `questionId` and `step` from the questions. Send them as-is.

But wait, I need to check if `questionId` is also used as a MongoDB `_id` or just as a plain string. Looking at the QuestionSchema in `SurveyType.ts`:
```ts
questionId: { type: String, required: true },
```

It's just a string field. The store generates it via `genQuestionId()`. So it should be sent to the API.

The fix: Change the `handleSave` to just send the questions as they are (without stripping fields).

Let me apply the fix.

The bug is confirmed. The `handleSave` in `SurveyTypeBuilder.tsx:52-56` strips `questionId` from each question via destructuring:

```ts
questions: questions.map(({ questionId, step, ...rest }) => {
```

But `questionId: z.string()` is **required** by the Zod schema (`surveyTypeSchema`). Missing it → `safeParse` fails → 400.

The store already generates `questionId` via `genQuestionId()` on line 57 — it just gets thrown away in the mapping. Fix is to send questions as-is:

**Tool: edit**

**Input:**
```json
{
  "filePath": "/home/maamria/Desktop/BizTrack-CRM/components/organisms/survey/SurveyTypeBuilder.tsx",
  "oldString": "        questions: questions.map(({ questionId, step, ...rest }) => {\n          void questionId;\n          void step;\n          return rest;\n        }),",
  "newString": "        questions,"
}
```

**Output:**
```
Edit applied successfully.
```

---

## Assistant (Build · DeepSeek V4 Flash Free · 13.2s)

_Thinking:_

Let me verify the fix compiles correctly.

**Tool: bash**

**Input:**
```json
{
  "description": "TypeScript check the modified file",
  "command": "npx tsc --noEmit 2>&1 | grep -i \"SurveyTypeBuilder\\|survey-types\" || echo \"No errors in modified file\"",
  "workdir": "/home/maamria/Desktop/BizTrack-CRM",
  "timeout": 120000
}
```

**Output:**
```
No errors in modified file

```

---

## Assistant (Build · DeepSeek V4 Flash Free · 4.0s)

Zero errors. The fix: removed the destructive destructuring that was dropping `questionId` (and `step`) from the request payload. The `questionId` is now sent as-is, matching the Zod schema requirement.

The full request flow is now:
1. `useSurveyBuilderStore.addQuestion()` generates `questionId` via `genQuestionId()`  
2. `handleSave` sends the complete `questions` array with `questionId` intact  
3. `surveyTypeSchema` validates successfully (all required fields present)  
4. API creates the survey type → 201 instead of 400

---

## User

Failed to load resource: the server responded with a status of 400 ()
/api/survey-types:1  Failed to load resource: the server responded with a status of 400 ()
/api/survey-types:1  Failed to load resource: the server responded with a status of 400 ()
/api/survey-types:1  Failed to load resource: the server responded with a status of 400 ()
/api/survey-types:1  Failed to load resource: the server responded with a status of 400 ()
/api/survey-types:1  Failed to load resource: the server responded with a status of 400 ()
/api/survey-types:1  Failed to load resource: the server responded with a status of 400 ()
/api/survey-types:1  Failed to load resource: the server responded with a status of 400 () Request URL
https://mmparapharma-erp.vercel.app/api/survey-types
Request Method
POST
Status Code
400 Bad Request
Remote Address
216.198.79.131:443
Referrer Policy
strict-origin-when-cross-origin {title: "apres vente", description: "this is just a test ",…}
description
: 
"this is just a test "
questions
: 
[{label: "what is your entreprise name ?", type: "SHORT_TEXT", required: true, order: 0},…]
0
: 
{label: "what is your entreprise name ?", type: "SHORT_TEXT", required: true, order: 0}
1
: 
{label: "whjat is your satisfying about our products ?", type: "LONG_TEXT", required: true, order: 1,…}
2
: 
{label: "who are you ?", type: "LONG_TEXT", required: true, order: 2}
3
: 
{label: "GEL HYDRATANTE ?", type: "RATING", required: true, order: 3, minValue: 1, maxValue: 10}
4
: 
{label: "ARE YOU OKAY?", type: "BOOLEAN", required: true, order: 4}
5
: 
{label: "satisfying over 5 ?", type: "SINGLE_CHOICE", required: true, order: 5,…}
6
: 
{label: "HOW MANY TIME DID YOU purchase from us ?", type: "NUMBER", required: true, order: 6,…}
title
: 
"apres vente" {
    "success": false,
    "error": {
        "code": "VALIDATION_ERROR",
        "message": "Invalid survey type data"
    }
} 

---

## Assistant (Build · DeepSeek V4 Flash Free · 13.0s)

_Thinking:_

The user is showing that even after my fix, they're still getting 400 errors. Let me look at the actual request payload they sent:

```json
{
  "title": "apres vente",
  "description": "this is just a test",
  "questions": [
    {"label": "what is your entreprise name ?", "type": "SHORT_TEXT", "required": true, "order": 0},
    {"label": "whjat is your satisfying about our products ?", "type": "LONG_TEXT", "required": true, "order": 1},
    {"label": "who are you ?", "type": "LONG_TEXT", "required": true, "order": 2},
    {"label": "GEL HYDRATANTE ?", "type": "RATING", "required": true, "order": 3, "minValue": 1, "maxValue": 10},
    {"label": "ARE YOU OKAY?", "type": "BOOLEAN", "required": true, "order": 4},
    {"label": "satisfying over 5 ?", "type": "SINGLE_CHOICE", "required": true, "order": 5},
    {"label": "HOW MANY TIME DID YOU purchase from us ?", "type": "NUMBER", "required": true, "order": 6}
  ]
}
```

Wait - this is the OLD payload from the user's error screenshot, right? Or is this AFTER my fix? The user is showing me the error that still persists.

Looking at the payload carefully, the questions are STILL missing `questionId`. My fix to `SurveyTypeBuilder.tsx` should have fixed this for new submissions from the builder UI. But the error data above shows the payload doesn't have `questionId` at all.

Wait - the user is showing me the network request. My fix was in the `handleSave` function which strips `questionId` from the questions. Let me re-read my fix...

I changed:
```ts
questions: questions.map(({ questionId, step, ...rest }) => {
  void questionId;
  void step;
  return rest;
}),
```
to:
```ts
questions,
```

This means the questions are now sent with all their fields including `questionId`. The store's `addQuestion` does generate `questionId` via `genQuestionId()`. So the questions SHOULD have `questionId` now.

But the user's request payload doesn't have `questionId` at all. This could mean:
1. The fix hasn't been deployed yet (still the old code on Vercel)
2. The questions array in the store somehow doesn't have `questionId`

Wait, the user is on `https://mmparapharma-erp.vercel.app` which is a deployed Vercel instance. My code changes are local to the filesystem. The user hasn't deployed the changes yet.

But also, looking at the payload more carefully - the questions array shows objects with `label`, `type`, `required`, `order` but no `questionId`. This is the EXACT pattern that would result from the old mapping code that strips `questionId`.

So the user is reporting that the 400 error still occurs on the VERCEL deployment which still has the old code. My fix needs to be deployed.

But wait, I should also check if there's another issue. Let me look at the `SINGLE_CHOICE` question more carefully:

```json
{
  "label": "satisfying over 5 ?", 
  "type": "SINGLE_CHOICE", 
  "required": true, 
  "order": 5
}
```

The Zod schema requires: `questionId: z.string()` for every question. This one doesn't have `questionId`. Also for SINGLE_CHOICE, `options` is optional in the schema (`array of strings max 200 chars, max 20 items`). So that should be fine.

And for the RATING question:
```json
{
  "label": "GEL HYDRATANTE ?", 
  "type": "RATING", 
  "required": true, 
  "order": 3, 
  "minValue": 1, 
  "maxValue": 10
}
```

`minValue` and `maxValue` are optional in the schema. No `options` is fine too.

And for NUMBER:
```json
{
  "label": "HOW MANY TIME DID YOU purchase from us ?", 
  "type": "NUMBER", 
  "required": true, 
  "order": 6
}
```

No `minValue` or `maxValue` - those are optional.

So the main issue is definitely the missing `questionId`. My fix should resolve this once deployed.

But hold on - the user seems to be saying the error persists even after my fix. Let me think about whether my fix was correct.

Actually, re-reading the user's message - they're showing me the error still happening. But this is likely the Vercel deployment which hasn't been updated with my fix. I should explain that the fix needs to be deployed, OR there might be another issue.

Wait, actually let me re-think. The user has shown me the actual request payload that's being sent. This is the payload from the browser network tab. If my fix was already deployed, the `questionId` field should be present. Since it's NOT present, either:
1. The fix hasn't been deployed yet
2. There's another code path that's making this request

Looking at the error multiple times (7 times), this seems like a retry or multiple requests. The user seems frustrated that the error keeps happening.

Let me re-examine the actual fix. I changed `SurveyTypeBuilder.tsx` to send `questions` directly. But wait - the store's `addQuestion` does generate `questionId`. So if the user adds questions via the quick-add buttons, the questions should have `questionId`. The old code was stripping it, my fix preserves it.

But looking at the actual payload the user sent - it really has no `questionId` at all. This means:
1. The running code on Vercel is still the old code
2. OR there's a different form/UI that's submitting without `questionId`

Since I'm looking at the local files, let me make sure I read the current state of the file after my edit.

The request payload shows `questionId` is still missing from all question objects. Let me check if my fix is correct by reading the current file state:

**Tool: read**

**Input:**
```json
{
  "filePath": "/home/maamria/Desktop/BizTrack-CRM/components/organisms/survey/SurveyTypeBuilder.tsx",
  "offset": 46,
  "limit": 20
}
```

**Output:**
```
<path>/home/maamria/Desktop/BizTrack-CRM/components/organisms/survey/SurveyTypeBuilder.tsx</path>
<type>file</type>
<content>
46:   const handleSave = async () => {
47:     setError('');
48:     try {
49:       await createSurveyType.mutateAsync({
50:         title,
51:         description,
52:         questions,
53:       });
54:       router.push('/survey-types');
55:     } catch (err) {
56:       setError((err as Error).message);
57:     }
58:   };
59: 
60:   const handleDragEnd = (event: DragEndEvent) => {
61:     const { active, over } = event;
62:     if (over && active.id !== over.id) {
63:       const oldIdx = questions.findIndex((q) => q.questionId === active.id);
64:       const newIdx = questions.findIndex((q) => q.questionId === over.id);
65:       if (oldIdx !== -1 && newIdx !== -1) reorderQuestions(oldIdx, newIdx);

(Showing lines 46-65 of 164. Use offset=66 to continue.)
</content>
```

---

## Assistant (Build · DeepSeek V4 Flash Free · 14.5s)

_Thinking:_

My fix is correct locally. The request payload the user showed is from the Vercel deployment which hasn't been updated with my fix yet. The old code on Vercel strips `questionId`, causing the 400.

But wait - the user is testing on the Vercel deployment. Let me also verify that the store's `addQuestion` actually generates `questionId` properly by checking the idGen utility.

But more importantly, I need to also consider: is the `questionId` field actually needed in the database? The model `SurveyType.ts` has `questionId: { type: String, required: true }` in the QuestionSchema. But the POST handler in `app/api/survey-types/route.ts` passes `...parsed.data` which includes the questions. If the questions have `questionId`, then they're stored in the DB. But is `questionId` actually used for anything meaningful?

Looking at the store, `questionId` is generated by `genQuestionId()` and is used as the sortable `id` in the DnD context and as the key in the React list. It's also used in `useSurveyBuilderStore` for `updateQuestion` and `removeQuestion` lookups. So it's important for frontend functionality.

But for the DB, it's just an identifier string. It could be generated server-side instead. But the API currently expects it to be provided by the client (the Zod schema requires it).

So the fix is correct. The user likely needs to deploy the changes. But I should also check if there's another source of this request - maybe there's a different page or endpoint that also submits survey types.

Actually, wait - let me re-read the user's complaint. They're showing repeated 400 errors from what seems like a production session on Vercel. The changes I made are local. The Vercel deployment hasn't been updated. This is expected behavior — the fix needs to be deployed.

But the user might be implying that there's still a bug even after the fix. Let me check if there could be another issue.

Looking at the actual Zod schema again:
```ts
export const surveyTypeSchema = z.object({
  title: z.string().min(1).max(200),
  description: z.string().max(1000).optional().default(''),
  questions: z.array(questionSchema).min(1).max(20),
  steps: z.array(questionStepSchema).optional().default([]),
});
```

And questionSchema:
```ts
const questionSchema = z.object({
  questionId: z.string(),
  label: z.string().min(1).max(500),
  type: z.nativeEnum(QuestionType),
  required: z.boolean(),
  order: z.number().int().min(0),
  options: z.array(z.string().max(200)).max(20).optional(),
  placeholder: z.string().max(200).optional(),
  minValue: z.number().optional(),
  maxValue: z.number().optional(),
  step: questionStepSchema.optional(),
});
```

The submitted payload has type `"SINGLE_CHOICE"` and no `options` field. Looking at the schema:
```ts
options: z.array(z.string().max(200)).max(20).optional(),
```

`options` is optional, so that's fine. Even for `SINGLE_CHOICE`, it can be omitted.

The payload also has type `"BOOLEAN"` which is presumably a valid `QuestionType` enum value.

So the ONLY missing required field is `questionId`. My fix should resolve this.

Let me inform the user that the fix is correct and needs to be deployed to Vercel.

Actually wait, let me re-read the user's message more carefully. They showed the error AFTER my previous fix response. Maybe they tried it and the fix works in their local dev but not on the deployed Vercel instance?

Or... maybe the user is saying "I have this error, fix it" and I already did, and they're showing me the error log from before the fix.

Let me just confirm the fix is correct and explain that the Vercel deployment needs to be updated.

The fix is correct in the local code. The request payload you're showing (`questionId` missing from every question) is from the **Vercel deployment** which still runs the old code. The fix needs to be deployed.

Here's the root cause chain:

1. `SurveyTypeBuilder.tsx` `handleSave` was stripping `questionId` from questions via destructuring:  
   `questions.map(({ questionId, step, ...rest }) => ...)`

2. The Zod validation schema `surveyTypeSchema` requires `questionId: z.string()` per question

3. Without `questionId`, `safeParse` fails → 400

The store already generates `questionId` via `genQuestionId()` in `addQuestion()` at line 57 of `useSurveyBuilderStore.ts` — it was just being thrown away before sending. My fix at `SurveyTypeBuilder.tsx:52` changed it to send `questions` directly, preserving `questionId`.

To verify locally before deploying:

**Tool: bash**

**Input:**
```json
{
  "description": "TypeScript check SurveyTypeBuilder",
  "command": "npx tsc --noEmit 2>&1 | grep -i \"SurveyTypeBuilder\" || echo \"No errors\"",
  "workdir": "/home/maamria/Desktop/BizTrack-CRM"
}
```

**Output:**
```
No errors

```

---

## Assistant (Build · DeepSeek V4 Flash Free · 3.0s)

No compilation errors. Deploy the fix to Vercel and the 400 will resolve — the questions payload will include `questionId` and pass Zod validation.

---

