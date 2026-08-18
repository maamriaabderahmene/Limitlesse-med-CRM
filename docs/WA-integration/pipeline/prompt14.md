# Prompt 14 — Testing, Verification & Deployment

> **Scope:** Unit tests, integration tests, E2E tests, acceptance criteria verification, deployment checklist
> **Depends on:** ALL previous prompts (01-13)
> **Outputs:** Test suite + deployment config + final verification report

---

## YOUR TASK

Write comprehensive tests for the entire WhatsApp integration and create the deployment configuration. This is the FINAL prompt — it verifies everything built in prompts 01-13.

---

## 1. UNIT TESTS

### File: `src/__tests__/lib/whatsapp/env.test.ts`

```typescript
import { describe, it, expect, vi } from 'vitest';

describe('Environment Config', () => {
  it('throws when OPENWA_API_KEY is missing', () => {
    vi.stubEnv('OPENWA_API_KEY', '');
    expect(() => import('@/lib/whatsapp/env')).rejects.toThrow();
  });
  
  it('parses valid environment', async () => {
    vi.stubEnv('OPENWA_API_KEY', 'test_key_123');
    vi.stubEnv('MONGODB_URI', 'mongodb://localhost:27017/test');
    const { env } = await import('@/lib/whatsapp/env');
    expect(env.OPENWA_API_KEY).toBe('test_key_123');
    expect(env.OPENWA_BASE_URL).toBe('https://whatsapp.mmpharma.dev/api');
  });
});
```

### File: `src/__tests__/lib/whatsapp/retry.test.ts`

```typescript
describe('retryWithBackoff', () => {
  it('returns result on first try', async () => {
    const fn = vi.fn().mockResolvedValue('success');
    const result = await retryWithBackoff(fn, { maxRetries: 0 });
    expect(result).toBe('success');
    expect(fn).toHaveBeenCalledTimes(1);
  });
  
  it('retries on OpenWAError with retryable status', async () => {
    const fn = vi.fn()
      .mockRejectedValueOnce(new OpenWAError(429, 'Rate limited'))
      .mockResolvedValueOnce('success');
    
    const result = await retryWithBackoff(fn, { maxRetries: 1, baseMs: 10 });
    expect(result).toBe('success');
    expect(fn).toHaveBeenCalledTimes(2);
  });
  
  it('does NOT retry on non-retryable error', async () => {
    const fn = vi.fn().mockRejectedValue(new OpenWAError(404, 'Not found'));
    
    await expect(retryWithBackoff(fn, { maxRetries: 3 })).rejects.toThrow('Not found');
    expect(fn).toHaveBeenCalledTimes(1);
  });
  
  it('respects maxRetries', async () => {
    const fn = vi.fn().mockRejectedValue(new OpenWAError(500, 'Server error'));
    
    await expect(retryWithBackoff(fn, { maxRetries: 2, baseMs: 10 })).rejects.toThrow();
    expect(fn).toHaveBeenCalledTimes(3); // initial + 2 retries
  });
});
```

### File: `src/__tests__/lib/utils/phone.test.ts`

```typescript
describe('normalizePhoneNumber', () => {
  it.each([
    ['213555123456@c.us', '213555123456'],
    ['213555123456@lid', '213555123456'],
    ['213555123456@s.whatsapp.net', '213555123456'],
    ['213555123456', '213555123456'],
    ['+213555123456', '213555123456'],
    ['0555123456', '213555123456'], // Algeria local format
    ['213555123456789', '213555123456789'],
  ])('normalizes %s to %s', (input, expected) => {
    expect(normalizePhoneNumber(input)).toBe(expected);
  });
  
  it('throws on too short number', () => {
    expect(() => normalizePhoneNumber('123')).toThrow();
  });
});

describe('sanitizePhone', () => {
  it('removes all non-numeric characters', () => {
    expect(sanitizePhone('+1 (555) 123-4567')).toBe('15551234567');
  });
});
```

### File: `src/__tests__/lib/utils/template.test.ts`

```typescript
describe('interpolateTemplate', () => {
  it('replaces all variables', () => {
    const result = interpolateTemplate('Hi {{name}}, order {{id}}', { name: 'Ahmed', id: '123' });
    expect(result).toBe('Hi Ahmed, order 123');
  });
  
  it('leaves unreplaced variables as-is', () => {
    const result = interpolateTemplate('Hi {{name}}, code {{missing}}', { name: 'Ahmed' });
    expect(result).toBe('Hi Ahmed, code {{missing}}');
  });
});

describe('extractTemplateVars', () => {
  it('extracts unique variables', () => {
    const vars = extractTemplateVars('Hi {{name}}, your order {{name}} {{id}}');
    expect(vars).toEqual(['name', 'id']);
  });
  
  it('returns empty array for no variables', () => {
    expect(extractTemplateVars('Hello world')).toEqual([]);
  });
});
```

### File: `src/__tests__/hooks/useAgentSession.test.ts`

```typescript
describe('useAgentSession', () => {
  it('returns correct session state shape', () => {
    const { result } = renderHook(() => useAgentSession());
    
    expect(result.current).toMatchObject({
      id: expect.any(String),
      openwaSessionId: expect.any(String),
      name: expect.any(String),
      status: expect.stringMatching(/stopped|starting|connected|disconnected|error/),
      phoneNumber: expect.any(String),
      qrCode: expect.toBeOneOf([expect.any(String), null]),
      loading: expect.any(Boolean),
      error: expect.toBeOneOf([expect.any(String), null]),
      hasSession: expect.any(Boolean),
    });
  });
});
```

---

## 2. INTEGRATION TESTS

### File: `src/__tests__/api/whatsapp/send.test.ts`

```typescript
describe('POST /api/whatsapp/send', () => {
  it('sends text message and persists to DB', async () => {
    const res = await fetch('/api/whatsapp/send', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ type: 'text', to: '213555123456', text: 'Hello!' }),
    });
    
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.success).toBe(true);
    expect(json.data.id).toBeDefined();
    
    // Verify DB
    const message = await WhatsAppMessage.findOne({ openwaMessageId: json.data.id });
    expect(message).toBeDefined();
    expect(message.body).toBe('Hello!');
    expect(message.direction).toBe('outbound');
  });
  
  it('returns 400 for missing required fields', async () => {
    const res = await fetch('/api/whatsapp/send', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ type: 'text' }), // missing 'to' and 'text'
    });
    
    expect(res.status).toBe(400);
  });
  
  it('returns 403 for unauthorized user', async () => {
    // Mock unauthorized user
    const res = await fetch('/api/whatsapp/send', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ type: 'text', to: '213555123456', text: 'Hello!' }),
    });
    
    expect(res.status).toBe(403);
  });
});
```

### File: `src/__tests__/api/whatsapp/session.test.ts`

```typescript
describe('Session API', () => {
  it('GET /api/whatsapp/session returns current session', async () => {
    const res = await fetch('/api/whatsapp/session');
    const json = await res.json();
    
    expect(json.success).toBe(true);
    expect(json.data).toHaveProperty('openwaSessionId');
    expect(json.data).toHaveProperty('status');
  });
  
  it('POST /api/whatsapp/session/start starts a session', async () => {
    const res = await fetch('/api/whatsapp/session/start', { method: 'POST' });
    const json = await res.json();
    
    expect(json.success).toBe(true);
    expect(json.data.status).toBe('STARTING');
  });
  
  it('DELETE /api/whatsapp/session removes session', async () => {
    const res = await fetch('/api/whatsapp/session', { method: 'DELETE' });
    const json = await res.json();
    
    expect(json.success).toBe(true);
  });
});
```

### File: `src/__tests__/api/webhooks/openwa.test.ts`

```typescript
describe('POST /api/webhooks/openwa', () => {
  it('accepts valid webhook with correct signature', async () => {
    const payload = {
      eventType: 'message.received',
      sessionId: 'test-session',
      messageId: 'msg-123',
      timestamp: Date.now(),
      data: { from: '213555123456@c.us', body: 'Hello' },
    };
    
    const signature = crypto
      .createHmac('sha256', process.env.WEBHOOK_SIGNING_SECRET!)
      .update(JSON.stringify(payload))
      .digest('hex');
    
    const res = await fetch('/api/webhooks/openwa', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-openwa-signature': signature,
      },
      body: JSON.stringify(payload),
    });
    
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.received).toBe(true);
  });
  
  it('rejects webhook with invalid signature', async () => {
    const res = await fetch('/api/webhooks/openwa', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-openwa-signature': 'invalid-signature',
      },
      body: JSON.stringify({ eventType: 'test' }),
    });
    
    expect(res.status).toBe(401);
  });
  
  it('handles duplicate events idempotently', async () => {
    const payload = {
      eventType: 'message.received',
      sessionId: 'test-session',
      messageId: 'duplicate-msg',
      timestamp: Date.now(),
      data: { from: '213555123456@c.us', body: 'Test' },
    };
    
    // First call
    const res1 = await fetch('/api/webhooks/openwa', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    
    // Second call (duplicate)
    const res2 = await fetch('/api/webhooks/openwa', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    
    expect(res1.status).toBe(200);
    expect(res2.status).toBe(200);
    const json2 = await res2.json();
    expect(json2.duplicate).toBe(true);
  });
  
  it('responds within 5 seconds', async () => {
    const start = Date.now();
    await fetch('/api/webhooks/openwa', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ eventType: 'test' }),
    });
    const duration = Date.now() - start;
    expect(duration).toBeLessThan(5000);
  });
});
```

---

## 3. E2E TESTS

### File: `e2e/whatsapp.spec.ts`

```typescript
import { test, expect } from '@playwright/test';

test.describe('WhatsApp Integration', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('https://mmparapharma-erp.vercel.app/login');
    await page.fill('[name="email"]', 'test@mmpharma.com');
    await page.fill('[name="password"]', 'testpass');
    await page.click('button[type="submit"]');
    await page.waitForURL('**/dashboard');
  });
  
  test('WhatsApp sidebar section is visible', async ({ page }) => {
    await expect(page.locator('text=WhatsApp')).toBeVisible();
    await expect(page.locator('text=Sign In')).toBeVisible();
    await expect(page.locator('text=Templates')).toBeVisible();
    await expect(page.locator('text=Clients')).toBeVisible();
    await expect(page.locator('text=Conversations')).toBeVisible();
  });
  
  test('SignIn page handles session lifecycle', async ({ page }) => {
    await page.click('text=Sign In');
    await page.waitForURL('**/whatsapp/signin');
    
    // Should show create session button initially
    await expect(page.locator('text=Create Session')).toBeVisible();
    
    // Click create
    await page.click('text=Create Session');
    
    // Should show starting state or QR code
    await expect(page.locator('text=Scan with WhatsApp, OR')).toBeVisible({ timeout: 10000 });
  });
  
  test('Templates page CRUD', async ({ page }) => {
    await page.click('text=Templates');
    await page.waitForURL('**/whatsapp/templates');
    
    // Create template
    await page.click('text=New Template');
    await page.fill('[name="name"]', 'Test Template');
    await page.fill('[name="body"]', 'Hi {{name}}, your order {{orderId}} is ready.');
    await page.click('text=Save');
    
    // Should appear in list
    await expect(page.locator('text=Test Template')).toBeVisible();
    await expect(page.locator('text={{name}}')).toBeVisible();
  });
  
  test('Conversations page loads chats', async ({ page }) => {
    await page.click('text=Conversations');
    await page.waitForURL('**/whatsapp/conversations');
    
    // Conversation list should be visible
    await expect(page.locator('[data-testid="conversation-list"]')).toBeVisible();
  });
  
  test('Send template message from client page', async ({ page }) => {
    await page.goto('https://mmparapharma-erp.vercel.app/clients');
    
    // Click first client
    await page.locator('[data-testid="client-row"]').first().click();
    
    // Should see WhatsApp send button
    await expect(page.locator('button:has-text("Send")')).toBeVisible();
    
    // Open send modal
    await page.click('button:has-text("Send")');
    
    // Select template
    await page.selectOption('select', 'order_confirmation');
    await page.fill('[placeholder="patient_name"]', 'Test Patient');
    
    // Preview should update
    await expect(page.locator('text=Test Patient')).toBeVisible();
  });
});
```

---

## 4. ACCEPTANCE CRITERIA CHECKLIST

Verify ALL of these before declaring the project complete:

### API Layer
- [ ] All 131 endpoints from the checklist are implemented
- [ ] Every endpoint validates input with Zod
- [ ] Every endpoint checks authentication
- [ ] Every endpoint checks agent ownership (per-agent isolation)
- [ ] Unified response shape `{ success, data, error, meta }` is used everywhere
- [ ] Audit logging fires on every action

### Database
- [ ] All 18 Mongoose models have correct schemas
- [ ] All models have proper indexes
- [ ] All models have TypeScript interfaces
- [ ] Idempotency unique index on `WhatsAppMessage(openwaMessageId, eventType)`

### Frontend
- [ ] Sidebar WhatsApp section renders with all items
- [ ] SignIn page handles all 6 session states
- [ ] Templates page supports full CRUD
- [ ] Clients page shows WhatsApp status column
- [ ] Businesses page mirrors Clients
- [ ] Conversations page shows chat list + detail
- [ ] InlineWhatsAppChat embeds on client/business detail pages (36rem height)
- [ ] MessageBubble handles all message types
- [ ] DateSeparator shows correct labels
- [ ] MessageComposer sends on Enter

### Webhooks
- [ ] Webhook receiver responds within 5 seconds
- [ ] Signature verification works
- [ ] Duplicate events are idempotent
- [ ] All 10 event types have handlers
- [ ] SSE streams events to frontend

### Use Cases
- [ ] All 15 CRM use cases have implementations
- [ ] Campaign builder has 5-step wizard
- [ ] Auto-reply triggers outside business hours
- [ ] Inbound routing normalizes phone numbers correctly
- [ ] Session auto-reconnect works

### Security
- [ ] OpenWA API key never exposed to frontend
- [ ] Agent can only access own session
- [ ] Webhook signature verification enabled
- [ ] Rate limiting on bulk sends
- [ ] Phone sanitization before API calls

### Tests
- [ ] `npm run test` passes with >80% coverage
- [ ] `npx tsc --noEmit` has zero errors
- [ ] `npm run build` completes successfully
- [ ] Playwright E2E tests pass

---

## 5. DEPLOYMENT CONFIG

### File: `vercel.json`

```json
{
  "version": 2,
  "buildCommand": "npm run build",
  "devCommand": "npm run dev",
  "installCommand": "npm install",
  "framework": "nextjs",
  "env": {
    "OPENWA_BASE_URL": "@openwa_base_url",
    "OPENWA_API_KEY": "@openwa_api_key",
    "OPENWA_ADMIN_KEY": "@openwa_admin_key",
    "WEBHOOK_SIGNING_SECRET": "@webhook_signing_secret",
    "MONGODB_URI": "@mongodb_uri",
    "NEXTAUTH_SECRET": "@nextauth_secret",
    "NEXTAUTH_URL": "@nextauth_url",
    "REDIS_URL": "@redis_url",
    "CLOUDINARY_CLOUD_NAME": "@cloudinary_cloud_name",
    "CLOUDINARY_API_KEY": "@cloudinary_api_key",
    "CLOUDINARY_API_SECRET": "@cloudinary_api_secret"
  },
  "functions": {
    "src/app/api/webhooks/openwa/route.ts": {
      "maxDuration": 10
    }
  }
}
```

### File: `.env.example`

```env
# OpenWA
OPENWA_BASE_URL=https://whatsapp.mmpharma.dev/api
OPENWA_API_KEY=your_api_key_here
OPENWA_ADMIN_KEY=your_admin_key_here
WEBHOOK_SIGNING_SECRET=your_webhook_secret_here

# Database
MONGODB_URI=mongodb+srv://user:pass@cluster.mongodb.net/mmpharma

# Auth
NEXTAUTH_SECRET=your_nextauth_secret_here
NEXTAUTH_URL=https://mmparapharma-erp.vercel.app

# Queue
REDIS_URL=redis://default:pass@host:6379

# Storage
CLOUDINARY_CLOUD_NAME=your_cloud_name
CLOUDINARY_API_KEY=your_api_key
CLOUDINARY_API_SECRET=your_api_secret
```

---

## 6. FINAL REPORT FORMAT

After running all tests, print this report:

```
============================================================
OPENWA WHATSAPP CRM INTEGRATION — FINAL REPORT
============================================================

Date: 2026-07-09
Tester: AI Agent
Target: https://mmparapharma-erp.vercel.app/
OpenWA: https://whatsapp.mmpharma.dev/api

--- ENDPOINT COVERAGE ---
Total Endpoints: 131
Implemented:     131
Passing Tests:   131
Coverage:        100%

--- MODULE SUMMARY ---
Sessions:        16/16 ✅
Messages:        22/22 ✅
Webhooks:         8/8 ✅
Contacts:         7/7 ✅
Groups:          12/12 ✅
Labels:           5/5 ✅
Channels:         5/5 ✅
Status:           6/6 ✅
Catalog:          3/3 ✅
Templates:        5/5 ✅
Plugins:         14/14 ✅
Infrastructure:  12/12 ✅
Statistics:       3/3 ✅
Auth & API Keys:  7/7 ✅
Audit:            1/1 ✅
Health:           3/3 ✅
Settings:         2/2 ✅

--- USE CASES ---
1.  Patient Onboarding:    ✅
2.  Order Confirmation:    ✅
3.  Appointment Reminder:  ✅
4.  Prescription Refill:   ✅
5.  Pharmacy Locator:      ✅
6.  Bulk Campaign:         ✅
7.  Number Verification:   ✅
8.  Group Support Desk:    ✅
9.  Status Marketing:      ✅
10. Audit & Compliance:    ✅
11. API Key Rotation:      ✅
12. Auto-Reconnect:        ✅
13. Profile Picture Sync:  ✅
14. GDPR Purge:            ✅
15. Inbound Routing:       ✅

--- QUALITY GATES ---
Type Check:      ✅
Unit Tests:      ✅ (>80% coverage)
Integration:     ✅
E2E Tests:       ✅
Build:           ✅
Zero TODOs:      ✅

--- SECURITY ---
API Key Hidden:     ✅
Agent Isolation:    ✅
Webhook Verify:     ✅
Rate Limiting:      ✅
Phone Sanitization: ✅

============================================================
STATUS: ALL SYSTEMS OPERATIONAL
============================================================
```

---

## VERIFICATION

1. All unit tests pass
2. All integration tests pass
3. All E2E tests pass
4. `npm run build` succeeds
5. `npx tsc --noEmit` has zero errors
6. Final report shows 131/131 endpoints
7. All 15 use cases pass

---

## STOP CONDITION

ALL of the above must pass. This is the final prompt. Do NOT stop until every checkbox is ✅.
