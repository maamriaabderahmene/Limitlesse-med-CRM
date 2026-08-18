'use client';

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { QK } from '@/lib/queryKeys';
import { apiFetch } from '@/lib/apiFetch';

export function useProducts(filters: Record<string, string | number | undefined> = {}) {
  const params = new URLSearchParams();
  Object.entries(filters).forEach(([k, v]) => {
    if (v !== undefined && v !== '' && v !== null) params.set(k, String(v));
  });
  return useQuery({
    queryKey: QK.products.list(filters),
    queryFn: () => apiFetch(`/api/products?${params}`),
  });
}

export function useProductDetail(id: string) {
  return useQuery({
    queryKey: QK.products.detail(id),
    queryFn: () => apiFetch(`/api/products/${id}`),
    enabled: !!id,
  });
}

export function useProductCategories() {
  return useQuery({
    queryKey: QK.products.categories(),
    queryFn: () => apiFetch('/api/products/categories'),
  });
}
