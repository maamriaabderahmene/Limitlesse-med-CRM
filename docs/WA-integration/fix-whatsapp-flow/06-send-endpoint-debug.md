# 06 — Send Endpoint 500 Error Debug

## Problem

```
POST https://mmparapharma-erp.vercel.app/api/whatsapp/send
Status: 500
Response: {"success":false,"error":{"code":"INTERNAL","message":"OpenWA Error 500: Internal server error"}}
Payload: { recipientPhone: "+213770922007", templateName: "hello", variables: {} }
```

The 500 is coming from `whatsapp.mmpharma.dev` — the CRM proxy is working correctly, but the OpenWA server itself returns 500.

## Architecture Check

```
Browser → POST /api/whatsapp/send (CRM Next.js route)
  → requireAuth() checks JWT
  → AgentSessionService.getLiveStatus(userId) → finds session
  → MessageService.sendTemplate(sessionId, chatId, templateName, vars)
    → openwa.post("/sessions/{sessionId}/messages/send-template", body)
      → fetch("https://whatsapp.mmpharma.dev/api/sessions/.../messages/send-template", {
           headers: { "X-API-Key": OPENWA_API_KEY }
         })
      ← OpenWA returns 500
  ← CRM returns 500 to browser
```

The 500 IS from `whatsapp.mmpharma.dev`. The CRM proxy is transparent.

## Debugging Steps

### 1. Check if template "hello" exists on OpenWA

```bash
# From VPS or any machine with API key
curl -H "X-API-Key: $CRM_API_KEY" \
  https://whatsapp.mmpharma.dev/api/sessions/agent--mrahmdn5/templates

# Or create the template
curl -X POST -H "X-API-Key: $CRM_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "name": "hello",
    "body": "Hello {{name}}! Welcome to our service.",
    "header": "Welcome",
    "footer": "Powered by BizTrack"
  }' \
  https://whatsapp.mmpharma.dev/api/sessions/agent--mrahmdn5/templates
```

### 2. Check session is actually READY

```bash
curl -H "X-API-Key: $CRM_API_KEY" \
  https://whatsapp.mmpharma.dev/api/sessions/agent--mrahmdn5

# Expected: { "status": "ready", "phone": "213667312853", ... }
```

If status is anything other than `ready`, the session isn't authenticated:
- `created` / `initializing` — session not started
- `qr_ready` — needs QR scan
- `authenticating` — still connecting
- `disconnected` — needs restart
- `failed` — check `lastError` field

### 3. Check OpenWA logs for the actual error

```bash
docker compose logs --tail=100 openwa | grep -i "send-template\|error\|500"
```

The log will show the actual error, e.g.:
- "Template 'hello' not found"
- "Session not ready"
- "Message failed: number not on WhatsApp"
- "Engine error: [specific error]"

### 4. Try sending a plain text message instead

```json
{
  "recipientPhone": "+213770922007",
  "message": "Hello from BizTrack CRM"
}
```

If text works but template fails → template issue on OpenWA side.
If both fail → session/engine issue.

### 5. Check phone number format

The `normalize()` function in `openwa.messages.ts` converts `+213770922007` to `213770922007@c.us`. This is correct for OpenWA's chat ID format. Verify:

```bash
# Check if number exists on WhatsApp
curl -H "X-API-Key: $CRM_API_KEY" \
  https://whatsapp.mmpharma.dev/api/sessions/agent--mrahmdn5/contacts/check/213770922007
```

### 6. Direct API test (bypass CRM)

```bash
curl -X POST https://whatsapp.mmpharma.dev/api/sessions/agent--mrahmdn5/messages/send-text \
  -H "X-API-Key: $CRM_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{"chatId": "213770922007@c.us", "text": "Direct test from server"}'
```

### 7. Test send-template directly

```bash
# First create the template
curl -X POST -H "X-API-Key: $CRM_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{"name":"hello","body":"Hello {{name}}!"}' \
  https://whatsapp.mmpharma.dev/api/sessions/agent--mrahmdn5/templates

# Then send via template
curl -X POST https://whatsapp.mmpharma.dev/api/sessions/agent--mrahmdn5/messages/send-template \
  -H "X-API-Key: $CRM_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{"chatId": "213770922007@c.us", "templateName": "hello", "vars": {"name": "Test"}}'
```

## Common Causes & Fixes

| Cause | Symptom | Fix |
|-------|---------|-----|
| Template doesn't exist | OpenWA returns 500 on send-template | Create template via OpenWA API first |
| Session not READY | 500 from engine send | Check and restart session |
| Phone not on WhatsApp | Silent failure or 500 | Verify with contacts/check endpoint |
| BAQ (Business API) restriction | Template rejected | Template sending via unofficial API has limits — fall back to send-text |
| OpenWA unhandled exception | 500 with "Internal server error" | Check server logs, potentially a bug to report upstream |
| Missing Redis | Bull queue fails | Add Redis to docker-compose |
| Wrong API key | 401, not 500 | Regenerate key |
| `variables: {}` but template expects vars | 500 if empty vars cause crash | Always provide at least `{}` (should work) |

## Quick Workaround

If templates fail persistently, fall back to plain text with formatted content:

```typescript
// In the send route, catch the template error and fall back
if (templateName) {
  try {
    result = await MessageService.sendTemplate(...);
  } catch (err) {
    // Fall back to rendering locally and sending as text
    const rendered = renderTemplateLocally(templateName, variables);
    result = await MessageService.sendText(sessionId, chatId, rendered);
  }
}
```
