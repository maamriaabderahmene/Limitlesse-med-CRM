# 09 — End-to-End Integration Checklist

## Prerequisites

- [ ] OpenWA VPS running with Docker Compose (see 02-openwa-vps-config)
- [ ] PostgreSQL and Redis running in Docker
- [ ] SSL certificate configured for `whatsapp.mmpharma.dev`
- [ ] Nginx reverse proxy configured
- [ ] API key created for CRM access
- [ ] Vercel environment variables set (see 08-crm-api-key-env-check)

## Step 1: Verify OpenWA is Healthy

```bash
curl https://whatsapp.mmpharma.dev/api/health
# Expected: { "status": "ok", "version": "..." }

curl -H "X-API-Key: $API_KEY" \
  https://whatsapp.mmpharma.dev/api/health/ready
# Expected: { "status": "ok" }
```

## Step 2: Create and Authenticate a Session

```bash
# Create session
curl -X POST https://whatsapp.mmpharma.dev/api/sessions \
  -H "X-API-Key: $API_KEY" \
  -H "Content-Type: application/json" \
  -d '{"name": "agent--mrahmdn5"}'

# Start session
curl -X POST https://whatsapp.mmpharma.dev/api/sessions/agent--mrahmdn5/start \
  -H "X-API-Key: $API_KEY"

# Get QR code
curl -H "X-API-Key: $API_KEY" \
  https://whatsapp.mmpharma.dev/api/sessions/agent--mrahmdn5/qr
# → Open in browser, scan with WhatsApp

# Wait 10-20 seconds, then check status
curl -H "X-API-Key: $API_KEY" \
  https://whatsapp.mmpharma.dev/api/sessions/agent--mrahmdn5
# Expected: { "status": "ready", "phone": "213667312853", ... }
```

## Step 3: Register CRM Webhook on OpenWA

```bash
curl -X POST https://whatsapp.mmpharma.dev/api/sessions/agent--mrahmdn5/webhooks \
  -H "X-API-Key: $API_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "url": "https://mmparapharma-erp.vercel.app/api/whatsapp/webhooks/inbound",
    "events": ["message.received", "message.ack", "session.status"],
    "secret": "'$(openssl rand -hex 32)'",
    "retryCount": 3
  }'
```

## Step 4: Test Plain Text Send via CRM

```bash
curl -X POST https://mmparapharma-erp.vercel.app/api/whatsapp/send \
  -H "Content-Type: application/json" \
  -H "Cookie: <session-cookie>" \
  -d '{"recipientPhone": "+213770922007", "message": "Hello from BizTrack CRM!"}'
```

Expected response:
```json
{ "success": true, "messageId": "true_xxx" }
```

If this fails, go back to 06-send-endpoint-debug.

## Step 5: Test Template Send via CRM

```bash
# First create template on OpenWA
curl -X POST https://whatsapp.mmpharma.dev/api/sessions/agent--mrahmdn5/templates \
  -H "X-API-Key: $API_KEY" \
  -H "Content-Type: application/json" \
  -d '{"name": "hello", "body": "Hello {{name}}! Welcome to BizTrack."}'

# Then send via CRM
curl -X POST https://mmparapharma-erp.vercel.app/api/whatsapp/send \
  -H "Content-Type: application/json" \
  -H "Cookie: <session-cookie>" \
  -d '{
    "recipientPhone": "+213770922007",
    "templateName": "hello",
    "variables": {"name": "User"},
    "recipientType": "client",
    "recipientId": "6a4e6bd12231e68163d44896"
  }'
```

## Step 6: Verify Conversations Page

1. Open `https://mmparapharma-erp.vercel.app/whatsapp/sessions`
2. Session should show as READY/CONNECTED
3. Click start → should connect
4. Open `https://mmparapharma-erp.vercel.app/whatsapp/conversations`
5. Should show chat list (not "No Session")
6. Click a chat → should show messages

## Step 7: Verify Inbound Messages

1. Send a WhatsApp message to the connected number from your phone
2. OpenWA receives it → fires webhook
3. CRM webhook handler persists it
4. Conversations page should show the new message (within SSE polling interval)

## Step 8: Verify Message Status Updates

1. Send a message from CRM
2. OpenWA sends via engine → fires `message.ack` webhook
3. CRM receives ACK → updates message status
4. Status should go: `pending → sent → delivered → read`

## Step 9: Test Campaign Flow

1. Go to `/whatsapp/campaigns`
2. Create a new campaign
3. Select a template
4. Select recipients
5. Launch campaign
6. Check campaign status updates

## Step 10: Test Webhook Resilience

```bash
# Stop the CRM inbound endpoint (simulate downtime)
# Send a message from WhatsApp
# Restart CRM inbound
# OpenWA should retry webhook delivery (up to 3 retries)
# Message should appear in conversations after retry
```

## Rollback Plan

If any step fails:

1. **Session bridge broken**: Revert `agent.session.service.ts` to original, sessions created via new API won't appear in conversations but old flow still works
2. **Send endpoint broken**: Revert `/api/whatsapp/send/route.ts` to original, use OpenWA API directly for testing
3. **Conversations broken**: Revert `useAgentSession.ts` to original whitelist
4. **Webhook flooding**: Disable webhook on OpenWA, revert to polling

## Health Check Script

```bash
#!/bin/bash
# whatsapp-health.sh — runs from VPS or CI

echo "=== WhatsApp Integration Health Check ==="

# 1. OpenWA reachable
echo -n "OpenWA health: "
curl -sf https://whatsapp.mmpharma.dev/api/health > /dev/null && echo "OK" || echo "FAIL"

# 2. API key valid
echo -n "API key valid: "
curl -sf -X POST https://whatsapp.mmpharma.dev/api/auth/validate \
  -H "X-API-Key: $OPENWA_API_KEY" > /dev/null && echo "OK" || echo "FAIL"

# 3. Session ready
echo -n "Session ready: "
curl -sf -H "X-API-Key: $OPENWA_API_KEY" \
  https://whatsapp.mmpharma.dev/api/sessions/agent--mrahmdn5 | grep -q '"status":"ready"' && echo "OK" || echo "FAIL"

# 4. CRM proxy
echo -n "CRM proxy reachable: "
curl -sf https://mmparapharma-erp.vercel.app/api/health > /dev/null && echo "OK" || echo "FAIL"

# 5. Webhook registered
echo -n "Webhook registered: "
curl -sf -H "X-API-Key: $OPENWA_API_KEY" \
  https://whatsapp.mmpharma.dev/api/sessions/agent--mrahmdn5/webhooks | grep -q '"url"' && echo "OK" || echo "FAIL"

echo "=== Done ==="
```
