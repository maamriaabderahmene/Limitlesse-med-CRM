'use client';

import { useState, useEffect, useRef } from 'react';
import { useSession } from 'next-auth/react';

interface EligibilityState {
  canSend: boolean;
  isLoading: boolean;
  phoneNumber: string | null;
  sessionId: string | null;
  error: string | null;
}

export function useWhatsAppEligibility() {
  const { data: session } = useSession();
  const user = session?.user as Record<string, unknown> | undefined;
  const userId = user?.id as string | undefined;

  const [state, setState] = useState<EligibilityState>({
    canSend: false,
    isLoading: true,
    phoneNumber: null,
    sessionId: null,
    error: null,
  });

  const isMountedRef = useRef(true);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    if (!userId) {
      setState((s) => ({ ...s, isLoading: false }));
      return;
    }

    (async () => {
      try {
        const res = await fetch('/api/whatsapp/session');
        const json = await res.json();
        if (!isMountedRef.current) return;

        if (json.success && json.data && json.data.status === 'connected') {
          setState({
            canSend: true,
            isLoading: false,
            phoneNumber: json.data.phoneNumber || null,
            sessionId: json.data.openwaSessionId || null,
            error: null,
          });
        } else {
          setState({
            canSend: false,
            isLoading: false,
            phoneNumber: null,
            sessionId: json.data?.openwaSessionId || null,
            error: null,
          });
        }
      } catch (err) {
        if (!isMountedRef.current) return;
        setState({
          canSend: false,
          isLoading: false,
          phoneNumber: null,
          sessionId: null,
          error: err instanceof Error ? err.message : 'Check failed',
        });
      }
    })();
  }, [userId]);

  return state;
}
