# Prompt 08 — Infrastructure, Statistics, Auth, Audit, Health & Settings (27 Endpoints)

> **Scope:** Engine config, data export/import, stats, API keys, audit logs, health probes, app settings
> **Depends on:** Prompt 01 (Foundation)
> **Outputs:** 27 API routes + service layers + admin dashboard UI

---

## YOUR TASK

Implement all remaining admin/infrastructure endpoints. These are management endpoints for the WhatsApp module.

---

## ENDPOINT CHECKLIST

### INFRASTRUCTURE (12 endpoints)

| # | Method | Path | DB | API | UI | UseCase |
|---|--------|------|----|-----|----|---------|
| 104 | GET | `/api/infra/status` | ☐ | ☐ | ☐ | ☐ |
| 105 | GET | `/api/infra/engines` | ☐ | ☐ | ☐ | ☐ |
| 106 | GET | `/api/infra/engines/current` | ☐ | ☐ | ☐ | ☐ |
| 107 | GET | `/api/infra/config` | ☐ | ☐ | ☐ | ☐ |
| 108 | PUT | `/api/infra/config` | ☐ | ☐ | ☐ | ☐ |
| 109 | POST | `/api/infra/restart` | ☐ | ☐ | ☐ | ☐ |
| 110 | GET | `/api/infra/health` | ☐ | ☐ | ☐ | ☐ |
| 111 | GET | `/api/infra/export-data` | ☐ | ☐ | ☐ | ☐ |
| 112 | POST | `/api/infra/import-data` | ☐ | ☐ | ☐ | ☐ |
| 113 | GET | `/api/infra/storage/files/count` | ☐ | ☐ | ☐ | ☐ |
| 114 | GET | `/api/infra/storage/export` | ☐ | ☐ | ☐ | ☐ |
| 115 | POST | `/api/infra/storage/import` | ☐ | ☐ | ☐ | ☐ |

### STATISTICS (3 endpoints)

| # | Method | Path | DB | API | UI | UseCase |
|---|--------|------|----|-----|----|---------|
| 116 | GET | `/api/stats/overview` | ☐ | ☐ | ☐ | ☐ |
| 117 | GET | `/api/stats/messages` | ☐ | ☐ | ☐ | ☐ |
| 118 | GET | `/api/stats/sessions/:sessionId` | ☐ | ☐ | ☐ | ☐ |

### AUTH & API KEYS (7 endpoints)

| # | Method | Path | DB | API | UI | UseCase |
|---|--------|------|----|-----|----|---------|
| 119 | POST | `/api/auth/api-keys` | ☐ | ☐ | ☐ | ☐ |
| 120 | GET | `/api/auth/api-keys` | ☐ | ☐ | ☐ | ☐ |
| 121 | GET | `/api/auth/api-keys/:id` | ☐ | ☐ | ☐ | ☐ |
| 122 | PUT | `/api/auth/api-keys/:id` | ☐ | ☐ | ☐ | ☐ |
| 123 | DELETE | `/api/auth/api-keys/:id` | ☐ | ☐ | ☐ | ☐ |
| 124 | POST | `/api/auth/api-keys/:id/revoke` | ☐ | ☐ | ☐ | ☐ |
| 125 | POST | `/api/auth/validate` | ☐ | ☐ | ☐ | ☐ |

### AUDIT (1 endpoint)

| # | Method | Path | DB | API | UI | UseCase |
|---|--------|------|----|-----|----|---------|
| 126 | GET | `/api/audit` | ☐ | ☐ | ☐ | ☐ |

### HEALTH (3 endpoints)

| # | Method | Path | DB | API | UI | UseCase |
|---|--------|------|----|-----|----|---------|
| 127 | GET | `/api/health` | ☐ | ☐ | ☐ | ☐ |
| 128 | GET | `/api/health/live` | ☐ | ☐ | ☐ | ☐ |
| 129 | GET | `/api/health/ready` | ☐ | ☐ | ☐ | ☐ |

### SETTINGS (2 endpoints)

| # | Method | Path | DB | API | UI | UseCase |
|---|--------|------|----|-----|----|---------|
| 130 | GET | `/api/settings` | ☐ | ☐ | ☐ | ☐ |
| 131 | PUT | `/api/settings` | ☐ | ☐ | ☐ | ☐ |

---

## IMPLEMENTATION DETAILS

### Service Layer: `src/lib/services/openwa.infra.ts`

```typescript
export const InfraService = {
  async getStatus() {
    return openwa.get('/api/infra/status');
  },
  async getEngines() {
    return openwa.get('/api/infra/engines');
  },
  async getCurrentEngine() {
    return openwa.get('/api/infra/engines/current');
  },
  async getConfig() {
    return openwa.get('/api/infra/config');
  },
  async updateConfig(config: Record<string, unknown>) {
    return openwa.put('/api/infra/config', config);
  },
  async restart() {
    return openwa.post('/api/infra/restart');
  },
  async getHealth() {
    return openwa.get('/api/infra/health');
  },
  async exportData() {
    return openwa.get('/api/infra/export-data');
  },
  async importData(data: unknown) {
    return openwa.post('/api/infra/import-data', data);
  },
  async getStorageFileCount() {
    return openwa.get('/api/infra/storage/files/count');
  },
  async exportStorage() {
    return openwa.get('/api/infra/storage/export');
  },
  async importStorage(data: unknown) {
    return openwa.post('/api/infra/storage/import', data);
  },
};
```

### Service Layer: `src/lib/services/openwa.stats.ts`

```typescript
export const StatsService = {
  async getOverview() {
    return openwa.get('/api/stats/overview');
  },
  async getMessageStats() {
    return openwa.get('/api/stats/messages');
  },
  async getSessionStats(sessionId: string) {
    return openwa.get(`/api/stats/sessions/${sessionId}`);
  },
};
```

### Service Layer: `src/lib/services/openwa.auth.ts`

```typescript
export const AuthService = {
  async createApiKey(name: string, role: string, allowedSessions?: string[]) {
    return openwa.post('/api/auth/api-keys', { name, role, allowedSessions });
  },
  async listApiKeys() {
    return openwa.get('/api/auth/api-keys');
  },
  async getApiKey(id: string) {
    return openwa.get(`/api/auth/api-keys/${id}`);
  },
  async updateApiKey(id: string, updates: Partial<{ name: string; role: string; allowedSessions: string[] }>) {
    return openwa.put(`/api/auth/api-keys/${id}`, updates);
  },
  async deleteApiKey(id: string) {
    return openwa.delete(`/api/auth/api-keys/${id}`);
  },
  async revokeApiKey(id: string) {
    return openwa.post(`/api/auth/api-keys/${id}/revoke`);
  },
  async validateApiKey(key: string) {
    return openwa.post('/api/auth/validate', { key });
  },
};
```

### Audit Logging

**File:** `src/app/api/whatsapp/audit/route.ts`

```typescript
// GET /api/whatsapp/audit?from=DATE&to=DATE&action=ACTION&limit=50
// Returns audit logs from MongoDB

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const from = searchParams.get('from');
  const to = searchParams.get('to');
  const action = searchParams.get('action');
  const limit = parseInt(searchParams.get('limit') || '50');
  
  const user = await getAuthUser(req);
  const query: any = { agentId: user.id };
  
  if (from || to) {
    query.createdAt = {};
    if (from) query.createdAt.$gte = new Date(from);
    if (to) query.createdAt.$lte = new Date(to);
  }
  if (action) query.action = action;
  
  const logs = await WhatsAppAuditLog
    .find(query)
    .sort({ createdAt: -1 })
    .limit(limit)
    .lean();
  
  return successResponse(logs);
}
```

### Health Probes

**File:** `src/app/api/whatsapp/health/route.ts`

```typescript
// GET /api/whatsapp/health
// Returns: { status: 'ok' | 'degraded' | 'error', services: { mongodb: boolean, redis: boolean, openwa: boolean } }

export async function GET() {
  const checks = await Promise.allSettled([
    checkMongoDB(),
    checkRedis(),
    checkOpenWA(),
  ]);
  
  const services = {
    mongodb: checks[0].status === 'fulfilled',
    redis: checks[1].status === 'fulfilled',
    openwa: checks[2].status === 'fulfilled',
  };
  
  const allOk = Object.values(services).every(Boolean);
  const status = allOk ? 'ok' : 'degraded';
  
  return Response.json({ status, services, timestamp: new Date().toISOString() });
}
```

### Admin Dashboard UI

**File:** `src/app/(dashboard)/whatsapp/admin/page.tsx`

Create an admin page with tabs:
1. **Overview** — message counts, session counts, health status
2. **Audit Log** — filterable table with date range, action type
3. **API Keys** — table with create/revoke actions
4. **Settings** — configuration form
5. **Health** — real-time status of all services

---

## VERIFICATION

1. All 12 Infra methods call correct OpenWA endpoints
2. All 3 Stats methods call correct OpenWA endpoints
3. All 7 Auth methods call correct OpenWA endpoints
4. Audit log returns filtered results from MongoDB
5. Health probe checks MongoDB, Redis, and OpenWA
6. Admin dashboard renders all 5 tabs
7. `npx tsc --noEmit` passes

---

## STOP CONDITION

All 27 endpoint checkboxes ✅. Health probe returns correct status, audit log is queryable, admin dashboard renders.
