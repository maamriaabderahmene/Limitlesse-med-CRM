'use client';

import { useQuery } from '@tanstack/react-query';
import { QK } from '@/lib/queryKeys';
import { apiFetch } from '@/lib/apiFetch';

export function useSurveyAnalytics(filters: Record<string, string | number | undefined> = {}) {
  const params = new URLSearchParams();
  Object.entries(filters).forEach(([k, v]) => {
    if (v !== undefined && v !== '' && v !== null) params.set(k, String(v));
  });
  return useQuery({
    queryKey: QK.surveyAnalytics.dashboard(filters),
    queryFn: () => apiFetch(`/api/survey-analytics?${params}`),
    refetchInterval: 60_000,
  });
}
