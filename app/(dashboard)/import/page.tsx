'use client';

import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { DataGrid, GridColDef } from '@mui/x-data-grid';
import {
  Box, Button, Stack, Typography,
} from '@mui/material';
import { Upload } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { QK } from '@/lib/queryKeys';
import { apiFetch } from '@/lib/apiFetch';
import { useModalStore } from '@/store/useModalStore';

export default function ImportPage() {
  const { t } = useTranslation();
  const [page, setPage] = useState(0);
  const { data, isLoading } = useQuery({
    queryKey: QK.import.batches({ page: page + 1, limit: 20 }),
    queryFn: () => apiFetch(`/api/import?page=${page + 1}&limit=20`),
  });
  const { openImportWizard } = useModalStore();

  const batches = data?.data ?? [];
  const total = data?.meta?.total ?? 0;

  const columns: GridColDef[] = [
    { field: 'batchId', headerName: t('import.batchId'), width: 130 },
    { field: 'fileName', headerName: t('import.fileName'), flex: 1, minWidth: 180 },
    { field: 'wilayaCode', headerName: t('business.wilaya'), width: 80 },
    { field: 'totalRows', headerName: t('import.total'), width: 80, type: 'number' },
    { field: 'imported', headerName: t('import.imported'), width: 100, type: 'number' },
    { field: 'skipped', headerName: t('import.skipped'), width: 90, type: 'number' },
    { field: 'duplicates', headerName: t('import.duplicates'), width: 100, type: 'number' },
    {
      field: 'createdAt',
      headerName: t('import.date'),
      width: 140,
      valueGetter: (_value, row) => new Date(row.createdAt as string),
      type: 'dateTime' as const,
    },
  ];

  return (
    <Box sx={{ p: 3 }}>
      <Stack direction="row" justifyContent="space-between" alignItems="center" mb={3}>
        <Stack direction="row" alignItems="center" spacing={1}>
          <Upload className="w-6 h-6 text-primary" />
          <Typography variant="h5" fontWeight={700}>{t('import.title')}</Typography>
        </Stack>
        <Button variant="contained" startIcon={<Upload />} onClick={openImportWizard}>
          {t('import.newImport')}
        </Button>
      </Stack>

      <Box sx={{ height: 600 }}>
        <DataGrid
          rows={batches}
          columns={columns}
          loading={isLoading}
          getRowId={(row) => row._id}
          rowCount={total}
          paginationMode="server"
          pageSizeOptions={[20]}
          paginationModel={{ page, pageSize: 20 }}
          onPaginationModelChange={(m) => setPage(m.page)}
          getRowHeight={() => 52}
          disableRowSelectionOnClick
          sx={{
            border: 'none',
            '& .MuiDataGrid-cell:focus': { outline: 'none' },
          }}
        />
      </Box>
    </Box>
  );
}
