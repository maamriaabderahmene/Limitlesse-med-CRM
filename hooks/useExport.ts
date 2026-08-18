'use client';

import { useExport as useExportMutation } from './useImportExport';

export function useExport() {
  return useExportMutation();
}

export async function downloadImportTemplate() {
  const res = await fetch('/api/import/template');
  if (!res.ok) {
    const json = await res.json();
    throw new Error(json.error?.message || 'Template download failed');
  }

  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'limitlessemed-import-template.xlsx';
  a.click();
  URL.revokeObjectURL(url);
}
