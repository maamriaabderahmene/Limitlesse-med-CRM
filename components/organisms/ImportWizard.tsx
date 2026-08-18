'use client';

import { ChangeEvent, useMemo, useState } from 'react';
import { CheckCircleOutline, UploadFileOutlined, WarningAmberOutlined } from '@mui/icons-material';
import { Box, Divider, Stack, Typography } from '@mui/material';
import { useModalStore } from '@/store/useModalStore';
import { useImport } from '@/hooks/useImportExport';
import {
  AppAlert,
  AppButton,
  AppDialog,
  AppSelect,
  AppTextField,
} from '@/app/src/components/ui';

type ImportErrorItem = {
  row?: number;
  field?: string;
  message?: string;
};

type ImportResultData = {
  processed?: number;
  imported?: number;
  skipped?: number;
  duplicates?: number;
  errorCount?: number;
  errors?: ImportErrorItem[];
  wilayaStrategy?: string;
  wilayaCode?: string | null;
};

export default function ImportWizard() {
  const { importWizardOpen, closeImportWizard } = useModalStore();
  const importMutation = useImport();

  const [file, setFile] = useState<File | null>(null);
  const [wilayaCode, setWilayaCode] = useState('');
  const [result, setResult] = useState<Record<string, unknown> | null>(null);
  const [error, setError] = useState('');

  const wilayaOptions = useMemo(
    () =>
      Array.from({ length: 58 }, (_, i) => {
        const code = String(i + 1).padStart(2, '0');
        return { value: code, label: code };
      }),
    []
  );

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const selected = e.target.files?.[0];
    if (selected) {
      setFile(selected);
      setResult(null);
      setError('');
    }
  };

  const handleImport = () => {
    if (!file) return;
    setError('');
    const formData = new FormData();
    formData.append('file', file);
    if (wilayaCode.trim()) {
      formData.append('wilayaCode', wilayaCode);
    }

    importMutation.mutate(formData, {
      onSuccess: (data) => {
        setResult(data);
        setFile(null);
      },
      onError: (err) => setError((err as Error).message),
    });
  };

  const handleClose = () => {
    closeImportWizard();
    setFile(null);
    setWilayaCode('');
    setResult(null);
    setError('');
  };

  const resultData = (result?.data as ImportResultData | undefined) ?? {};
  const resultErrors = resultData.errors ?? [];

  return (
    <AppDialog
      open={importWizardOpen}
      onClose={handleClose}
      title="Import Businesses"
      icon={<UploadFileOutlined fontSize="small" />}
      size="md"
    >
      {!result ? (
        <Stack spacing={2.5} sx={{ pt: 1, minWidth: { sm: 540 } }}>
          <AppAlert
            severity="info"
            action={(
              <AppButton
                size="small"
                color="info"
                variant="text"
                component="a"
                href="/api/import/template"
              >
                Download Template
              </AppButton>
            )}
          >
            Upload an Excel file (.xlsx) with business data. If you leave the wilaya empty, the city column from your file will be used per row.
          </AppAlert>

          <AppTextField
            label="Spreadsheet File"
            type="file"
            onChange={handleFileChange}
            inputProps={{ accept: '.xlsx,.xls' }}
            helperText={
              file
                ? `${file.name} (${(file.size / 1024).toFixed(1)} KB)`
                : 'Supports .xlsx and .xls'
            }
          />

          <AppSelect
            label="Wilaya (optionnel)"
            value={wilayaCode}
            onChange={(event) => setWilayaCode(event.target.value as string)}
            options={wilayaOptions}
            emptyText="Laisser vide pour utiliser la colonne ville"
          />

          {!wilayaCode && (
            <AppAlert severity="info" sx={{ mt: 1, py: 0.5 }}>
              Aucune wilaya sélectionnée — chaque ligne utilisera la valeur de sa colonne ville.
            </AppAlert>
          )}

          {error && <AppAlert severity="error">{error}</AppAlert>}

          <Stack direction="row" spacing={1.5} justifyContent="flex-end">
            <AppButton variant="outlined" color="inherit" onClick={handleClose}>
              Cancel
            </AppButton>
            <AppButton
              variant="contained"
              onClick={handleImport}
              loading={importMutation.isPending}
              loadingText="Importing..."
              disabled={!file}
            >
              Import
            </AppButton>
          </Stack>
        </Stack>
      ) : (
        <Stack spacing={2.5} sx={{ pt: 1, minWidth: { sm: 540 } }}>
          <Stack direction="row" spacing={1} alignItems="center">
            <CheckCircleOutline color="success" fontSize="small" />
            <Typography variant="subtitle2" fontWeight={700}>
              Import Complete
            </Typography>
          </Stack>

          {resultData.wilayaStrategy && (
            <AppAlert
              severity={resultData.wilayaStrategy === 'global' ? 'success' : 'info'}
              sx={{ mb: 1 }}
            >
              {resultData.wilayaStrategy === 'global'
                ? <>All records assigned to wilaya {resultData.wilayaCode}.</>
                : <>Wilaya was inferred from the city column of each row.</>
              }
            </AppAlert>
          )}

          <Box
            sx={{
              border: 1,
              borderColor: 'divider',
              borderRadius: 2,
              p: 2,
              bgcolor: 'background.paper',
            }}
          >
            <Stack spacing={1.25}>
              <Stack direction="row" justifyContent="space-between">
                <Typography variant="body2" color="text.secondary">Imported</Typography>
                <Typography variant="body2" color="success.main" fontWeight={700}>{resultData.imported ?? 0}</Typography>
              </Stack>
              <Stack direction="row" justifyContent="space-between">
                <Typography variant="body2" color="text.secondary">Duplicates</Typography>
                <Typography variant="body2" color="warning.main" fontWeight={700}>{resultData.duplicates ?? 0}</Typography>
              </Stack>
              <Stack direction="row" justifyContent="space-between">
                <Typography variant="body2" color="text.secondary">Skipped</Typography>
                <Typography variant="body2" color="text.secondary" fontWeight={700}>{resultData.skipped ?? 0}</Typography>
              </Stack>

              {resultErrors.length > 0 && (
                <>
                  <Divider sx={{ my: 0.5 }} />
                  <Stack spacing={1}>
                    <Stack direction="row" spacing={0.75} alignItems="center">
                      <WarningAmberOutlined color="warning" sx={{ fontSize: 18 }} />
                      <Typography variant="body2" fontWeight={700} color="warning.main">
                        Errors
                      </Typography>
                    </Stack>
                    <Box sx={{ maxHeight: 132, overflowY: 'auto' }}>
                      <Stack spacing={0.5}>
                        {resultErrors.map((entry, index) => (
                          <Typography key={`${entry.row ?? 'row'}-${index}`} variant="caption" color="text.secondary">
                            Row {entry.row ?? '-'} ({entry.field ?? '-'}): {entry.message ?? 'Unknown error'}
                          </Typography>
                        ))}
                      </Stack>
                    </Box>
                  </Stack>
                </>
              )}
            </Stack>
          </Box>

          <AppButton variant="contained" onClick={handleClose} fullWidth>
            Done
          </AppButton>
        </Stack>
      )}
    </AppDialog>
  );
}
