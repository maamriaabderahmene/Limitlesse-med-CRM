# WhatsApp CRM Workflows

CRM-specific use-case workflows for the OpenWA WhatsApp integration.

| # | Workflow | File | Description |
|---|----------|------|-------------|
| 1 | New Patient Onboarding | `new-patient-onboarding.ts` | Customer created in CRM → auto-check WhatsApp number → send welcome template → log audit |
| 2 | Order Confirmation | `order-confirmation.ts` | Order paid → send order-confirmation template → track status via webhook |
| 3 | Appointment Reminder | `appointment-reminder.ts` | Cron 24h before appointment → send reminder → handle "YES" reply |
| 4 | Prescription Refill | `prescription-refill.ts` | Refill due → send document (PDF prescription) → log audit |
| 5 | Pharmacy Locator | `pharmacy-locator.ts` | Inbound "where is nearest store?" → send location with branch details |
| 6 | Bulk Campaign | `bulk-campaign.ts` | Marketing campaign → CSV upload → queue via send-bulk → track progress |
| 7 | Number Verification | `number-verification.ts` | Before campaign: check each number's WhatsApp registration status |
| 8 | Group Support Desk | `group-support-desk.ts` | Create group per specialty → assign staff as admins → persist to DB |
| 9 | Status Marketing | `status-marketing.ts` | Daily send promo image as WhatsApp status → log audit |
| 10 | Audit Compliance | `audit-compliance.ts` | Admin reviews audit log → drills into failures → re-sends failed messages |
| 11 | API Key Rotation | `api-key-rotation.ts` | Create new key → validate → return key (old key revocation separate) |
| 12 | Session Auto-Reconnect | `session-auto-reconnect.ts` | On session.disconnected webhook → auto-reconnect with exponential backoff |
| 13 | Profile Picture Sync | `profile-picture-sync.ts` | On contact open → fetch profile picture if not cached → store locally |
| 14 | GDPR Purge | `gdpr-purge.ts` | Customer deletion request → delete chat + remove from all DB collections |
| 15 | Inbound Routing | `inbound-routing.ts` | message.received → resolve @lid → link to CRM customer → route to queue |

## Usage

```typescript
import { handleOrderConfirmation } from '@/lib/workflows';

await handleOrderConfirmation({
  customer: { name: 'John Doe', phone: '212600000000' },
  orderId: 'ORD-123',
  total: 250.00,
});
```
