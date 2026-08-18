'use client';

import { useState, useEffect, useRef } from 'react';

const DEBOUNCE_MS = 300; // 300ms debounce after mount (per Prompt 10)
const CACHE_TTL_MS = 3600000; // 1 hour cache (per Prompt 10)

interface CachedStatus {
  isOnWhatsApp: boolean;
  ts: number;
}

const statusCache = new Map<string, CachedStatus>();

function normalizePhone(phone: string | null | undefined): string | null {
  if (!phone) return null;
  const cleaned = phone.replace(/\D/g, '');
  if (cleaned.length < 7) return null;
  return cleaned;
}

function getCachedStatus(phone: string): CachedStatus | undefined {
  const cached = statusCache.get(phone);
  if (cached && Date.now() - cached.ts < CACHE_TTL_MS) return cached;
  return undefined;
}

function setCachedStatus(phone: string, isOnWhatsApp: boolean): void {
  statusCache.set(phone, { isOnWhatsApp, ts: Date.now() });
}

interface UseWhatsAppStatusInput {
  sessionId: string | undefined;
  phoneNumber: string | undefined;
  collection?: 'client' | 'business';
  documentId?: string | undefined;
}

export interface WhatsAppStatusResult {
  registered: boolean;
  checking: boolean;
  error: string | null;
  status: 'verified' | 'none' | 'unknown' | null;
}

export function useWhatsAppStatus(input: UseWhatsAppStatusInput | string | undefined): WhatsAppStatusResult;
export function useWhatsAppStatus(
  sessionId: string | undefined,
  phoneNumber: string | undefined
): WhatsAppStatusResult;
export function useWhatsAppStatus(
  sessionIdOrInput: string | UseWhatsAppStatusInput | undefined,
  phoneNumberArg?: string | undefined
): WhatsAppStatusResult {
  const [result, setResult] = useState<WhatsAppStatusResult>({
    registered: false,
    checking: false,
    error: null,
    status: null,
  });

  const debounceRef = useRef<ReturnType<typeof setTimeout>>();

  // Normalize arguments — supports both old (sessionId, phoneNumber) and new ({ sessionId, phoneNumber, collection, documentId })
  let sessionId: string | undefined;
  let phoneNumber: string | undefined;
  let collection: 'client' | 'business' | undefined;
  let documentId: string | undefined;

  if (sessionIdOrInput && typeof sessionIdOrInput === 'object') {
    sessionId = sessionIdOrInput.sessionId;
    phoneNumber = sessionIdOrInput.phoneNumber;
    collection = sessionIdOrInput.collection;
    documentId = sessionIdOrInput.documentId;
  } else {
    sessionId = sessionIdOrInput;
    phoneNumber = phoneNumberArg;
  }

  useEffect(() => {
    const normalized = normalizePhone(phoneNumber);

    if (!sessionId || !normalized) {
      setResult({ registered: false, checking: false, error: null, status: null });
      return;
    }

    // Cache hit — return without hitting the API
    const cached = getCachedStatus(normalized);
    if (cached) {
      setResult({
        registered: cached.isOnWhatsApp,
        checking: false,
        error: null,
        status: cached.isOnWhatsApp ? 'verified' : 'none',
      });
      return;
    }

    if (debounceRef.current) {
      clearTimeout(debounceRef.current);
    }

    setResult((r) => ({ ...r, checking: true, error: null }));

    debounceRef.current = setTimeout(async () => {
      try {
        // If we have a collection + documentId, use the cached check-number endpoint
        if (collection && documentId) {
          const res = await fetch('/api/whatsapp/check-number', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ phoneNumber: normalized, collection, documentId }),
          });
          const json = await res.json();
          if (json.success) {
            const isOnWhatsApp = json.data?.registered || false;
            setCachedStatus(normalized, isOnWhatsApp);
            setResult({
              registered: isOnWhatsApp,
              checking: false,
              error: null,
              status: json.data?.status || (isOnWhatsApp ? 'verified' : 'none'),
            });
            return;
          }
          // Fall through to direct check if check-number fails
        }

        // Direct check via OpenWA contacts API
        const res = await fetch(`/api/whatsapp/contacts/check?phone=${normalized}`);
        const json = await res.json();
        if (json.success) {
          const isOnWhatsApp = json.data?.registered || false;
          setCachedStatus(normalized, isOnWhatsApp);
          setResult({
            registered: isOnWhatsApp,
            checking: false,
            error: null,
            status: isOnWhatsApp ? 'verified' : 'none',
          });
        } else {
          setResult({ registered: false, checking: false, error: null, status: 'unknown' });
        }
      } catch {
        setResult({ registered: false, checking: false, error: null, status: 'unknown' });
      }
    }, DEBOUNCE_MS);

    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, [sessionId, phoneNumber, collection, documentId]);

  return result;
}
