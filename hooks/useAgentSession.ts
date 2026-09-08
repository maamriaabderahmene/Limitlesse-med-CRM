'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import { useSession } from 'next-auth/react';
import { usePathname } from 'next/navigation';

export interface SessionState {
  id: string | null;
  openwaSessionId: string | null;
  name: string;
  pushName: string | null;
  status: 'stopped' | 'starting' | 'connected' | 'disconnected' | 'error' | null;
  phoneNumber: string | null;
  qrCode: string | null;
  loading: boolean;
  error: string | null;
}

const POLL_INTERVAL_MS = 3000;
const CONNECTED_POLL_MS = 30000;
const MAX_STARTUP_POLL_TIME = 300000;
const BACKGROUND_REFRESH_MS = 60000;

const POLLING_PREFIXES = [
  '/whatsapp/signin',
  '/whatsapp/templates',
  '/whatsapp/chat',
  '/whatsapp/history',
];

const CHECK_ONCE_PREFIXES = [
  '/whatsapp/clients',
  '/whatsapp/businesses',
  '/whatsapp/conversations',
  '/whatsapp/campaigns',
  '/whatsapp/contacts',
  '/whatsapp/groups',
  '/whatsapp/labels',
  '/whatsapp/channels',
  '/whatsapp/status',
  '/whatsapp/catalog',
  '/whatsapp/plugins',
  '/whatsapp/dashboard',
  '/whatsapp/webhooks',
  '/whatsapp/admin',
  '/whatsapp/sessions',
  '/whatsapp/queue',
  '/whatsapp/history',
  '/clients',
  '/businesses',
];

function mapResponseToState(json: any, userName?: string): Partial<SessionState> | null {
  if (!json?.success || !json?.data) return null;
  const s = json.data;
  if (s.status === 'none' || s.status === null) return null;
  return {
    id: s._id || s.id || null,
    openwaSessionId: s.openwaSessionId || null,
    name: s.name || `agent-${userName || 'unknown'}`,
    pushName: s.pushName || null,
    status: s.status,
    phoneNumber: s.phoneNumber || null,
  };
}

async function fetchSession(): Promise<any> {
  try {
    const res = await fetch('/api/whatsapp/session');
    return await res.json();
  } catch {
    return null;
  }
}

export function useAgentSession() {
  const { data: session } = useSession();
  const pathname = usePathname();
  const user = session?.user as Record<string, unknown> | undefined;
  const userId = user?.id as string | undefined;
  const userName = user?.name as string | undefined;

  const requiresPolling = POLLING_PREFIXES.some((p) => pathname?.startsWith(p));
  const requiresCheckOnce = CHECK_ONCE_PREFIXES.some((p) => pathname?.startsWith(p));
  const isIdlePage = !requiresPolling && !requiresCheckOnce;

  const [state, setState] = useState<SessionState>({
    id: null,
    openwaSessionId: null,
    name: '',
    pushName: null,
    status: null,
    phoneNumber: null,
    qrCode: null,
    loading: false,
    error: null,
  });

  const pollTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pollStartTimeRef = useRef<number>(0);
  const isMountedRef = useRef(true);
  const hasCheckedOnceRef = useRef(false);
  const backgroundTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      if (pollTimerRef.current) {
        clearTimeout(pollTimerRef.current);
        pollTimerRef.current = null;
      }
      if (backgroundTimerRef.current) {
        clearInterval(backgroundTimerRef.current);
        backgroundTimerRef.current = null;
      }
    };
  }, []);

  // Idle page — do nothing, return default state
  useEffect(() => {
    if (!isIdlePage) return;
    setState({
      id: null,
      openwaSessionId: null,
      name: '',
      pushName: null,
      status: null,
      phoneNumber: null,
      qrCode: null,
      loading: false,
      error: null,
    });
  }, [isIdlePage]);

  // One-time check + background refresh for WhatsApp clients/businesses pages
  useEffect(() => {
    if (!userId) return;
    if (!requiresCheckOnce) return;
    if (hasCheckedOnceRef.current) return;
    hasCheckedOnceRef.current = true;

    const doCheck = async () => {
      const json = await fetchSession();
      if (!isMountedRef.current) return;

      const mapped = mapResponseToState(json, userName);
      if (mapped) {
        setState((prev) => ({ ...prev, ...mapped, loading: false, error: null }));
      } else {
        setState((s) => ({ ...s, status: null, loading: false, error: null }));
      }
    };

    doCheck();

    // Background refresh every 60s so stale data doesn't persist
    backgroundTimerRef.current = setInterval(doCheck, BACKGROUND_REFRESH_MS);

    return () => {
      if (backgroundTimerRef.current) {
        clearInterval(backgroundTimerRef.current);
        backgroundTimerRef.current = null;
      }
      hasCheckedOnceRef.current = false;
    };
  }, [userId, requiresCheckOnce, userName]);

  // Active polling for WhatsApp signin/templates pages
  useEffect(() => {
    if (!userId) return;
    if (!requiresPolling) return;

    refresh(true);
    startPolling();

    return () => {
      if (pollTimerRef.current) {
        clearTimeout(pollTimerRef.current);
        pollTimerRef.current = null;
      }
      hasCheckedOnceRef.current = false;
    };
  }, [userId, requiresPolling]);

  const applySessionData = useCallback((json: any) => {
    const mapped = mapResponseToState(json, userName);
    if (mapped) {
      setState((prev) => ({ ...prev, ...mapped, loading: false, error: null }));
    } else {
      setState((s) => ({ ...s, status: null, loading: false, error: null }));
    }
  }, [userName]);

  const refresh = useCallback(async (silent = false) => {
    if (!userId) return;
    if (!silent) setState((s) => ({ ...s, loading: true, error: null }));

    const json = await fetchSession();
    if (!isMountedRef.current) return;
    applySessionData(json);
  }, [userId, applySessionData]);

  const startPolling = useCallback(() => {
    if (pollTimerRef.current) clearTimeout(pollTimerRef.current);
    pollStartTimeRef.current = Date.now();

    const poll = async () => {
      if (!isMountedRef.current) return;

      if (Date.now() - pollStartTimeRef.current > MAX_STARTUP_POLL_TIME) {
        setState((s) => ({ ...s, error: 'Connection timed out. Please try again.', loading: false }));
        return;
      }

      const json = await fetchSession();
      if (!isMountedRef.current) return;

      const mapped = mapResponseToState(json, userName);
      if (mapped) {
        setState((prev) => ({ ...prev, ...mapped, loading: false, error: null }));

        if (mapped.status === 'connected') {
          setState((prev) => ({ ...prev, qrCode: null }));
          pollTimerRef.current = setTimeout(poll, CONNECTED_POLL_MS);
          return;
        }

        if (mapped.status === 'starting') {
          try {
            const qrRes = await fetch('/api/whatsapp/session/qr');
            const qrJson = await qrRes.json();
            if (qrJson.success && qrJson.data?.qrCode && isMountedRef.current) {
              setState((prev) => ({ ...prev, qrCode: qrJson.data.qrCode }));
            }
          } catch {
            // QR not ready yet
          }
        }
      } else {
        setState((s) => ({ ...s, status: null, loading: false, error: null }));
      }

      if (isMountedRef.current) {
        pollTimerRef.current = setTimeout(poll, POLL_INTERVAL_MS);
      }
    };

    pollTimerRef.current = setTimeout(poll, 500);
  }, [userId, userName]);

  const start = useCallback(async () => {
    if (!userId) return;
    setState((s) => ({ ...s, loading: true, error: null }));

    try {
      const res = await fetch('/api/whatsapp/session', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'start' }),
      });
      const json = await res.json();
      if (!isMountedRef.current) return;

      if (!json.success) {
        const errMsg = json.error?.message || '';
        if (errMsg.toLowerCase().includes('already') || errMsg.toLowerCase().includes('started')) {
          await refresh(true);
          startPolling();
          return;
        }
        throw new Error(errMsg);
      }

      // Check if session is already connected from response
      const mapped = mapResponseToState(json, userName);
      if (mapped?.status === 'connected') {
        setState((prev) => ({ ...prev, ...mapped, loading: false, error: null }));
        pollTimerRef.current = setTimeout(async () => await refresh(true), CONNECTED_POLL_MS);
        return;
      }

      setState((s) => ({ ...s, status: 'starting', loading: false }));
      startPolling();
    } catch (err) {
      if (!isMountedRef.current) return;
      setState((s) => ({
        ...s,
        loading: false,
        error: err instanceof Error ? err.message : 'Failed to start',
      }));
    }
  }, [userId, refresh, startPolling, userName]);

  const pause = useCallback(async () => {
    if (!userId) return;
    setState((s) => ({ ...s, loading: true }));
    if (pollTimerRef.current) { clearTimeout(pollTimerRef.current); pollTimerRef.current = null; }

    try {
      const res = await fetch('/api/whatsapp/session', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'pause' }),
      });
      const json = await res.json();
      if (!json.success) throw new Error(json.error?.message || 'Failed to pause');
      if (!isMountedRef.current) return;
      setState((s) => ({ ...s, status: 'stopped', qrCode: null, loading: false }));
    } catch (err) {
      if (!isMountedRef.current) return;
      setState((s) => ({ ...s, loading: false, error: err instanceof Error ? err.message : 'Failed to pause' }));
    }
  }, [userId]);

  const deleteSession = useCallback(async () => {
    if (!userId) return;
    setState((s) => ({ ...s, loading: true }));
    if (pollTimerRef.current) { clearTimeout(pollTimerRef.current); pollTimerRef.current = null; }

    try {
      const res = await fetch('/api/whatsapp/session', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'delete' }),
      });
      const json = await res.json();
      if (!json.success) throw new Error(json.error?.message || 'Failed to delete');
      if (!isMountedRef.current) return;
      setState({ id: null, openwaSessionId: null, name: '', pushName: null, status: null, phoneNumber: null, qrCode: null, loading: false, error: null });
    } catch (err) {
      if (!isMountedRef.current) return;
      setState((s) => ({ ...s, loading: false, error: err instanceof Error ? err.message : 'Failed to delete' }));
    }
  }, [userId]);

  const isConnected = state.status === 'connected';
  const isStarting = state.status === 'starting';
  const hasSession = state.openwaSessionId !== null;

  return {
    ...state,
    isConnected,
    isStarting,
    hasSession,
    refresh,
    start,
    pause,
    delete: deleteSession,
  };
}
