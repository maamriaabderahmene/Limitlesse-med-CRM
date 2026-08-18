'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { usePresenceStore } from '@/store/usePresenceStore';
import { QK } from '@/lib/queryKeys';

async function apiFetch(url: string, options?: RequestInit) {
  const res = await fetch(url, options);
  const json = await res.json();
  if (!res.ok) throw new Error(json.error?.message || 'Request failed');
  return json;
}

export function usePresenceToggle() {
  const qc = useQueryClient();
  const { setPresent, setAbsent } = usePresenceStore();

  return useMutation({
    mutationFn: (action: 'CLOCK_IN' | 'CLOCK_OUT') =>
      apiFetch('/api/auth/presence', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action }),
      }),
    onSuccess: (data, action) => {
      if (action === 'CLOCK_IN') {
        setPresent(data.data.sessionId, new Date().toISOString());
      } else {
        setAbsent();
      }
      qc.invalidateQueries({ queryKey: QK.sessions.all() });
    },
  });
}
