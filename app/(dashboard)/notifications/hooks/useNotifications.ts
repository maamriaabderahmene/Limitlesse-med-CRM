'use client';

import { useState, useCallback } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { NotificationFilters, NotificationItem, NotificationsPageMeta } from '../types';

interface NotificationsResponse {
  success: boolean;
  data: NotificationItem[];
  meta: NotificationsPageMeta;
}

interface UseNotificationsOptions {
  initialFilters?: Partial<NotificationFilters>;
}

export function useNotifications(options: UseNotificationsOptions = {}) {
  const queryClient = useQueryClient();
  
  const [filters, setFilters] = useState<NotificationFilters>({
    read: 'all',
    type: 'all',
    ...options.initialFilters,
  });
  
  const [page, setPage] = useState(1);
  const limit = 10;

  // Build query params
  const buildQueryParams = useCallback(() => {
    const params = new URLSearchParams();
    params.set('page', page.toString());
    params.set('limit', limit.toString());
    
    if (filters.read === 'unread') params.set('read', 'false');
    if (filters.read === 'read') params.set('read', 'true');
    if (filters.type !== 'all') params.set('type', filters.type);
    
    return params.toString();
  }, [page, filters]);

  // Fetch notifications
  const query = useQuery<NotificationsResponse>({
    queryKey: ['notifications', page, filters],
    queryFn: async () => {
      const res = await fetch(`/api/notifications?${buildQueryParams()}`);
      if (!res.ok) throw new Error('Failed to fetch notifications');
      return res.json();
    },
  });

  // Fetch unread count
  const unreadCountQuery = useQuery<{ success: boolean; data: { count: number } }>({
    queryKey: ['notifications-unread-count'],
    queryFn: async () => {
      const res = await fetch('/api/notifications/unread-count');
      if (!res.ok) throw new Error('Failed to fetch unread count');
      return res.json();
    },
  });

  // Mark as read mutation
  const markAsReadMutation = useMutation({
    mutationFn: async (notificationId: string) => {
      const res = await fetch(`/api/notifications/${notificationId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ read: true }),
      });
      if (!res.ok) throw new Error('Failed to mark as read');
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
      queryClient.invalidateQueries({ queryKey: ['notifications-unread-count'] });
    },
  });

  // Mark all as read mutation
  const markAllAsReadMutation = useMutation({
    mutationFn: async () => {
      const res = await fetch('/api/notifications/mark-all-read', { method: 'PATCH' });
      if (!res.ok) throw new Error('Failed to mark all as read');
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
      queryClient.invalidateQueries({ queryKey: ['notifications-unread-count'] });
    },
  });

  // Delete notification mutation
  const deleteMutation = useMutation({
    mutationFn: async (notificationId: string) => {
      const res = await fetch(`/api/notifications/${notificationId}`, { method: 'DELETE' });
      if (!res.ok) throw new Error('Failed to delete notification');
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
      queryClient.invalidateQueries({ queryKey: ['notifications-unread-count'] });
    },
  });

  return {
    // Data
    notifications: query.data?.data || [],
    meta: query.data?.meta,
    unreadCount: unreadCountQuery.data?.data?.count || 0,
    
    // State
    filters,
    setFilters: (newFilters: Partial<NotificationFilters>) => {
      setFilters((prev) => ({ ...prev, ...newFilters }));
      setPage(1); // Reset to first page on filter change
    },
    page,
    setPage,
    
    // Status
    isLoading: query.isLoading,
    isError: query.isError,
    
    // Actions
    markAsRead: markAsReadMutation.mutate,
    markAllAsRead: markAllAsReadMutation.mutate,
    deleteNotification: deleteMutation.mutate,
    
    // Mutation status
    isMarkingAsRead: markAsReadMutation.isPending,
    isMarkingAllAsRead: markAllAsReadMutation.isPending,
    isDeleting: deleteMutation.isPending,
  };
}

export type UseNotificationsReturn = ReturnType<typeof useNotifications>;
