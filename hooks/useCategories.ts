'use client';

import { useQuery } from '@tanstack/react-query';
import { QK } from '@/lib/queryKeys';
import { apiFetch } from '@/lib/apiFetch';

export function useCategories(search?: string) {
  const params = search ? `?search=${encodeURIComponent(search)}` : '';
  return useQuery({
    queryKey: QK.categories.all(),
    queryFn: () => apiFetch(`/api/categories${params}`),
    staleTime: 1000 * 60 * 5,
  });
}
