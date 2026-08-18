# 08 — CRM Environment & API Key Configuration

## Critical Environment Variables

The CRM needs these environment variables set in Vercel:

| Variable | Value | Where Used |
|----------|-------|------------|
| `OPENWA_BASE_URL` | `https://whatsapp.mmpharma.dev` | `lib/services/openwa.config.ts`, `lib/whatsapp/env.ts` |
| `OPENWA_API_KEY` | The operator API key from OpenWA | All API calls to OpenWA |
| `OPENWA_WEBHOOK_SECRET` | Secret for webhook signature verification | Webhook inbound handler |
| `OPENWA_WEBHOOK_URL` | `https://mmparapharma-erp.vercel.app/api/whatsapp/webhooks/inbound` | OpenWA webhook registration |
| `NEXT_PUBLIC_WS_URL` | (Optional) WebSocket URL for real-time | SSE/WebSocket fallback |

## Verify Current Config

Check what the CRM is actually using:

```bash
# Test the OpenWA client config
curl https://mmparapharma-erp.vercel.app/api/health
# Check if openwa config is logged anywhere
```

Alternatively, check the deployed environment:

```bash
# Vercel CLI
vercel env ls
```

## Updating Vercel Environment Variables

```bash
# Using Vercel CLI
vercel env add OPENWA_BASE_URL production
# Paste: https://whatsapp.mmpharma.dev/api

vercel env add OPENWA_API_KEY production
# Paste: owa_k1_<your-key-here>

vercel env add OPENWA_WEBHOOK_SECRET production
# Paste: <your-webhook-secret>

vercel env remove OPENWA_BASE_URL preview  # if wrong value exists
```

Or set in Vercel dashboard:
1. Go to project → Settings → Environment Variables
2. Add each variable
3. Redeploy

## Getting the API Key from OpenWA

If you have the `API_MASTER_KEY`:

```bash
# Create an operator key for the CRM
curl -X POST https://whatsapp.mmpharma.dev/api/auth/api-keys \
  -H "X-API-Key: $API_MASTER_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "name": "biztrack-crm",
    "role": "operator",
    "allowedIps": []  # empty = no IP restriction
  }'

# Response contains the key ONCE:
# { "id": "...", "key": "owa_k1_xxx", ... }
```

If you already have the key but lost it, you can't retrieve the plaintext — create a new one and update Vercel.

## Verifying the API Key

```bash
# Validate the key
curl -X POST https://whatsapp.mmpharma.dev/api/auth/validate \
  -H "X-API-Key: owa_k1_xxx"

# Expected: { "valid": true, "role": "operator", ... }
```

## Testing the Full Connection

```bash
# 1. Test OpenWA health
curl https://whatsapp.mmpharma.dev/api/health

# 2. Test auth (should be public, no key needed)
curl https://whatsapp.mmpharma.dev/api/health/ready

# 3. Test CRM proxy
curl https://mmparapharma-erp.vercel.app/api/whatsapp/session \
  -H "Cookie: <session>"

# 4. Test message send (plain text)
curl -X POST https://mmparapharma-erp.vercel.app/api/whatsapp/send \
  -H "Content-Type: application/json" \
  -H "Cookie: <session>" \
  -d '{"recipientPhone": "+213770922007", "message": "Test from CRM"}'
```

## Common Configuration Errors

| Symptom | Cause | Fix |
|---------|-------|-----|
| `OpenWA Error 401` | `OPENWA_API_KEY` missing or wrong | Update env var, redeploy |
| `OpenWA Error 404` | Wrong `OPENWA_BASE_URL` path | Should be `.../api` or `...` without suffix depending on route format |
| Webhook 401 in OpenWA logs | `OPENWA_WEBHOOK_URL` wrong | Point at CRM's inbound endpoint |
| CORS error in browser | `CORS_ORIGINS` on OpenWA not set | Add `https://mmparapharma-erp.vercel.app` |
| QR not showing | Session bridge broken | Check `03-session-bridge-fix.md` |
