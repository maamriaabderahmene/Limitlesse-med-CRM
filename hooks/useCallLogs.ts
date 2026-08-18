'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { QK } from '@/lib/queryKeys';

async function apiFetch(url: string, options?: RequestInit) {
  const res = await fetch(url, options);
  const json = await res.json();
  if (!res.ok) throw new Error(json.error?.message || 'Request failed');
  return json;
}

export function useLogCall() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: Record<string, unknown>) =>
      apiFetch('/api/call-logs', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: QK.callLogs.all() });
      qc.invalidateQueries({ queryKey: QK.businesses.all() });
      qc.invalidateQueries({ queryKey: QK.sessions.all() });
    },
  });
}
