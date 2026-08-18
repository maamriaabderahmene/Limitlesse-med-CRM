'use client';

import { useQuery } from '@tanstack/react-query';
import { QK } from '@/lib/queryKeys';

async function apiFetch(url: string) {
  const res = await fetch(url);
  const json = await res.json();
  if (!res.ok) throw new Error(json.error?.message || 'Request failed');
  return json;
}

export function useAnalytics(timeRange = 'thisWeek') {
  return useQuery({
    queryKey: QK.analytics.dashboard(timeRange),
    queryFn: () => apiFetch(`/api/analytics?timeRange=${timeRange}`),
    refetchInterval: 60_000,
  });
}
