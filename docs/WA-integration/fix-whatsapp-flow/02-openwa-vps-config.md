# 02 — OpenWA VPS Configuration (vps-configuring.md)

> This is the reference for configuring the OpenWA instance running at **whatsapp.mmpharma.dev**

## Architecture Decision: Baileys Engine

**Use `ENGINE_TYPE=baileys`** instead of the default `whatsapp-web.js`.

| Factor | whatsapp-web.js | baileys |
|--------|----------------|---------|
| RAM per session | ~300-500MB | ~50MB |
| Requires Chromium | Yes | No |
| Phone linking | QR only | QR + pairing code |
| Stability | Good | Good |
| Protocol | Puppeteer (Web) | Native WebSocket |

For a multi-session VPS, baileys saves GBs of RAM and avoids Chromium crashes.

## Docker Compose (Production)

```yaml
# /opt/openwa/docker-compose.yml
version: '3.8'

services:
  openwa:
    image: ghcr.io/rmyndharis/openwa:latest
    container_name: openwa
    restart: unless-stopped
    ports:
      - "127.0.0.1:2785:2785"    # Only localhost; nginx proxies public
    volumes:
      - ./data:/app/data           # DB, auth state, media
      - /tmp/.config:/tmp/.config  # Chromium crashpad compat
      - /tmp/.cache:/tmp/.cache
    environment:
      # Core
      NODE_ENV: production
      PORT: 2785
      LOG_LEVEL: info
      LOG_FORMAT: json

      # Engine — baileys for low RAM
      ENGINE_TYPE: baileys

      # Database
      DATABASE_TYPE: postgres
      DATABASE_HOST: postgres
      DATABASE_PORT: 5432
      DATABASE_NAME: openwa
      DATABASE_USERNAME: openwa
      DATABASE_PASSWORD: ${DB_PASSWORD}
      DATABASE_POOL_MAX: 20
      DATABASE_SYNCHRONIZE: false   # Use migrations in prod

      # Cache + Queue (Redis required for Bull queues)
      REDIS_ENABLED: true
      REDIS_HOST: redis
      REDIS_PORT: 6379

      # Storage
      STORAGE_TYPE: local
      STORAGE_LOCAL_PATH: ./data/media

      # Auth
      API_MASTER_KEY: ${API_MASTER_KEY}    # Generate with: openssl rand -hex 32
      CORS_ORIGINS: https://mmparapharma-erp.vercel.app

      # Webhooks — point at CRM
      WEBHOOK_TIMEOUT: 30000
      WEBHOOK_RETRY_COUNT: 3
      WEBHOOK_RETRY_DELAY: 5000

      # Rate limiting
      RATE_LIMIT_SHORT_TTL: 1000
      RATE_LIMIT_SHORT_LIMIT: 30
      RATE_LIMIT_MEDIUM_TTL: 60000
      RATE_LIMIT_MEDIUM_LIMIT: 200

    healthcheck:
      test: ["CMD", "curl", "-f", "http://localhost:2785/api/health/ready"]
      interval: 30s
      timeout: 10s
      retries: 3
      start_period: 60s

    deploy:
      resources:
        limits:
          cpus: '2'
          memory: 2G
        reservations:
          memory: 1G

  postgres:
    image: postgres:16-alpine
    container_name: openwa-postgres
    restart: unless-stopped
    volumes:
      - ./postgres:/var/lib/postgresql/data
    environment:
      POSTGRES_DB: openwa
      POSTGRES_USER: openwa
      POSTGRES_PASSWORD: ${DB_PASSWORD}
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U openwa"]
      interval: 10s
      timeout: 5s
      retries: 5

  redis:
    image: redis:7-alpine
    container_name: openwa-redis
    restart: unless-stopped
    command: redis-server --appendonly yes
    volumes:
      - ./redis:/data
    healthcheck:
      test: ["CMD", "redis-cli", "ping"]
      interval: 10s
      timeout: 5s
      retries: 5

  nginx:
    image: nginx:alpine
    container_name: openwa-nginx
    restart: unless-stopped
    ports:
      - "80:80"
      - "443:443"
    volumes:
      - ./nginx.conf:/etc/nginx/nginx.conf:ro
      - ./ssl:/etc/nginx/ssl:ro
    depends_on:
      - openwa
```

## Nginx Reverse Proxy

```nginx
# /opt/openwa/nginx.conf
events {
  worker_connections 1024;
}

http {
  upstream openwa {
    server 127.0.0.1:2785;
    keepalive 64;
  }

  server {
    listen 80;
    server_name whatsapp.mmpharma.dev;
    return 301 https://$server_name$request_uri;
  }

  server {
    listen 443 ssl http2;
    server_name whatsapp.mmpharma.dev;

    ssl_certificate     /etc/nginx/ssl/fullchain.pem;
    ssl_certificate_key /etc/nginx/ssl/privkey.pem;

    # Hardening
    ssl_protocols TLSv1.2 TLSv1.3;
    ssl_ciphers HIGH:!aNULL:!MD5;

    # Increase timeouts for WhatsApp (long-polling, media)
    proxy_read_timeout 600s;
    proxy_send_timeout 600s;

    location / {
      proxy_pass http://openwa;
      proxy_http_version 1.1;
      proxy_set_header Upgrade $http_upgrade;
      proxy_set_header Connection "upgrade";
      proxy_set_header Host $host;
      proxy_set_header X-Real-IP $remote_addr;
      proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
      proxy_set_header X-Forwarded-Proto $scheme;
    }
  }
}
```

## Environment Setup

```bash
# /opt/openwa/.env
# Generate secrets
echo "API_MASTER_KEY=$(openssl rand -hex 32)" >> .env
echo "DB_PASSWORD=$(openssl rand -hex 16)" >> .env
```

## Initial Setup Commands

```bash
# 1. Create directories
mkdir -p /opt/openwa/{data,postgres,redis,ssl}

# 2. Generate SSL (Let's Encrypt)
docker run --rm -v /opt/openwa/ssl:/etc/letsencrypt \
  -v /opt/openwa/ssl:/var/lib/letsencrypt \
  certbot/certbot certonly --standalone \
  -d whatsapp.mmpharma.dev

# 3. Create .env
cat > /opt/openwa/.env << 'EOF'
API_MASTER_KEY=$(openssl rand -hex 32)
DB_PASSWORD=$(openssl rand -hex 16)
EOF

# 4. Start
docker compose up -d

# 5. Check health
curl http://localhost:2785/api/health
curl -H "X-API-Key: $API_MASTER_KEY" http://localhost:2785/api/health/ready

# 6. Check initial API key (printed in logs)
docker compose logs openwa | grep "API Key"

# 7. Create a scoped operator key for the CRM
curl -X POST http://localhost:2785/api/auth/api-keys \
  -H "X-API-Key: $API_MASTER_KEY" \
  -H "Content-Type: application/json" \
  -d '{"name":"biztrack-crm","role":"operator"}'
```

## Verify Installation

```bash
# Health
curl https://whatsapp.mmpharma.dev/api/health

# Create test session
curl -X POST https://whatsapp.mmpharma.dev/api/sessions \
  -H "X-API-Key: $CRM_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{"name":"test-sanity"}'

# Start it
curl -X POST https://whatsapp.mmpharma.dev/api/sessions/test-sanity/start \
  -H "X-API-Key: $CRM_API_KEY"

# Check QR
curl https://whatsapp.mmpharma.dev/api/sessions/test-sanity/qr \
  -H "X-API-Key: $CRM_API_KEY"

# Clean up
curl -X DELETE https://whatsapp.mmpharma.dev/api/sessions/test-sanity \
  -H "X-API-Key: $CRM_API_KEY"
```

## Monitoring

```bash
# Check logs
docker compose logs --tail=50 openwa

# Stats
curl -H "X-API-Key: $CRM_API_KEY" \
  https://whatsapp.mmpharma.dev/api/sessions/stats/overview

# Metrics (if METRICS_TOKEN set)
curl -H "Authorization: Bearer $METRICS_TOKEN" \
  https://whatsapp.mmpharma.dev/api/metrics
```

## Backups

```bash
# /opt/openwa/backup.sh
#!/bin/bash
BACKUP_DIR=/opt/openwa/backups/$(date +%Y%m%d_%H%M%S)
mkdir -p $BACKUP_DIR

# Stop services gracefully
docker compose stop openwa

# Backup databases
cp /opt/openwa/data/main.sqlite $BACKUP_DIR/ 2>/dev/null || true
docker compose exec -T postgres pg_dump -U openwa openwa > $BACKUP_DIR/openwa.sql

# Backup auth state and media
cp -r /opt/openwa/data/sessions $BACKUP_DIR/ 2>/dev/null || true
cp -r /opt/openwa/data/media $BACKUP_DIR/ 2>/dev/null || true

# Start services
docker compose start openwa

# Compress
tar -czf $BACKUP_DIR.tar.gz $BACKUP_DIR && rm -rf $BACKUP_DIR

# Retention: keep last 7 daily
ls -t /opt/openwa/backups/*.tar.gz | tail -n +8 | xargs -r rm
```
