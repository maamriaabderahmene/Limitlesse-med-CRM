'use client';

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { QK } from '@/lib/queryKeys';
import { apiFetch } from '@/lib/apiFetch';

export function useSurveys(filters: Record<string, string | number | undefined> = {}) {
  const params = new URLSearchParams();
  Object.entries(filters).forEach(([k, v]) => {
    if (v !== undefined && v !== '' && v !== null) params.set(k, String(v));
  });
  return useQuery({
    queryKey: QK.surveys.list(filters),
    queryFn: () => apiFetch(`/api/surveys?${params}`),
  });
}

export function useSurveyDetail(id: string) {
  return useQuery({
    queryKey: QK.surveys.detail(id),
    queryFn: () => apiFetch(`/api/surveys/${id}`),
    enabled: !!id,
  });
}

export function useCreateSurvey() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: Record<string, unknown>) =>
      apiFetch('/api/surveys', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      }),
    onSuccess: () => qc.invalidateQueries({ queryKey: QK.surveys.all() }),
  });
}

export function useUpdateSurveyStatus() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, status }: { id: string; status: string }) =>
      apiFetch(`/api/surveys/${id}/status`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status }),
      }),
    onSuccess: () => qc.invalidateQueries({ queryKey: QK.surveys.all() }),
  });
}

export function useSurveyResponse(surveyId: string) {
  return useQuery({
    queryKey: QK.surveys.detail(`response-${surveyId}`),
    queryFn: () => apiFetch(`/api/surveys/${surveyId}/response`),
    enabled: !!surveyId,
  });
}
