# prompt02 — VPS: OpenWA PM2 + Nginx Config + Webhook Registration

## Goal
Ensure OpenWA is correctly configured on the VPS (PM2 + Nginx), running at `https://whatsapp.mmpharma.dev`, and that the CRM's webhook URL is registered with the session so all events flow to the CRM.

This is a **two-part prompt**: VPS config first, then webhook registration from the CRM.

---

## Part A — VPS Configuration (run these on the VPS)

### 1. Verify OpenWA is running under PM2

```bash
pm2 list
pm2 logs openwa --lines 50
```

Expected: one process named `openwa` (or similar), status `online`.

### 2. Check / create the PM2 ecosystem file

The file should be at `/var/www/openwa/ecosystem.config.js` (or wherever OpenWA is installed):

```js
// ecosystem.config.js
module.exports = {
  apps: [
    {
      name: 'openwa',
      script: 'dist/main.js',       // adjust if using ts-node: 'src/main.ts'
      cwd: '/var/www/openwa',        // path to your OpenWA clone
      instances: 1,                  // MUST be 1 — OpenWA is single-process
      exec_mode: 'fork',
      autorestart: true,
      watch: false,
      max_memory_restart: '1G',
      env: {
        NODE_ENV: 'production',
        PORT: 2785,
        // Database
        DATABASE_TYPE: 'sqlite',     // or 'postgres' if you have PG set up
        DATABASE_SQLITE_PATH: './data/openwa.db',
        // Engine
        ENGINE_TYPE: 'whatsapp-web.js',
        SESSION_DATA_PATH: './.wwebjs_auth',
        PUPPETEER_EXECUTABLE_PATH: '/usr/bin/chromium-browser',  // adjust for your distro
        PUPPETEER_HEADLESS: 'true',
        PUPPETEER_ARGS: '--no-sandbox,--disable-setuid-sandbox,--disable-dev-shm-usage',
        // Security — replace with your actual key
        API_MASTER_KEY: 'owa_k1_YOUR_ACTUAL_KEY_HERE',
        // Webhook settings
        WEBHOOK_TIMEOUT: '30000',
        WEBHOOK_RETRY_COUNT: '3',
        WEBHOOK_RETRY_DELAY: '5000',
        // SSRF — allow Vercel so webhook delivery works
        SSRF_ALLOWED_HOSTS: 'mmparapharma-erp.vercel.app',
        // Storage
        STORAGE_TYPE: 'local',
        STORAGE_LOCAL_PATH: './media',
        STORAGE_LOCAL_BASE_URL: '/media',
        // Logging
        LOG_LEVEL: 'info',
      },
    },
  ],
};
```

**Key points:**
- `instances: 1` — running 2+ instances corrupts WhatsApp session auth (two browsers writing the same files)
- `SSRF_ALLOWED_HOSTS` must include `mmparapharma-erp.vercel.app` or webhook delivery to Vercel will be blocked by the SSRF guard
- `API_MASTER_KEY` must match what the CRM uses in `X-API-Key` header

After editing:
```bash
pm2 reload ecosystem.config.js
pm2 save
pm2 startup   # ensure PM2 survives reboots
```

### 3. Check / create the Nginx config

File at `/etc/nginx/sites-available/openwa` (symlinked to `sites-enabled`):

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

    # SSL — adjust paths to your certs (Let's Encrypt recommended)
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

        # Forward API key header unchanged
        proxy_set_header   X-API-Key         $http_x_api_key;
    }

    # Health check — public, no auth required
    location /api/health {
        proxy_pass http://127.0.0.1:2785/api/health;
        proxy_set_header Host $host;
    }
}
```

Enable and test:
```bash
ln -sf /etc/nginx/sites-available/openwa /etc/nginx/sites-enabled/openwa
nginx -t
systemctl reload nginx
```

### 4. Verify connectivity

```bash
# Should return {"status":"ok",...}
curl -f https://whatsapp.mmpharma.dev/api/health

# Should list sessions (use your actual key)
curl -H "X-API-Key: owa_k1_YOUR_KEY" https://whatsapp.mmpharma.dev/api/sessions
```

---

## Part B — Webhook Registration (run from the CRM or curl)

### 5. Find your session ID

```bash
curl -s -H "X-API-Key: owa_k1_YOUR_KEY" \
  https://whatsapp.mmpharma.dev/api/sessions \
  | jq '.[0].id'
```

Note the session UUID — call it `SESSION_ID`.

### 6. Register the CRM webhook with OpenWA

```bash
curl -s -X POST \
  "https://whatsapp.mmpharma.dev/api/sessions/${SESSION_ID}/webhooks" \
  -H "X-API-Key: owa_k1_YOUR_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "url": "https://mmparapharma-erp.vercel.app/api/webhook/openwa",
    "events": [
      "message.received",
      "message.sent",
      "message.ack",
      "message.failed",
      "message.revoked",
      "message.reaction",
      "session.status",
      "session.authenticated",
      "session.disconnected"
    ],
    "active": true,
    "retryCount": 3
  }'
```

The response will include the webhook `id`. Save it.

### 7. Test the webhook

```bash
WEBHOOK_ID="<id from step 6>"
curl -s -X POST \
  "https://whatsapp.mmpharma.dev/api/sessions/${SESSION_ID}/webhooks/${WEBHOOK_ID}/test" \
  -H "X-API-Key: owa_k1_YOUR_KEY"
```

Expected: `{ "success": true, "statusCode": 200 }` (the CRM must be deployed and the webhook route must exist).

If you get `success: false` with SSRF error, add `mmparapharma-erp.vercel.app` to `SSRF_ALLOWED_HOSTS` in the PM2 env and reload.

### 8. Store the webhook config in the CRM environment

Add to the CRM's Vercel environment variables:
```
OPENWA_BASE_URL=https://whatsapp.mmpharma.dev/api
OPENWA_API_KEY=owa_k1_YOUR_ACTUAL_KEY
OPENWA_SESSION_ID=<your session UUID>
OPENWA_WEBHOOK_SECRET=<optional secret for HMAC verification>
```

These will be used in all subsequent API calls from the CRM.

---

## Verification checklist

After completing both parts:
- [ ] `pm2 list` shows `openwa` as `online`
- [ ] `https://whatsapp.mmpharma.dev/api/health` returns `{"status":"ok"}`
- [ ] `https://whatsapp.mmpharma.dev/api/docs` loads Swagger UI
- [ ] The session status is `ready` (WhatsApp is authenticated)
- [ ] The webhook test returns `{ "success": true }`
- [ ] CRM environment variables are set in Vercel