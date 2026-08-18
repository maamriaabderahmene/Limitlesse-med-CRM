'use client';

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { QK } from '@/lib/queryKeys';
import { apiFetch } from '@/lib/apiFetch';

export function useContactNotes(clientId: string) {
  return useQuery({
    queryKey: QK.clients.contactNotes(clientId),
    queryFn: () => apiFetch(`/api/clients/${clientId}/contact-notes`),
    enabled: !!clientId,
  });
}

export function useAddContactNote(clientId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: { note: string }) =>
      apiFetch(`/api/clients/${clientId}/contact-notes`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: QK.clients.contactNotes(clientId) });
      qc.invalidateQueries({ queryKey: QK.clients.contactHistory(clientId) });
    },
  });
}

export function useUpdateContactNote(clientId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ noteId, data }: { noteId: string; data: { note: string } }) =>
      apiFetch(`/api/clients/${clientId}/contact-notes/${noteId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: QK.clients.contactNotes(clientId) });
      qc.invalidateQueries({ queryKey: QK.clients.contactHistory(clientId) });
    },
  });
}

export function useDeleteContactNote(clientId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (noteId: string) =>
      apiFetch(`/api/clients/${clientId}/contact-notes/${noteId}`, { method: 'DELETE' }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: QK.clients.contactNotes(clientId) });
      qc.invalidateQueries({ queryKey: QK.clients.contactHistory(clientId) });
    },
  });
}

export function useContactHistory(clientId: string) {
  return useQuery({
    queryKey: QK.clients.contactHistory(clientId),
    queryFn: () => apiFetch(`/api/clients/${clientId}/contact-history`),
    enabled: !!clientId,
  });
}
