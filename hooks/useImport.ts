'use client';

import { useQuery } from '@tanstack/react-query';
import { QK } from '@/lib/queryKeys';
import { useImport as useImportMutation } from './useImportExport';

async function apiFetch(url: string) {
  const res = await fetch(url);
  const json = await res.json();
  if (!res.ok) throw new Error(json.error?.message || 'Request failed');
  return json;
}

export function useImport() {
  return useImportMutation();
}

export function useImportBatches(filters: Record<string, string | number> = {}) {
  const params = new URLSearchParams();
  Object.entries(filters).forEach(([k, v]) => {
    if (v !== undefined && v !== '' && v !== null) params.set(k, String(v));
  });

  return useQuery({
    queryKey: QK.import.batches(filters),
    queryFn: () => apiFetch(`/api/import?${params}`),
  });
}
