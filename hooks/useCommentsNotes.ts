'use client';

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { QK } from '@/lib/queryKeys';
import { apiFetch } from '@/lib/apiFetch';

export function useComments(businessId: string) {
  return useQuery({
    queryKey: QK.comments.list(businessId),
    queryFn: () => apiFetch(`/api/businesses/${businessId}/comments`),
    enabled: !!businessId,
  });
}

export function useAddComment() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ businessId, text }: { businessId: string; text: string }) =>
      apiFetch(`/api/businesses/${businessId}/comments`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text }),
      }),
    onSuccess: (_, { businessId }) =>
      qc.invalidateQueries({ queryKey: QK.comments.list(businessId) }),
  });
}

export function useNotes(businessId: string) {
  return useQuery({
    queryKey: QK.notes.list(businessId),
    queryFn: () => apiFetch(`/api/businesses/${businessId}/notes`),
    enabled: !!businessId,
  });
}

export function useAddNote() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      businessId,
      ...data
    }: {
      businessId: string;
      title: string;
      body: string;
      color?: string;
    }) =>
      apiFetch(`/api/businesses/${businessId}/notes`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      }),
    onSuccess: (_, { businessId }) =>
      qc.invalidateQueries({ queryKey: QK.notes.list(businessId) }),
  });
}
