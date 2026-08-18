'use client';

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { QK } from '@/lib/queryKeys';
import { apiFetch } from '@/lib/apiFetch';

type NotificationFilters = {
  unreadOnly?: boolean;
  page?: number;
  limit?: number;
};

function buildParams(filters: NotificationFilters) {
  const params = new URLSearchParams();
  if (filters.unreadOnly) params.set('read', 'false');
  if (filters.page) params.set('page', String(filters.page));
  if (filters.limit) params.set('limit', String(filters.limit));
  return params.toString();
}

export function useNotifications(filters: NotificationFilters = {}) {
  const params = buildParams(filters);
  return useQuery({
    queryKey: QK.notifications.list(filters),
    queryFn: () => apiFetch(`/api/notifications?${params}`),
    refetchInterval: 30_000,
  });
}

export function useUnreadCount() {
  return useQuery({
    queryKey: [...QK.notifications.all(), 'unread-count'],
    queryFn: () => apiFetch('/api/notifications/unread-count'),
    refetchInterval: 30_000,
  });
}

export function useMarkAllAsRead() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () =>
      apiFetch('/api/notifications/mark-all-read', { method: 'PATCH' }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: QK.notifications.all() });
    },
  });
}

export function useMarkAsRead() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) =>
      apiFetch(`/api/notifications/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ read: true }),
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: QK.notifications.all() });
    },
  });
}
