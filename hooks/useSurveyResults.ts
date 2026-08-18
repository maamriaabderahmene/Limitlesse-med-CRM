'use client';

import { useQuery } from '@tanstack/react-query';
import { QK } from '@/lib/queryKeys';
import { apiFetch } from '@/lib/apiFetch';

export function useSurveyResults(filters: Record<string, string | number | undefined> = {}) {
  const params = new URLSearchParams();
  Object.entries(filters).forEach(([k, v]) => {
    if (v !== undefined && v !== '' && v !== null) params.set(k, String(v));
  });
  return useQuery({
    queryKey: QK.surveyResults.list(filters),
    queryFn: () => apiFetch(`/api/survey-results?${params}`),
  });
}

export function useSurveyResultDetail(id: string) {
  return useQuery({
    queryKey: QK.surveyResults.detail(id),
    queryFn: () => apiFetch(`/api/surveys/${id}/response`),
    enabled: !!id,
  });
}
