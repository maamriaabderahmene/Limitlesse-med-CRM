'use client';

import { useState, useCallback, useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { DataGrid, GridColDef, GridRowParams } from '@mui/x-data-grid';
import {
  Box, Button, Chip, Stack, Typography, TextField, MenuItem,
} from '@mui/material';
import { Add, People } from '@mui/icons-material';
import { useClients } from '@/hooks/useClients';
import { CreateClientDialog } from '@/components/organisms/CreateClientDialog';
import { formatCurrency } from '@/lib/utils/format';
import { useTranslation } from 'react-i18next';

const WILAYA_CODES = ['', ...Array.from({ length: 58 }, (_, i) => (i + 1).toString().padStart(2, '0'))];

export default function ClientsPage() {
  const { t } = useTranslation();
  const router = useRouter();
  const [page, setPage] = useState(0);
  const [search, setSearch] = useState('');
  const [wilayaCode, setWilayaCode] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [dialogOpen, setDialogOpen] = useState(false);
  const timerRef = useRef<ReturnType<typeof setTimeout>>();

  const { data, isLoading } = useClients({
    page: page + 1,
    limit: 20,
    search: debouncedSearch || undefined,
    wilayaCode: wilayaCode || undefined,
  });

  useEffect(() => {
    clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => setDebouncedSearch(search), 300);
    return () => clearTimeout(timerRef.current);
  }, [search]);

  const clients = data?.data ?? [];
  const total = data?.meta?.total ?? 0;

  const handleRowClick = useCallback(
    (params: GridRowParams) => router.push(`/clients/${params.id}`),
    [router],
  );

  const columns: GridColDef[] = [
    { field: 'clientId', headerName: t('client.id'), width: 120 },
    { field: 'fullName', headerName: t('client.fullName'), flex: 1, minWidth: 160 },
    { field: 'phoneNumbers', headerName: t('business.phone'), width: 160, valueGetter: (_value: unknown, row: Record<string, unknown>) => ((row.phoneNumbers as string[]) ?? []).join(', ') || '-' },
    { field: 'companyName', headerName: t('client.company'), width: 160 },
    { field: 'wilayaCode', headerName: t('business.wilaya'), width: 80 },
    {
      field: 'totalPurchaseAmount',
      headerName: t('client.totalPurchases'),
      width: 150,
      type: 'number',
      renderCell: (params) => (
        <Typography fontWeight={600} color="success.main">
          {formatCurrency(params.value as number, 'DZD')}
        </Typography>
      ),
    },
    {
      field: 'assignedTo',
      headerName: t('business.assignedTo'),
      width: 150,
      valueGetter: (_value, row) => (row.assignedTo as Record<string, unknown>)?.fullName ?? '—',
    },
    {
      field: 'businessId',
      headerName: t('client.source'),
      width: 110,
      renderCell: (params) =>
        params.value ? (
          <Chip label={t('client.sourceBusiness')} size="small" color="info" variant="outlined" />
        ) : (
          <Chip label={t('client.direct')} size="small" variant="outlined" />
        ),
    },
    {
      field: 'createdAt',
      headerName: t('common.created'),
      width: 120,
      type: 'date',
      valueGetter: (_value, row) => new Date(row.createdAt as string),
    },
  ];

  return (
    <Box sx={{ p: 3 }}>
      <Stack direction="row" justifyContent="space-between" alignItems="center" mb={3}>
        <Stack direction="row" alignItems="center" spacing={1}>
          <People sx={{ color: 'primary.main', fontSize: 28 }} />
          <Typography variant="h5" fontWeight={700}>{t('client.title')}</Typography>
          {!isLoading && (
            <Chip label={t('client.totalCount', { count: total })} size="small" variant="outlined" sx={{ ml: 1 }} />
          )}
        </Stack>
        <Button
          variant="contained"
          startIcon={<Add />}
          onClick={() => setDialogOpen(true)}
        >
          {t('client.createClient')}
        </Button>
      </Stack>

      <Stack direction="row" spacing={2} mb={2}>
        <TextField
          size="small"
          placeholder={t('common.search')}
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          sx={{ minWidth: 280 }}
        />
        <TextField
          select
          size="small"
          label={t('business.wilaya')}
          value={wilayaCode}
          onChange={(e) => setWilayaCode(e.target.value)}
          sx={{ minWidth: 120 }}
        >
          {WILAYA_CODES.map((code) => (
            <MenuItem key={code} value={code}>
              {code || t('common.all')}
            </MenuItem>
          ))}
        </TextField>
      </Stack>

      <Box sx={{ height: 600 }}>
        <DataGrid
          rows={clients}
          columns={columns}
          loading={isLoading}
          getRowId={(row) => row._id}
          rowCount={total}
          paginationMode="server"
          pageSizeOptions={[20]}
          paginationModel={{ page, pageSize: 20 }}
          onPaginationModelChange={(m) => setPage(m.page)}
          onRowClick={(params) => handleRowClick(params)}
          getRowHeight={() => 52}
          disableRowSelectionOnClick
          sx={{
            border: 'none',
            '& .MuiDataGrid-cell:focus': { outline: 'none' },
            '& .MuiDataGrid-row': { cursor: 'pointer' },
          }}
        />
      </Box>

      <CreateClientDialog
        open={dialogOpen}
        onClose={() => setDialogOpen(false)}
        onSuccess={(id) => router.push(`/clients/${id}`)}
      />
    </Box>
  );
}
