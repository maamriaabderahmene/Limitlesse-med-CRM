# promptvps.md — VPS Configuration for whatsapp.mmpharma.dev + CRM Deployment (UPDATED)

## Overview
This document configures the WhatsApp integration on a VPS running PM2 + Nginx, with the CRM deployed to the same VPS. The domain `whatsapp.mmpharma.dev` serves both the OpenWA instance and the CRM API.

**Last Updated:** 2026-09-01 — Webhook events expanded per OpenWA v0.23.x specification

---

## Part A — VPS: OpenWA (PM2 + Nginx)

### 1. Directory Structure
Create the OpenWA installation at `/var/www/openwa`:

```bash
mkdir -p /var/www/openwa/data
mkdir -p /var/www/openwa/media
chown -R $USER:$USER /var/www/openwa
```

### 2. PM2 Ecosystem Config (`/var/www/openwa/ecosystem.config.js`)

```js
module.exports = {
  apps: [
    {
      name: 'openwa',
      script: 'dist/main.js',       // or 'src/main.ts' if using ts-node
      cwd: '/var/www/openwa',
      instances: 1,                  // MUST be 1 — OpenWA is single-process
      exec_mode: 'fork',
      autorestart: true,
      watch: false,
      max_memory_restart: '1G',
      env: {
        NODE_ENV: 'production',
        PORT: 2785,
        // Database — SQLite for VPS deployment (no Redis/Postgres needed)
        DATABASE_TYPE: 'sqlite',
        DATABASE_SQLITE_PATH: './data/openwa.db',
        // Engine
        ENGINE_TYPE: 'whatsapp-web.js',
        SESSION_DATA_PATH: './.wwebjs_auth',
        PUPPETEER_EXECUTABLE_PATH: '/usr/bin/chromium-browser',
        PUPPETEER_HEADLESS: 'true',
        PUPPETEER_ARGS: '--no-sandbox,--disable-setuid-sandbox,--disable-dev-shm-usage',
        // Security — MUST match CRM's OPENWA_API_KEY
        API_MASTER_KEY: 'owa_k1_c1dd9909bf9eb5b005c0792d695c065cc045397883dc12b186d8249db4f3cff6',
        // Webhook settings
        WEBHOOK_TIMEOUT: '30000',
        WEBHOOK_RETRY_COUNT: '3',
        WEBHOOK_RETRY_DELAY: '5000',
        // SSRF — allow your CRM domain (Vercel or your VPS domain)
        SSRF_ALLOWED_HOSTS: 'mmparapharma-erp.vercel.app',
        // Storage
        STORAGE_TYPE: 'local',
        STORAGE_LOCAL_PATH: './media',
        STORAGE_LOCAL_BASE_URL: '/media',
        // Logging
        LOG_LEVEL: 'info',
      },
      env_production: {
        // Override for production if needed
        NODE_ENV: 'production',
      },
    },
  ],
};
```

After creating/editing:
```bash
pm2 reload ecosystem.config.js
pm2 save
pm2 startup   # ensures PM2 survives reboots (follow the output)
```

### 3. Nginx Config (`/etc/nginx/sites-available/openwa`)

Create symlink and enable:
```bash
ln -sf /etc/nginx/sites-available/openwa /etc/nginx/sites-enabled/openwa
nginx -t
systemctl reload nginx
```

```nginx
# /etc/nginx/sites-available/openwa
server {
    listen 80;
    server_name whatsapp.mmpharma.dev;
    # Redirect all HTTP to HTTPS
    return 301 https://$host$request_uri;
}

server {
    listen 443 ssl http2;
    server_name whatsapp.mmpharma.dev;

    # SSL — Let's Encrypt recommended (certbot)
    ssl_certificate     /etc/letsencrypt/live/whatsapp.mmpharma.dev/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/whatsapp.mmpharma.dev/privkey.pem;
    ssl_protocols       TLSv1.2 TLSv1.3;
    ssl_ciphers         HIGH:!aNULL:!MD5;

    # Security headers
    add_header X-Frame-Options "SAMEORIGIN";
    add_header X-Content-Type-Options "nosniff";

    # Allow large media uploads (50MB cap in OpenWA)
    client_max_body_size 60M;

    # Increase timeouts for long-running webhook deliveries
    proxy_connect_timeout 60s;
    proxy_send_timeout    60s;
    proxy_read_timeout    60s;

    location / {
        proxy_pass         http://127.0.0.1:2785;
        proxy_http_version 1.1;

        # WebSocket support (Socket.IO)
        proxy_set_header   Upgrade $http_upgrade;
        proxy_set_header   Connection "upgrade";

        proxy_set_header   Host              $host;
        proxy_set_header   X-Real-IP         $remote_addr;
        proxy_set_header   X-Forwarded-For   $proxy_add_x_forwarded_for;
        proxy_set_header   X-Forwarded-Proto $scheme;

        # Forward API key header unchanged (CRM uses X-API-Key)
        proxy_set_header   X-API-Key         $http_x_api_key;
    }

    # Health check — public, no auth required
    location /api/health {
        proxy_pass http://127.0.0.1:2785/api/health;
        proxy_set_header Host $host;
    }
}
```

### 4. Verify Connectivity

```bash
# Should return {"status":"ok",...}
curl -f https://whatsapp.mmpharma.dev/api/health

# Should list sessions (use actual key)
curl -H "X-API-Key: owa_k1_c1dd9909bf9eb5b005c0792d695c065cc045397883dc12b186d8249db4f3cff6" \
  https://whatsapp.mmpharma.dev/api/sessions
```

### 5. PM2 Process Check

```bash
pm2 list        # Should show `openwa` as `online`
pm2 logs openwa --lines 50
```

---

## Part B — Webhook Registration with OpenWA (EXPANDED)

### 6. Find Your Session ID

```bash
curl -s -H "X-API-Key: owa_k1_c1dd9909bf9eb5b005c0792d695c065cc045397883dc12b186d8249db4f3cff6" \
  https://whatsapp.mmpharma.dev/api/sessions \
  | jq '.[0].id'
```

*Note the session UUID — call it `SESSION_ID`.*

### 7. Register the CRM Webhook with OpenWA (EXPANDED EVENTS)

```bash
curl -s -X POST \
  "https://whatsapp.mmpharma.dev/api/sessions/${SESSION_ID}/webhooks" \
  -H "X-API-Key: owa_k1_c1dd9909bf9eb5b005c0792d695c065cc045397883dc12b186d8249db4f3cff6" \
  -H "Content-Type: application/json" \
  -d '{
    "url": "https://mmparapharma-erp.vercel.app/api/whatsapp/webhooks",
    "events": [
      "message.received",
      "message.sent",
      "message.ack",
      "message.failed",
      "message.revoked",
      "message.reaction",
      "message.edited",
      "status.received",
      "session.status",
      "session.qr",
      "session.authenticated",
      "session.disconnected",
      "session.reconnect_loop",
      "session.restriction",
      "presence.update",
      "group.join",
      "group.leave",
      "group.update",
      "group.join_request",
      "call.received",
      "call.accepted",
      "call.rejected",
      "call.missed"
    ],
    "active": true,
    "retryCount": 3
  }'
```

**New events added compared to original configuration:**
- `message.edited` — triggered when a message is edited
- `status.received` — delivery status updates from WhatsApp
- `session.qr` — QR code generation for new sessions
- `session.reconnect_loop` — reconnection attempts
- `session.restriction` — session restriction changes
- `presence.update` — presence status changes
- `group.join` / `group.leave` / `group.update` / `group.join_request` — group management events
- `call.received` / `call.accepted` / `call.rejected` / `call.missed` — call events

*The response will include the webhook `id`. Save it.*

### 8. Test the Webhook

```bash
WEBHOOK_ID="<id from step 7>"
curl -s -X POST \
  "https://whatsapp.mmpharma.dev/api/sessions/${SESSION_ID}/webhooks/${WEBHOOK_ID}/test" \
  -H "X-API-Key: owa_k1_c1dd9909bf9eb5b005c0792d695c065cc045397883dc12b186d8249db4f3cff6"
```

*Expected: `{ "success": true, "statusCode": 200 }`*

If you get `success: false` with SSRF error, add `mmparapharma-erp.vercel.app` to `SSRF_ALLOWED_HOSTS` in the PM2 env and reload:
```bash
pm2 reload ecosystem.config.js
```

### 9. Store Webhook Config in CRM Environment

Add to the CRM's environment (Vercel dashboard or your .env):

```
OPENWA_BASE_URL=https://whatsapp.mmpharma.dev/api
OPENWA_API_KEY=owa_k1_c1dd9909bf9eb5b005c0792d695c065cc045397883dc12b186d8249db4f3cff6
OPENWA_SESSION_ID=<your session UUID>
OPENWA_WEBHOOK_SECRET=WwSvQ6XaDO7E5fGexjC9MTvmSK+h9E3cveljmSnLiRY=
OPENWA_WEBHOOK_URL=https://mmparapharma-erp.vercel.app/api/whatsapp/webhooks
```

These will be used in all subsequent API calls from the CRM.

---

## Part C — CRM Deployment (PM2 + Nginx on Same VPS)

If deploying the CRM to the same VPS instead of Vercel:

### 10. CRM PM2 Ecosystem Config

Create `/var/www/crm/ecosystem.config.js`:

```js
module.exports = {
  apps: [
    {
      name: 'crm',
      script: 'node_modules/.bin/next',
      args: 'start',
      cwd: '/var/www/crm',
      instances: 1,
      autorestart: true,
      watch: false,
      env: {
        NODE_ENV: 'production',
        PORT: 3000,
        // OpenWA Config
        OPENWA_BASE_URL: 'https://whatsapp.mmpharma.dev/api',
        OPENWA_API_KEY: 'owa_k1_c1dd9909bf9eb5b005c0792d695c065cc045397883dc12b186d8249db4f3cff6',
        OPENWA_WEBHOOK_SECRET: 'WwSvQ6XaDO7E5fGexjC9MTvmSK+h9E3cveljmSnLiRY=',
        OPENWA_WEBHOOK_URL: 'https://whatsapp.mmpharma.dev/api/whatsapp/webhooks',
        OPENWA_SESSION_ID: '<your session UUID>',
        // Auth
        NEXTAUTH_URL: 'https://whatsapp.mmpharma.dev',
        NEXTAUTH_SECRET: '<generate-with-openssl-rand-base64-32>',
        // Database
        MONGODB_URI: 'mongodb://localhost:27017/biztrack_db',
        // Redis (required for BullMQ)
        REDIS_URL: 'redis://localhost:6379',
        // Cloudinary
        CLOUDINARY_URL: 'cloudinary://394969463292733:jYnrcf6Zv0VgfoCcaNSLqkpyoQg@zrtlpidg',
        // VAPID Push
        VAPID_PUBLIC_KEY: 'BLsxETVIKYt0dzaOErMyAiBXJYA44Ri013pRWCJ3aEd3kXtCKYcvjf3wuyqVYI-f3sx_WsVEpuLUO1krxhJcSOM',
        VAPID_PRIVATE_KEY: 'Nj9ZlIQAU_1_p4eFqxCEqlqaDO32qRsirjnU5oMWmkU',
        VAPID_EMAIL: 'admin@mmpharma.dz',
      },
      env_production: {
        NODE_ENV: 'production',
      },
    },
  ],
};
```

### 11. CRM Nginx Config (reverse proxy to PM2)

```nginx
# /etc/nginx/sites-available/crm
server {
    listen 443 ssl http2;
    server_name whatsapp.mmpharma.dev;

    ssl_certificate     /etc/letsencrypt/live/whatsapp.mmpharma.dev/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/whatsapp.mmpharma.dev/privkey.pem;

    location / {
        proxy_pass http://127.0.0.1:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }

    location /api/whatsapp/ {
        proxy_pass http://127.0.0.1:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}
```

### 12. Full VPS Verification Checklist (UPDATED)

After completing both parts:

- [ ] `pm2 list` shows `openwa` as `online`
- [ ] `pm2 list` shows `crm` as `online` (if deploying CRM to same VPS)
- [ ] `https://whatsapp.mmpharma.dev/api/health` returns `{"status":"ok"}`
- [ ] `https://whatsapp.mmpharma.dev/api/docs` loads Swagger UI
- [ ] The session status is `ready` (WhatsApp is authenticated)
- [ ] The webhook test returns `{ "success": true }`
- [ ] CRM environment variables are set correctly
- [ ] Nginx is running and serving `https://whatsapp.mmpharma.dev`
- [ ] HTTP to HTTPS redirect works
- [ ] Webhook subscribes to all 27 event types (expanded from original 10)

---

## Credentials Summary

| Variable | Value | Description |
|---|---|---|
| `OPENWA_API_KEY` | `owa_k1_c1dd9909bf9eb5b005c0792d695c065cc045397883dc12b186d8249db4f3cff6` | Master API key for OpenWA instance |
| `OPENWA_WEBHOOK_SECRET` | `WwSvQ6XaDO7E5fGexjC9MTvmSK+h9E3cveljmSnLiRY=` | HMAC-SHA256 secret for webhook verification |
| `OPENWA_BASE_URL` | `https://whatsapp.mmpharma.dev/api` | Base URL of OpenWA API |
| `OPENWA_WEBHOOK_URL` | `https://mmparapharma-erp.vercel.app/api/whatsapp/webhooks` | Webhook URL (CRM endpoint) |
| `OPENWA_SESSION_ID` | *(from OpenWA /api/sessions)* | Session UUID obtained from `/api/sessions` |
| `NEXTAUTH_SECRET` | `kXNxI16oWuD2oLaCGxjQk0fdw52QHG6rJDm2TgVkLuA=` | NextAuth session encryption |
| `MONGODB_URI` | `mongodb://biztrackcrmprod_db_user:yTXQA42cXBZCSRo9@ac-92hx68b-shard-00-00.c5jkoum.mongodb.net:27017,.../biztrack_db` | MongoDB Atlas connection |
| `CLOUDINARY_URL` | `cloudinary://394969463292733:jYnrcf6Zv0VgfoCcaNSLqkpyoQg@zrtlpidg` | File uploads |
| `VAPID_PUBLIC_KEY` | `BLsxETVIKYt0dzaOErMyAiBXJYA44Ri013pRWCJ3aEd3kXtCKYcvjf3wuyqVYI-f3sx_WsVEpuLUO1krxhJcSOM` | Push notification VAPID |
| `VAPID_PRIVATE_KEY` | `Nj9ZlIQAU_1_p4eFqxCEqlqaDO32qRsirjnU5oMWmkU` | Push notification VAPID private key |
| `VAPID_EMAIL` | `admin@mmpharma.dz` | Push notification VAPID email |

---

## Quick Start Summary

```bash
# 1. Install OS deps
sudo apt update && sudo apt install -y nginx certbot pm2 curl git

# 2. Install Node.js & Pnpm
curl -fsSL https://fnm.vercel.app/install | bash
pnpm install -g pnpm

# 3. Clone CRM repo
git clone <repo-url> /var/www/crm
cd /var/www/crm
pnpm install

# 4. Set up OpenWA at /var/www/openwa
git clone <openwa-repo-url> /var/www/openwa
cd /var/www/openwa
pnpm install

# 5. Create PM2 ecosystem configs
#    - /var/www/openwa/ecosystem.config.js
#    - /var/www/crm/ecosystem.config.js

# 6. Start PM2 processes
pm2 start /var/www/openwa/ecosystem.config.js
pm2 start /var/www/crm/ecosystem.config.js

# 7. Set up Nginx (see config above)
#    - Enable sites
#    - Obtain SSL certs: sudo certbot --nginx -d whatsapp.mmpharma.dev

# 8. Register webhook with OpenWA
#    - Find session ID
#    - Register webhook with EXPANDED event list (27 events)

# 9. Verify everything works
pm2 logs   # Check for errors
curl https://whatsapp.mmpharma.dev/api/health
```