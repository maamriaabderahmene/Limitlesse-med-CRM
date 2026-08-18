# WhatsApp Status Column Integration Guide

> Add a **WhatsApp Status Column** to your Clients and Businesses tables that shows  
> whether a phone number is registered on WhatsApp using the OpenWA API.

---

## Overview

| Indicator | Meaning | API Check |
|-----------|---------|-----------|
| ✅ Green WhatsApp icon | Number is on WhatsApp | `registered: true` |
| ❌ Gray crossed icon | Number not on WhatsApp | `registered: false` |
| 🔄 Spinner | Checking... | In progress |
| — | No phone / no session | Skipped |

---

## API Endpoint

```
GET https://whatsapp.mmpharma.dev/api/sessions/{sessionId}/contacts/check/{number}
```

### Request

```http
GET /api/sessions/{sessionId}/contacts/check/+1234567890
X-API-Key: YOUR_API_KEY
```

### Response

```json
{
  "number": "1234567890",
  "registered": true,
  "jid": "1234567890@s.whatsapp.net"
}
```

| Field | Type | Description |
|-------|------|-------------|
| `number` | string | Cleaned phone number |
| `registered` | boolean | `true` if on WhatsApp |
| `jid` | string | WhatsApp JID (only if registered) |

---

## Phone Number Normalization

WhatsApp requires numbers in international format without `+` or spaces.

```typescript
// utils/phone.ts

export function normalizePhone(phone: string | null | undefined): string | null {
  if (!phone) return null;

  // Remove all non-numeric characters
  const cleaned = phone.replace(/\D/g, '');

  // Must be at least 7 digits
  if (cleaned.length < 7) return null;

  return cleaned;
}

export function formatPhoneForDisplay(phone: string): string {
  // Format as +1 (234) 567-8900
  const cleaned = phone.replace(/\D/g, '');
  if (cleaned.length === 10) {
    return `+1 (${cleaned.slice(0, 3)}) ${cleaned.slice(3, 6)}-${cleaned.slice(6)}`;
  }
  if (cleaned.length > 10) {
    const country = cleaned.length - 10;
    return `+${cleaned.slice(0, country)} (${cleaned.slice(country, country + 3)}) ${cleaned.slice(country + 3, country + 6)}-${cleaned.slice(country + 6)}`;
  }
  return cleaned;
}
```

---

## React Hook — useWhatsAppStatus

```typescript
// hooks/useWhatsAppStatus.ts
import { useState, useEffect, useRef } from 'react';
import { normalizePhone } from '../utils/phone';
import { ContactService } from '../services/openwa.contacts';

export interface WhatsAppStatusResult {
  registered: boolean;
  checking: boolean;
  error: string | null;
  jid: string | null;
}

/**
 * Check if a phone number is registered on WhatsApp.
 * Debounced to avoid excessive API calls.
 */
export function useWhatsAppStatus(
  sessionId: string | undefined,
  phoneNumber: string | undefined
): WhatsAppStatusResult {
  const [result, setResult] = useState<WhatsAppStatusResult>({
    registered: false,
    checking: false,
    error: null,
    jid: null,
  });

  const debounceRef = useRef<ReturnType<typeof setTimeout>>();

  useEffect(() => {
    const normalized = normalizePhone(phoneNumber);

    // Reset if no data
    if (!sessionId || !normalized) {
      setResult({ registered: false, checking: false, error: null, jid: null });
      return;
    }

    // Clear previous debounce
    if (debounceRef.current) {
      clearTimeout(debounceRef.current);
    }

    setResult((r) => ({ ...r, checking: true, error: null }));

    // Debounce: wait 400ms after phoneNumber changes
    debounceRef.current = setTimeout(async () => {
      try {
        const data = await ContactService.checkWhatsApp(sessionId, normalized);
        setResult({
          registered: data.registered,
          checking: false,
          error: null,
          jid: data.jid || null,
        });
      } catch (err) {
        // Fail silently — show as not registered
        setResult({
          registered: false,
          checking: false,
          error: null, // Don't show error in UI, just show as not registered
          jid: null,
        });
      }
    }, 400);

    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, [sessionId, phoneNumber]);

  return result;
}
```

---

## Cell Component

```tsx
// components/whatsapp/WhatsAppStatusCell.tsx
import { useWhatsAppStatus } from '../../hooks/useWhatsAppStatus';
import { MessageCircle, MessageCircleOff, Loader2 } from 'lucide-react';

interface WhatsAppStatusCellProps {
  sessionId: string | undefined;
  phoneNumber: string | undefined;
  showLabel?: boolean;
}

export function WhatsAppStatusCell({
  sessionId,
  phoneNumber,
  showLabel = false,
}: WhatsAppStatusCellProps) {
  const { registered, checking } = useWhatsAppStatus(sessionId, phoneNumber);

  // No phone number
  if (!phoneNumber) {
    return (
      <span className="whatsapp-status-cell unknown" title="No phone number">
        —
      </span>
    );
  }

  // No session (not signed in)
  if (!sessionId) {
    return (
      <span className="whatsapp-status-cell unknown" title="Sign in to check">
        <MessageCircle size={16} className="text-gray-300" />
      </span>
    );
  }

  // Checking
  if (checking) {
    return (
      <span className="whatsapp-status-cell checking" title="Checking...">
        <Loader2 size={16} className="animate-spin text-gray-400" />
      </span>
    );
  }

  // Checked — show result
  return registered ? (
    <span className="whatsapp-status-cell yes" title="WhatsApp available">
      <MessageCircle size={16} className="text-green-500 fill-green-500" />
      {showLabel && <span className="label text-green-600">WhatsApp</span>}
    </span>
  ) : (
    <span className="whatsapp-status-cell no" title="Not on WhatsApp">
      <MessageCircleOff size={16} className="text-gray-300" />
      {showLabel && <span className="label text-gray-400">No WA</span>}
    </span>
  );
}
```

### CSS

```css
.whatsapp-status-cell {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}

.whatsapp-status-cell.yes {
  padding: 4px 8px;
  background: #f0fdf4;
  border-radius: 6px;
}

.whatsapp-status-cell.no {
  padding: 4px 8px;
  background: #f9fafb;
  border-radius: 6px;
}

.whatsapp-status-cell.checking {
  padding: 4px 8px;
}

.whatsapp-status-cell .label {
  font-size: 12px;
  font-weight: 500;
}
```

---

## Table Integration

### Clients Table Column

```tsx
// components/tables/ClientsTableWithWhatsApp.tsx
import { useAuth } from '../../hooks/useAuth';
import { useAgentSession } from '../../hooks/useAgentSession';
import { WhatsAppStatusCell } from '../whatsapp/WhatsAppStatusCell';

interface Client {
  id: string;
  name: string;
  businessName: string;
  phone: string;
}

export function ClientsTableWithWhatsApp({
  clients,
  selected,
  onToggleSelect,
  onToggleSelectAll,
}: {
  clients: Client[];
  selected: Set<string>;
  onToggleSelect: (id: string) => void;
  onToggleSelectAll: () => void;
}) {
  const { user } = useAuth();
  const { openwaSessionId, status } = useAgentSession();
  const sessionReady = status === 'connected' ? openwaSessionId : undefined;

  const allSelected = clients.length > 0 && selected.size === clients.length;

  return (
    <table className="data-table">
      <thead>
        <tr>
          <th>
            <input
              type="checkbox"
              checked={allSelected}
              onChange={onToggleSelectAll}
            />
          </th>
          <th>Name</th>
          <th>Business Name</th>
          <th>Phone</th>
          {/* WhatsApp Status Column — inserted after Business Name */}
          <th>WhatsApp</th>
          <th>Actions</th>
        </tr>
      </thead>
      <tbody>
        {clients.map((client) => (
          <tr key={client.id} className={selected.has(client.id) ? 'selected' : ''}>
            <td>
              <input
                type="checkbox"
                checked={selected.has(client.id)}
                onChange={() => onToggleSelect(client.id)}
              />
            </td>
            <td>{client.name}</td>
            <td>{client.businessName}</td>
            <td>{client.phone}</td>
            {/* WhatsApp Status Cell */}
            <td>
              <WhatsAppStatusCell
                sessionId={sessionReady}
                phoneNumber={client.phone}
              />
            </td>
            <td>{/* Actions */}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
```

### Businesses Table Column

```tsx
// components/tables/BusinessesTableWithWhatsApp.tsx
import { useAuth } from '../../hooks/useAuth';
import { useAgentSession } from '../../hooks/useAgentSession';
import { WhatsAppStatusCell } from '../whatsapp/WhatsAppStatusCell';

interface Business {
  id: string;
  businessName: string;
  contactName: string;
  phone: string;
}

export function BusinessesTableWithWhatsApp({
  businesses,
  selected,
  onToggleSelect,
  onToggleSelectAll,
}: {
  businesses: Business[];
  selected: Set<string>;
  onToggleSelect: (id: string) => void;
  onToggleSelectAll: () => void;
}) {
  const { openwaSessionId, status } = useAgentSession();
  const sessionReady = status === 'connected' ? openwaSessionId : undefined;

  const allSelected = businesses.length > 0 && selected.size === businesses.length;

  return (
    <table className="data-table">
      <thead>
        <tr>
          <th>
            <input
              type="checkbox"
              checked={allSelected}
              onChange={onToggleSelectAll}
            />
          </th>
          <th>Business Name</th>
          <th>Contact Name</th>
          <th>Phone</th>
          {/* WhatsApp Status Column — inserted after Business Name */}
          <th>WhatsApp</th>
          <th>Actions</th>
        </tr>
      </thead>
      <tbody>
        {businesses.map((business) => (
          <tr key={business.id} className={selected.has(business.id) ? 'selected' : ''}>
            <td>
              <input
                type="checkbox"
                checked={selected.has(business.id)}
                onChange={() => onToggleSelect(business.id)}
              />
            </td>
            <td>{business.businessName}</td>
            <td>{business.contactName}</td>
            <td>{business.phone}</td>
            {/* WhatsApp Status Cell */}
            <td>
              <WhatsAppStatusCell
                sessionId={sessionReady}
                phoneNumber={business.phone}
              />
            </td>
            <td>{/* Actions */}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
```

---

## Bulk WhatsApp Check (Optimization)

For tables with many rows, check WhatsApp status in batches:

```typescript
// services/whatsapp-batch-check.service.ts
import { ContactService } from './openwa.contacts';
import { normalizePhone } from '../utils/phone';

export const WhatsAppBatchCheck = {
  /**
   * Check WhatsApp status for multiple numbers.
   * Uses Promise.allSettled to check in parallel with concurrency limit.
   */
  async checkBatch(
    sessionId: string,
    phoneNumbers: string[],
    concurrency = 5
  ): Promise<Map<string, boolean>> {
    const results = new Map<string, boolean>();
    const normalized = phoneNumbers
      .map((p) => ({ original: p, cleaned: normalizePhone(p) }))
      .filter((p): p is { original: string; cleaned: string } => p.cleaned !== null);

    // Process in chunks of `concurrency`
    for (let i = 0; i < normalized.length; i += concurrency) {
      const chunk = normalized.slice(i, i + concurrency);
      const checks = await Promise.allSettled(
        chunk.map((p) => ContactService.checkWhatsApp(sessionId, p.cleaned))
      );

      checks.forEach((result, idx) => {
        const original = chunk[idx].original;
        if (result.status === 'fulfilled') {
          results.set(original, result.value.registered);
        } else {
          results.set(original, false);
        }
      });
    }

    return results;
  },
};
```

---

## Caching Strategy

WhatsApp registration status rarely changes. Cache results for 24 hours:

```typescript
// services/whatsapp-cache.service.ts
import { redis } from '../redis-client'; // Your Redis client

const CACHE_TTL = 86400; // 24 hours

export const WhatsAppCache = {
  key(phone: string): string {
    return `wa:status:${phone.replace(/\D/g, '')}`;
  },

  async get(phone: string): Promise<boolean | null> {
    const cached = await redis.get(this.key(phone));
    return cached !== null ? cached === '1' : null;
  },

  async set(phone: string, registered: boolean): Promise<void> {
    await redis.setex(this.key(phone), CACHE_TTL, registered ? '1' : '0');
  },

  async clear(phone: string): Promise<void> {
    await redis.del(this.key(phone));
  },
};
```

### Cached Check Hook

```typescript
// hooks/useWhatsAppStatusCached.ts
import { useState, useEffect } from 'react';
import { ContactService } from '../services/openwa.contacts';
import { WhatsAppCache } from '../services/whatsapp-cache.service';
import { normalizePhone } from '../utils/phone';

export function useWhatsAppStatusCached(
  sessionId: string | undefined,
  phoneNumber: string | undefined
) {
  const [registered, setRegistered] = useState(false);
  const [checking, setChecking] = useState(false);

  useEffect(() => {
    const normalized = normalizePhone(phoneNumber);
    if (!sessionId || !normalized) {
      setRegistered(false);
      return;
    }

    let cancelled = false;

    async function check() {
      setChecking(true);

      // Check cache first
      const cached = await WhatsAppCache.get(normalized!);
      if (cached !== null) {
        if (!cancelled) {
          setRegistered(cached);
          setChecking(false);
        }
        return;
      }

      // Fetch from OpenWA
      try {
        const result = await ContactService.checkWhatsApp(sessionId!, normalized!);
        await WhatsAppCache.set(normalized!, result.registered);
        if (!cancelled) {
          setRegistered(result.registered);
        }
      } catch {
        if (!cancelled) setRegistered(false);
      } finally {
        if (!cancelled) setChecking(false);
      }
    }

    const timer = setTimeout(check, 300);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [sessionId, phoneNumber]);

  return { registered, checking };
}
```

---

## Error Handling

| Scenario | Behavior |
|----------|----------|
| No active session | Show gray icon with tooltip "Sign in to check" |
| API timeout | Treat as not registered, retry on next render |
| Invalid phone format | Show "—" |
| Rate limited | Back off and retry with exponential delay |
| Session disconnected | Batch checks fail gracefully, show cached data |

---

## Performance Guidelines

1. **Debounce**: Wait 300-500ms after phone number changes before checking
2. **Batch**: Check at most 5 numbers in parallel
3. **Cache**: Cache results for 24 hours using Redis
4. **Lazy**: Only check visible rows (use intersection observer)
5. **Abort**: Cancel in-flight checks when component unmounts
