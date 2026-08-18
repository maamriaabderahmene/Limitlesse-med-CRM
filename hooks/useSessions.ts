'use client';

import { useQuery } from '@tanstack/react-query';
import { QK } from '@/lib/queryKeys';
import { apiFetch } from '@/lib/apiFetch';

export function useSessions(filters: Record<string, string | number> = {}) {
  const params = new URLSearchParams();
  Object.entries(filters).forEach(([k, v]) => {
    if (v !== undefined && v !== '' && v !== null) params.set(k, String(v));
  });

  return useQuery({
    queryKey: QK.sessions.list(filters),
    queryFn: () => apiFetch(`/api/sessions?${params}`),
    refetchInterval: 60_000,
  });
}
