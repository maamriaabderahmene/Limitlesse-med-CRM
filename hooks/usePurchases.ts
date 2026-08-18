'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { QK } from '@/lib/queryKeys';
import { apiFetch } from '@/lib/apiFetch';

export function useAddPurchase(clientId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: Record<string, unknown>) =>
      apiFetch(`/api/clients/${clientId}/purchases`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: QK.clients.detail(clientId) });
      qc.invalidateQueries({ queryKey: QK.clients.all() });
    },
  });
}

export function useUpdatePurchase(clientId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ purchaseId, data }: { purchaseId: string; data: Record<string, unknown> }) =>
      apiFetch(`/api/clients/${clientId}/purchases/${purchaseId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: QK.clients.detail(clientId) });
    },
  });
}

export function useDeletePurchase(clientId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (purchaseId: string) =>
      apiFetch(`/api/clients/${clientId}/purchases/${purchaseId}`, {
        method: 'DELETE',
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: QK.clients.detail(clientId) });
      qc.invalidateQueries({ queryKey: QK.clients.all() });
    },
  });
}
