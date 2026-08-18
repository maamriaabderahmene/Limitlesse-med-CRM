'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { QK } from '@/lib/queryKeys';

export function useImport() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (formData: FormData) => {
      const res = await fetch('/api/import', { method: 'POST', body: formData });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error?.message || 'Import failed');
      return json;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: QK.businesses.all() });
      qc.invalidateQueries({ queryKey: QK.import.all() });
    },
  });
}

export function useExport() {
  return useMutation({
    mutationFn: async (data: { fields: string[]; filters?: Record<string, string> }) => {
      const res = await fetch('/api/export', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      });
      if (!res.ok) {
        const json = await res.json();
        throw new Error(json.error?.message || 'Export failed');
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `limitlessemed-export-${Date.now()}.xlsx`;
      a.click();
      URL.revokeObjectURL(url);
    },
  });
}
