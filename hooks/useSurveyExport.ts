'use client';

import { useCallback } from 'react';

export function useSurveyCsvExport() {
  const exportCsv = useCallback(async (filters: Record<string, string | number | undefined> = {}) => {
    const params = new URLSearchParams();
    Object.entries(filters).forEach(([k, v]) => {
      if (v !== undefined && v !== '' && v !== null) params.set(k, String(v));
    });

    const res = await fetch(`/api/survey-responses/export?${params}`, {
      credentials: 'include',
    });
    if (!res.ok) {
      const errorBody = await res.json().catch(() => ({}));
      throw new Error((errorBody as { error?: { message?: string } })?.error?.message || 'Export failed');
    }

    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'survey-responses.csv';
    a.click();
    URL.revokeObjectURL(url);
  }, []);

  return { exportCsv };
}

export function useSurveyExcelExport() {
  const exportExcel = useCallback(async (filters: Record<string, string | number | undefined> = {}) => {
    const params = new URLSearchParams();
    Object.entries(filters).forEach(([k, v]) => {
      if (v !== undefined && v !== '' && v !== null) params.set(k, String(v));
    });

    const res = await fetch(`/api/survey-responses/export/excel?${params}`, {
      credentials: 'include',
    });
    if (!res.ok) {
      const errorBody = await res.json().catch(() => ({}));
      throw new Error((errorBody as { error?: { message?: string } })?.error?.message || 'Export failed');
    }

    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'survey-analytics.xlsx';
    a.click();
    URL.revokeObjectURL(url);
  }, []);

  return { exportExcel };
}
