'use client';

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { QK } from '@/lib/queryKeys';
import { apiFetch } from '@/lib/apiFetch';

type UserFilters = Record<string, string | number | boolean>;

function buildUserParams(filters: UserFilters) {
  const params = new URLSearchParams();
  Object.entries(filters).forEach(([k, v]) => {
    if (v !== undefined && v !== '' && v !== null) params.set(k, String(v));
  });
  return params.toString();
}

export function useUsers(filters: UserFilters = {}) {
  const params = buildUserParams(filters);
  return useQuery({
    queryKey: QK.users.list(filters),
    queryFn: () => apiFetch(`/api/users?${params}`),
  });
}

export function useWorkersForAssignment(enabled = true) {
  const filters = { roles: 'CC,COMMERCIAL', isActive: true };
  const params = buildUserParams(filters);
  return useQuery({
    queryKey: QK.users.list(filters),
    queryFn: () => apiFetch(`/api/users?${params}`),
    enabled,
  });
}

export function useUserDetail(id: string) {
  return useQuery({
    queryKey: QK.users.detail(id),
    queryFn: () => apiFetch(`/api/users/${id}`),
    enabled: !!id,
  });
}

export function useCreateUser() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: Record<string, unknown>) =>
      apiFetch('/api/users', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      }),
    onSuccess: () => qc.invalidateQueries({ queryKey: QK.users.all() }),
  });
}

export function useUpdateUser() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: Record<string, unknown> }) =>
      apiFetch(`/api/users/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      }),
    onSuccess: (_, { id }) => {
      qc.invalidateQueries({ queryKey: QK.users.all() });
      qc.invalidateQueries({ queryKey: QK.users.detail(id) });
    },
  });
}
