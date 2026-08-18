# Prompt 05 — Contacts & Groups (19 Endpoints)

> **Scope:** Contact sync, verification, profile pictures, block/unblock + Group CRUD, participants, invites
> **Depends on:** Prompt 01 (Foundation)
> **Outputs:** 19 API routes + service layer + UI components

---

## YOUR TASK

Implement all Contacts and Groups endpoints. Every endpoint must produce: DB model method, service class method, API route handler.

---

## ENDPOINT CHECKLIST

### CONTACTS (7 endpoints)

| # | Method | Path | DB | API | UI | UseCase |
|---|--------|------|----|-----|----|---------|
| 47 | GET | `/api/sessions/:sessionId/contacts` | ☐ | ☐ | ☐ | ☐ |
| 48 | GET | `/api/sessions/:sessionId/contacts/:contactId` | ☐ | ☐ | ☐ | ☐ |
| 49 | GET | `/api/sessions/:sessionId/contacts/check/:number` | ☐ | ☐ | ☐ | ☐ |
| 50 | GET | `/api/sessions/:sessionId/contacts/:contactId/profile-picture` | ☐ | ☐ | ☐ | ☐ |
| 51 | GET | `/api/sessions/:sessionId/contacts/:contactId/phone` | ☐ | ☐ | ☐ | ☐ |
| 52 | POST | `/api/sessions/:sessionId/contacts/:contactId/block` | ☐ | ☐ | ☐ | ☐ |
| 53 | DELETE | `/api/sessions/:sessionId/contacts/:contactId/block` | ☐ | ☐ | ☐ | ☐ |

### GROUPS (12 endpoints)

| # | Method | Path | DB | API | UI | UseCase |
|---|--------|------|----|-----|----|---------|
| 54 | GET | `/api/sessions/:sessionId/groups` | ☐ | ☐ | ☐ | ☐ |
| 55 | POST | `/api/sessions/:sessionId/groups` | ☐ | ☐ | ☐ | ☐ |
| 56 | GET | `/api/sessions/:sessionId/groups/:groupId` | ☐ | ☐ | ☐ | ☐ |
| 57 | POST | `/api/sessions/:sessionId/groups/:groupId/participants` | ☐ | ☐ | ☐ | ☐ |
| 58 | DELETE | `/api/sessions/:sessionId/groups/:groupId/participants` | ☐ | ☐ | ☐ | ☐ |
| 59 | POST | `/api/sessions/:sessionId/groups/:groupId/participants/promote` | ☐ | ☐ | ☐ | ☐ |
| 60 | POST | `/api/sessions/:sessionId/groups/:groupId/participants/demote` | ☐ | ☐ | ☐ | ☐ |
| 61 | PUT | `/api/sessions/:sessionId/groups/:groupId/subject` | ☐ | ☐ | ☐ | ☐ |
| 62 | PUT | `/api/sessions/:sessionId/groups/:groupId/description` | ☐ | ☐ | ☐ | ☐ |
| 63 | POST | `/api/sessions/:sessionId/groups/:groupId/leave` | ☐ | ☐ | ☐ | ☐ |
| 64 | GET | `/api/sessions/:sessionId/groups/:groupId/invite-code` | ☐ | ☐ | ☐ | ☐ |
| 65 | POST | `/api/sessions/:sessionId/groups/:groupId/invite-code/revoke` | ☐ | ☐ | ☐ | ☐ |

---

## CRM USE CASES

1. **Number Verification** — Bulk check if patients have WhatsApp before campaigns
2. **Group Support Desk** — Create support groups with patients
3. **Profile Picture Sync** — Cache contact photos for faster rendering
4. **Block Management** — Handle abusive patients

---

## IMPLEMENTATION DETAILS

### Service Layer: `src/lib/services/openwa.contacts.ts`

```typescript
export const ContactsService = {
  async list(sessionId: string, limit = 100, offset = 0) {
    return openwa.get(`/sessions/${sessionId}/contacts?limit=${limit}&offset=${offset}`);
  },
  async get(sessionId: string, contactId: string) {
    return openwa.get(`/sessions/${sessionId}/contacts/${contactId}`);
  },
  async check(sessionId: string, phoneNumber: string) {
    // Sanitize: strip all non-numeric characters
    const sanitized = phoneNumber.replace(/\D/g, '');
    return openwa.get(`/sessions/${sessionId}/contacts/check/${sanitized}`);
  },
  async getProfilePicture(sessionId: string, contactId: string, size: 'high' | 'low' = 'high') {
    return openwa.get(`/sessions/${sessionId}/contacts/${contactId}/profile-picture?size=${size}`);
  },
  async getPhoneNumber(sessionId: string, contactId: string) {
    return openwa.get(`/sessions/${sessionId}/contacts/${contactId}/phone`);
  },
  async block(sessionId: string, contactId: string) {
    return openwa.post(`/sessions/${sessionId}/contacts/${contactId}/block`);
  },
  async unblock(sessionId: string, contactId: string) {
    return openwa.delete(`/sessions/${sessionId}/contacts/${contactId}/block`);
  },
};
```

### Service Layer: `src/lib/services/openwa.groups.ts`

```typescript
export const GroupsService = {
  async list(sessionId: string, limit = 100, offset = 0) {
    return openwa.get(`/sessions/${sessionId}/groups?limit=${limit}&offset=${offset}`);
  },
  async create(sessionId: string, name: string, participants: string[]) {
    return openwa.post(`/sessions/${sessionId}/groups`, { name, participants });
  },
  async get(sessionId: string, groupId: string) {
    return openwa.get(`/sessions/${sessionId}/groups/${groupId}`);
  },
  async addParticipants(sessionId: string, groupId: string, participants: string[]) {
    return openwa.post(`/sessions/${sessionId}/groups/${groupId}/participants`, { participants });
  },
  async removeParticipants(sessionId: string, groupId: string, participants: string[]) {
    return openwa.delete(`/sessions/${sessionId}/groups/${groupId}/participants`, { participants });
  },
  async promote(sessionId: string, groupId: string, participants: string[]) {
    return openwa.post(`/sessions/${sessionId}/groups/${groupId}/participants/promote`, { participants });
  },
  async demote(sessionId: string, groupId: string, participants: string[]) {
    return openwa.post(`/sessions/${sessionId}/groups/${groupId}/participants/demote`, { participants });
  },
  async updateSubject(sessionId: string, groupId: string, subject: string) {
    return openwa.put(`/sessions/${sessionId}/groups/${groupId}/subject`, { subject });
  },
  async updateDescription(sessionId: string, groupId: string, description: string) {
    return openwa.put(`/sessions/${sessionId}/groups/${groupId}/description`, { description });
  },
  async leave(sessionId: string, groupId: string) {
    return openwa.post(`/sessions/${sessionId}/groups/${groupId}/leave`);
  },
  async getInviteCode(sessionId: string, groupId: string) {
    return openwa.get(`/sessions/${sessionId}/groups/${groupId}/invite-code`);
  },
  async revokeInviteCode(sessionId: string, groupId: string) {
    return openwa.post(`/sessions/${sessionId}/groups/${groupId}/invite-code/revoke`);
  },
};
```

### Contact Sync Job

**File:** `src/lib/jobs/contactSync.ts`

```typescript
export async function syncContacts(sessionId: string, openwaSessionId: string) {
  const contacts = await ContactsService.list(openwaSessionId, 1000);
  
  for (const contact of contacts) {
    await WhatsAppContact.findOneAndUpdate(
      { openwaId: contact.id, sessionId: openwaSessionId },
      {
        phone: contact.phone,
        pushName: contact.pushName,
        profilePicUrl: contact.profilePicUrl,
        isBlocked: contact.isBlocked ?? false,
        isBusiness: contact.isBusiness ?? false,
        updatedAt: new Date(),
      },
      { upsert: true }
    );
  }
  
  return contacts.length;
}
```

### Number Verification Flow

```typescript
// POST /api/whatsapp/check-numbers
// Body: { numbers: string[] }
// Returns: { valid: { number, name }[], invalid: string[] }

export async function POST(req: Request) {
  const user = await getAuthUser(req);
  const session = await AgentWhatsAppSession.findOne({ agentId: user.id });
  if (!session) return errorResponse('No session', 400);
  
  const { numbers } = await req.json();
  
  const valid: Array<{ number: string; name: string }> = [];
  const invalid: string[] = [];
  
  for (const number of numbers) {
    const sanitized = number.replace(/\D/g, '');
    try {
      const result = await ContactsService.check(session.openwaSessionId, sanitized);
      valid.push({ number: sanitized, name: result.name || 'Unknown' });
    } catch {
      invalid.push(sanitized);
    }
    // Rate limit: 100ms between checks
    await new Promise(r => setTimeout(r, 100));
  }
  
  return successResponse({ valid, invalid, totalChecked: numbers.length });
}
```

### Profile Picture Caching

```typescript
// GET /api/whatsapp/contacts/:contactId/profile-picture
// 1. Check S3/Cloudinary cache first
// 2. If not cached or older than 24h, fetch from OpenWA
// 3. Upload to S3 and return signed URL

export async function GET(req: Request, { params }: { params: { contactId: string } }) {
  const user = await getAuthUser(req);
  const session = await AgentWhatsAppSession.findOne({ agentId: user.id });
  
  // Check local cache
  const cached = await getCachedProfilePic(session.openwaSessionId, params.contactId);
  if (cached && cached.age < 86400000) {
    return successResponse({ url: cached.url, cached: true });
  }
  
  // Fetch from OpenWA
  const result = await ContactsService.getProfilePicture(session.openwaSessionId, params.contactId);
  
  // Upload to S3
  const url = await uploadToS3(result.url, `profiles/${session.openwaSessionId}/${params.contactId}.jpg`);
  
  return successResponse({ url, cached: false });
}
```

---

## VERIFICATION

1. All 7 Contacts methods call correct OpenWA endpoints
2. All 12 Groups methods call correct OpenWA endpoints
3. Phone numbers are sanitized before API calls
4. Contact sync updates MongoDB correctly
5. Profile pictures are cached with 24h TTL
6. Number verification splits valid/invalid correctly
7. `npx tsc --noEmit` passes

---

## STOP CONDITION

All 19 endpoint checkboxes ✅. Contact sync works, number verification works, group CRUD works.
