'use client';

import { useTranslation } from 'react-i18next';
import { useState, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { DataGrid, GridColDef, GridActionsCellItem } from '@mui/x-data-grid';
import {
  Box, Button, Chip, Stack, Typography, Dialog, DialogTitle,
  DialogContent, DialogContentText, DialogActions,
} from '@mui/material';
import { Add, EditOutlined, ArchiveOutlined, Visibility } from '@mui/icons-material';
import { useSurveyTypes, useArchiveSurveyType } from '@/hooks/useSurveyTypes';
import { SurveyTypePreview } from '@/components/organisms/survey/SurveyTypePreview';

export default function SurveyTypesPage() {
  const { t } = useTranslation();
  const router = useRouter();
  const [page, setPage] = useState(0);
  const { data, isLoading } = useSurveyTypes({ page: page + 1, limit: 20 });
  const archiveMutation = useArchiveSurveyType();
  const [archiveTarget, setArchiveTarget] = useState<string | null>(null);
  const [previewData, setPreviewData] = useState<Record<string, unknown> | null>(null);

  const types = data?.data ?? [];
  const total = data?.meta?.total ?? 0;

  const handleArchive = useCallback(async (id: string) => {
    await archiveMutation.mutateAsync(id);
    setArchiveTarget(null);
  }, [archiveMutation]);

  const columns: GridColDef[] = [
    { field: 'title', headerName: t('survey.surveyTypes'), flex: 1, minWidth: 200 },
    {
      field: 'questions',
      headerName: t('survey.questions'),
      width: 110,
      valueGetter: (_value, row) => (row.questions as unknown[])?.length ?? 0,
    },
    {
      field: 'isActive',
      headerName: t('common.status'),
      width: 100,
      renderCell: (params) => (
        <Chip
          label={params.value ? 'Active' : 'Archived'}
          color={params.value ? 'success' : 'default'}
          size="small"
        />
      ),
    },
    {
      field: 'createdAt',
      headerName: 'Created',
      width: 160,
      valueGetter: (_value, row) => new Date(row.createdAt as string),
      type: 'dateTime' as const,
    },
    {
      field: 'actions',
      type: 'actions' as const,
      width: 100,
      getActions: (params) => [
        <GridActionsCellItem
          key="preview"
          icon={<Visibility />}
          label="Preview"
          onClick={() => setPreviewData(params.row)}
        />,
        <GridActionsCellItem
          key="edit"
          icon={<EditOutlined />}
          label={t('common.edit')}
          onClick={() => router.push(`/survey-types/${params.row.surveyTypeId}/edit`)}
        />,
        <GridActionsCellItem
          key="archive"
          icon={<ArchiveOutlined />}
          label="Archive"
          onClick={() => setArchiveTarget(params.row.surveyTypeId)}
        />,
      ],
    },
  ];

  return (
    <Box sx={{ p: { xs: 1.5, sm: 3 } }}>
      <Stack direction={{ xs: 'column', sm: 'row' }} justifyContent="space-between" alignItems={{ xs: 'stretch', sm: 'center' }} mb={3} spacing={1}>
        <Typography variant="h5" fontWeight={700}>{t('survey.surveyTypes')}</Typography>
        <Button
          variant="contained"
          startIcon={<Add />}
          onClick={() => router.push('/survey-types/new')}
          size="small"
        >
          Create Survey Type
        </Button>
      </Stack>

      <Box sx={{ height: { xs: 400, sm: 600 }, width: '100%', overflow: 'auto' }}>
        <DataGrid
          rows={types}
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

      <Dialog open={!!archiveTarget} onClose={() => setArchiveTarget(null)}>
        <DialogTitle>Archive Survey Type</DialogTitle>
        <DialogContent>
          <DialogContentText>
            This will deactivate the survey type. Existing surveys using this type will not be affected.
          </DialogContentText>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setArchiveTarget(null)}>{t('common.cancel')}</Button>
          <Button
            variant="contained"
            color="error"
            onClick={() => archiveTarget && handleArchive(archiveTarget)}
          >
            Archive
          </Button>
        </DialogActions>
      </Dialog>

      <Dialog open={!!previewData} onClose={() => setPreviewData(null)} maxWidth="sm" fullWidth>
        <DialogTitle>{(previewData?.title as string) ?? 'Preview'}</DialogTitle>
        <DialogContent>
          <SurveyTypePreview
            questions={(previewData?.questions as Array<{ questionId: string; label: string; type: string; required: boolean; order: number; options?: string[]; placeholder?: string; minValue?: number; maxValue?: number }>) ?? []}
            title={(previewData?.title as string) ?? ''}
            description={(previewData?.description as string) ?? ''}
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setPreviewData(null)}>{t('common.close') || 'Close'}</Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
