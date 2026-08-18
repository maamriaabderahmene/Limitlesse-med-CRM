# 01 — Problem Overview

## What's Broken

| Issue | Symptom | Root Cause |
|-------|---------|------------|
| Conversations page shows "No Session" | User signed-in session status is Connected, but /whatsapp/conversations says sign in | `useAgentSession` hook resets state to null on pages not in its polling/check-once lists |
| Send message returns 500 | `POST /api/whatsapp/send` → `OpenWA Error 500: Internal server error` | Template "hello" likely missing on OpenWA WABA, or session not actually READY |
| Send-message 500 even for text | `POST /api/whatsapp/send` → 500 | `AgentSessionService.getLiveStatus()` returns null when session was created via new sessions API (no `WhatsAppSession` fallback) |
| Dual session models | Sessions created via new `/api/sessions` API don't appear in old conversations flow | `AgentWhatsAppSession` and `WhatsAppSession` are separate Mongoose models with no bridge |
| No real-time conversation sync | New messages don't appear until page refresh | Webhooks from OpenWA not wired to CRM's API for live updates |
| Media not proxied through CRM | Media URLs point directly to WhatsApp CDN | No media proxy endpoint in CRM |
| No Redis queue | Webhook delivery unreliable | OpenWA instance may lack Redis for Bull queue persistence |
| Templates fail to send as proper WhatsApp templates | Template "hello" returns 500 | CRM's `send-template` endpoint sends rendered text, not native WhatsApp Business API templates |

## Architecture Overview

```
┌──────────────────────┐     POST /api/whatsapp/send      ┌──────────────────────────────┐
│                      │ ──────────────────────────────►  │                              │
│   Browser (React)    │                                  │   Vercel (Next.js CRM)       │
│                      │ ◄────────────────────────────── │                              │
└──────────────────────┘     JSON Response               │  ┌────────────────────────┐  │
                                                          │  │ AgentSessionService    │  │
                                                          │  │  → AgentWhatsAppSession│  │
                                                          │  │  → WhatsAppSession     │  │
                                                          │  └────────────────────────┘  │
                                                          │  ┌────────────────────────┐  │
                                                          │  │ MessageService         │  │
                                                          │  │  → OpenWAClient        │  │
                                                          │  └────────────────────────┘  │
                                                          └──────────┬───────────────────┘
                                                                     │ HTTPS + X-API-Key
                                                                     ▼
┌──────────────────────────────────────────────────────────────────────────┐
│  VPS: whatsapp.mmpharma.dev                                              │
│                                                                          │
│  ┌─────────────────────┐  ┌──────────────┐  ┌────────────────────────┐  │
│  │ OpenWA (NestJS)     │  │ PostgreSQL   │  │ Redis (Bull Queue)     │  │
│  │ Port 2785           │  │ or SQLite    │  │ Webhook/Cache/Queue   │  │
│  │                     │  │              │  │                        │  │
│  │ Engine: wwebjs/     │  │ Sessions     │  │ Webhook retry queue    │  │
│  │ baileys via         │  │ Messages     │  │ Message send queue     │  │
│  │ ENGINE_TYPE         │  │ Templates    │  │ Cache: session status  │  │
│  └─────────────────────┘  └──────────────┘  └────────────────────────┘  │
│                                    │                                     │
│                                    ▼                                     │
│  ┌──────────────────────────────────────────────┐                       │
│  │ WhatsApp Web (Puppeteer / Baileys WebSocket) │                       │
│  └──────────────────────────────────────────────┘                       │
│                                    │                                     │
│                                    ▼                                     │
│                           ┌────────────────┐                             │
│                           │  WhatsApp      │                             │
│                           │  Servers       │                             │
│                           └────────────────┘                             │
└──────────────────────────────────────────────────────────────────────────┘
                                                                     │
                                                            Webhooks │ POST
                                                                     ▼
                                                  ┌────────────────────────┐
                                                  │ CRM Webhook Endpoint   │
                                                  │ /api/whatsapp/webhooks │
                                                  │ /inbound               │
                                                  └────────────────────────┘
```

## Key Files to Fix

| File | Problem | Fix |
|------|---------|-----|
| `hooks/useAgentSession.ts` | Page whitelist missing conversations/etc | Add all WhatsApp pages to CHECK_ONCE_PREFIXES |
| `lib/services/agent.session.service.ts` | No WhatsAppSession fallback | Add bridgeWhatsAppSession() query + status mapping |
| `lib/services/openwa.client.ts` | No retry, no error detail | Already has basic error wrapping |
| `lib/services/openwa.messages.ts` | Uses old client | Works but should use new OpenWAClient from lib/whatsapp |
| `app/api/whatsapp/send/route.ts` | Returns 500 on OpenWA errors | Need to check template existence |
| `app/(dashboard)/whatsapp/conversations/page.tsx` | No real-time updates | Needs webhook-based SSE or polling |
| VPS: OpenWA docker-compose | May lack Redis | Needs Redis for queues + webhooks |
| VPS: OpenWA .env | May have wrong ENGINE_TYPE | Configure for baileys (lower RAM) |
