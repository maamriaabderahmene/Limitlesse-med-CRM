'use client';

import { useTranslation } from 'react-i18next';
import { useState, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { DataGrid, GridColDef, GridRowParams } from '@mui/x-data-grid';
import {
  Box, Button, Chip, Stack, Typography, TextField, InputAdornment,
  IconButton, Tooltip, Select, MenuItem,
} from '@mui/material';
import { Add, Poll, ContentCopy, CheckCircle } from '@mui/icons-material';
import { useSurveys, useUpdateSurveyStatus } from '@/hooks/useSurveys';


function CopyLinkField({ url, label }: { url: string; label: string }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = useCallback((e: React.MouseEvent) => {
    e.stopPropagation();
    navigator.clipboard.writeText(url).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  }, [url]);

  return (
    <TextField
      value={url}
      size="small"
      fullWidth
      slotProps={{
        input: {
          readOnly: true,
          endAdornment: (
            <InputAdornment position="end">
              <Tooltip title={copied ? 'Copied!' : `Copy ${label}`}>
                <IconButton
                  size="small"
                  onClick={handleCopy}
                  color={copied ? 'success' : 'default'}
                  sx={{ p: 0.5 }}
                >
                  {copied ? <CheckCircle fontSize="small" /> : <ContentCopy fontSize="small" />}
                </IconButton>
              </Tooltip>
            </InputAdornment>
          ),
          sx: {
            fontSize: '0.75rem',
            fontFamily: 'monospace',
            '& input': { cursor: 'text', py: 0.5 },
          },
        },
      }}
      onClick={(e) => {
        e.stopPropagation();
        const input = (e.target as HTMLElement).closest('.MuiInputBase-root')?.querySelector('input');
        input?.select();
      }}
      sx={{ minWidth: 200 }}
    />
  );
}

export default function SurveysPage() {
  const { t } = useTranslation();
  const router = useRouter();
  const [page, setPage] = useState(0);
  const { data, isLoading } = useSurveys({ page: page + 1, limit: 20 });
  const updateStatus = useUpdateSurveyStatus();
  const [changingId, setChangingId] = useState<string | null>(null);

  const surveys = data?.data ?? [];
  const total = data?.meta?.total ?? 0;

  const handleStatusChange = useCallback(async (surveyId: string, newStatus: string) => {
    setChangingId(surveyId);
    try {
      await updateStatus.mutateAsync({ id: surveyId, status: newStatus });
    } catch {
      // error handled by mutation
    }
    setChangingId(null);
  }, [updateStatus]);

  const columns: GridColDef[] = [
    {
      field: 'surveyId',
      headerName: 'ID',
      width: 120,
    },
    {
      field: 'surveyType',
      headerName: t('survey.surveyTypes'),
      flex: 1,
      minWidth: 180,
      valueGetter: (_value, row) => (row.surveyTypeId as Record<string, unknown>)?.title ?? '-',
    },
    {
      field: 'client',
      headerName: t('client.single'),
      flex: 1,
      minWidth: 150,
      valueGetter: (_value, row) => (row.clientId as Record<string, unknown>)?.fullName ?? '-',
    },
    {
      field: 'status',
      headerName: t('common.status'),
      width: 140,
      renderCell: (params) => {
        const surveyId = params.row.surveyId as string;
        const current = params.value as string;
        if (changingId === surveyId) return <Chip label="..." color="default" size="small" />;
        return (
          <Select
            value={current}
            size="small"
            variant="standard"
            onChange={(e) => handleStatusChange(surveyId, e.target.value)}
            onClick={(e) => e.stopPropagation()}
            sx={{ fontSize: '0.8125rem', '& .MuiSelect-select': { py: 0.25 } }}
          >
            <MenuItem value="DRAFT">DRAFT</MenuItem>
            <MenuItem value="PUBLISHED">PUBLISHED</MenuItem>
            <MenuItem value="CLOSED">CLOSED</MenuItem>
          </Select>
        );
      },
    },
    {
      field: 'createdAt',
      headerName: 'Created',
      width: 160,
      valueGetter: (_value, row) => new Date(row.createdAt as string),
      type: 'dateTime' as const,
    },
    {
      field: 'publicSlug',
      headerName: 'Public Link',
      minWidth: 280,
      flex: 1,
      sortable: false,
      renderCell: (params) => {
        const slug = params.value as string;
        if (!slug) return <Typography variant="body2" color="text.disabled">—</Typography>;
        const url = `${typeof window !== 'undefined' ? window.location.origin : ''}/surveys/${slug}`;
        return <CopyLinkField url={url} label="Public Link" />;
      },
    },
    {
      field: '_id',
      headerName: 'Direct Link',
      minWidth: 320,
      flex: 1,
      sortable: false,
      renderCell: (params) => {
        const id = params.value as string;
        if (!id) return <Typography variant="body2" color="text.disabled">—</Typography>;
        const url = `${typeof window !== 'undefined' ? window.location.origin : ''}/surveyclient/${id}`;
        return <CopyLinkField url={url} label="Direct Link" />;
      },
    },
  ];

  return (
    <Box sx={{ p: { xs: 1.5, sm: 3 } }}>
      <Stack direction={{ xs: 'column', sm: 'row' }} justifyContent="space-between" alignItems={{ xs: 'stretch', sm: 'center' }} mb={3} spacing={1}>
        <Typography variant="h5" fontWeight={700}>{t('survey.title')}</Typography>
        <Stack direction="row" spacing={1}>
          <Button
            variant="outlined"
            startIcon={<Poll />}
            onClick={() => router.push('/surveys/results')}
            size="small"
          >
            {t('survey.results')}
          </Button>
          <Button
            variant="contained"
            startIcon={<Add />}
            onClick={() => router.push('/surveys/new')}
            size="small"
          >
            {t('survey.newSurvey')}
          </Button>
        </Stack>
      </Stack>

      <Box sx={{ height: { xs: 400, sm: 600 }, width: '100%', overflow: 'auto' }}>
        <DataGrid
          rows={surveys}
          columns={columns}
          loading={isLoading}
          getRowId={(row) => row._id}
          rowCount={total}
          paginationMode="server"
          pageSizeOptions={[20]}
          paginationModel={{ page, pageSize: 20 }}
          onPaginationModelChange={(m) => setPage(m.page)}
          onRowClick={(params: GridRowParams) => {
            if (changingId !== params.row.surveyId) router.push(`/surveys/results/${params.row.surveyId}`);
          }}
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
