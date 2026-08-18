"use client";

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { QK } from "@/lib/queryKeys";
import { apiFetch } from "@/lib/apiFetch";

export function useBusinesses(
  filters: Record<string, string | number | undefined> = {},
) {
  const params = new URLSearchParams();
  Object.entries(filters).forEach(([k, v]) => {
    if (v !== undefined && v !== "" && v !== null) params.set(k, String(v));
  });
  return useQuery({
    queryKey: QK.businesses.list(filters),
    queryFn: () => apiFetch(`/api/businesses?${params}`),
  });
}

export function useBusinessDetail(id: string) {
  return useQuery({
    queryKey: QK.businesses.detail(id),
    queryFn: () => apiFetch(`/api/businesses/${id}`),
    enabled: !!id,
  });
}

export function useDistinctCategories() {
  return useQuery({
    queryKey: QK.businesses.meta.categories(),
    queryFn: async () => {
      const res = await fetch('/api/businesses/meta/categories');
      const data = await res.json();
      return data.data as string[];
    },
    staleTime: 5 * 60_000,
  });
}

export function useUpdateBusiness() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: Record<string, unknown> }) =>
      apiFetch(`/api/businesses/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      }),
    onSuccess: (_, { id }) => {
      qc.invalidateQueries({ queryKey: QK.businesses.all() });
      qc.invalidateQueries({ queryKey: QK.businesses.detail(id) });
    },
  });
}
