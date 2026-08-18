'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { DataGrid, GridColDef } from '@mui/x-data-grid';
import {
  Box, Button, Stack, Typography,
} from '@mui/material';
import { FilterList } from '@mui/icons-material';
import { useSurveyResults } from '@/hooks/useSurveyResults';
import { useSurveyTypes } from '@/hooks/useSurveyTypes';
import { ResultsFilterDialog } from '@/components/atoms/ResultsFilterDialog';

export default function SurveyResultsPage() {
  const router = useRouter();
  const [page, setPage] = useState(0);
  const [filterOpen, setFilterOpen] = useState(false);
  const [filters, setFilters] = useState<Record<string, string>>({});
  const { data, isLoading } = useSurveyResults({ page: page + 1, limit: 20, ...filters });
  const { data: typesData } = useSurveyTypes({ limit: 100 });

  const results = data?.data ?? [];
  const total = data?.meta?.total ?? 0;
  const surveyTypes = typesData?.data ?? [];

  const columns: GridColDef[] = [
    {
      field: 'clientName',
      headerName: 'Client',
      flex: 1,
      minWidth: 160,
      valueGetter: (_value, row) => {
        // Direct clientId on the response itself (from auto-match or manual assignment)
        const directClient = row.clientId as Record<string, unknown> | undefined;
        if (directClient?.fullName) return directClient.fullName as string;

        // Fallback: nested through survey
        const survey = row.surveyId as Record<string, unknown> | undefined;
        const client = survey?.clientId as Record<string, unknown> | undefined;
        if (client?.fullName) return client.fullName as string;

        return 'No Client';
      },
      renderCell: (params) => (
        <Typography
          variant="body2"
          color={params.value === 'No Client' ? 'warning.main' : 'text.primary'}
          fontWeight={params.value === 'No Client' ? 600 : 400}
        >
          {params.value}
        </Typography>
      ),
    },
    {
      field: 'respondentPhone',
      headerName: 'Phone',
      width: 160,
      valueGetter: (_value, row) => (row.respondentPhone as string) || '-',
    },
    {
      field: 'surveyTypeName',
      headerName: 'Survey Type',
      flex: 1,
      minWidth: 180,
      valueGetter: (_value, row) => {
        const survey = row.surveyId as Record<string, unknown> | undefined;
        const type = survey?.surveyTypeId as Record<string, unknown> | undefined;
        return (type?.title as string) ?? '-';
      },
    },
    {
      field: 'workerName',
      headerName: 'Worker',
      width: 160,
      valueGetter: (_value, row) => {
        const survey = row.surveyId as Record<string, unknown> | undefined;
        const creator = survey?.createdBy as Record<string, unknown> | undefined;
        return creator ? `${creator.firstName ?? ''} ${creator.lastName ?? ''}`.trim() || '-' : '-';
      },
    },
    {
      field: 'submittedAt',
      headerName: 'Submitted',
      width: 160,
      valueGetter: (_value, row) => new Date(row.submittedAt as string),
      type: 'dateTime' as const,
    },
    {
      field: 'answersCount',
      headerName: 'Answers',
      width: 100,
      valueGetter: (_value, row) => (row.answers as unknown[])?.length ?? 0,
    },
  ];

  return (
    <Box sx={{ p: { xs: 1.5, sm: 3 } }}>
      <Stack direction="row" justifyContent="space-between" alignItems="center" mb={3}>
        <Typography variant="h5" fontWeight={700}>Survey Results</Typography>
        <Button
          variant="outlined"
          startIcon={<FilterList />}
          onClick={() => setFilterOpen(true)}
        >
          Filter
        </Button>
      </Stack>

      <Box sx={{ height: 600, width: '100%', overflow: 'auto' }}>
        <DataGrid
          rows={results}
          columns={columns}
          loading={isLoading}
          getRowId={(row) => row._id}
          rowCount={total}
          paginationMode="server"
          pageSizeOptions={[20]}
          paginationModel={{ page, pageSize: 20 }}
          onPaginationModelChange={(m) => setPage(m.page)}
          onRowClick={(params) => {
            const survey = params.row.surveyId as Record<string, unknown> | undefined;
            const id = (survey?.surveyId ?? params.row.surveyId) as string;
            router.push(`/surveys/results/${id}`);
          }}
          getRowHeight={() => 52}
          disableRowSelectionOnClick
          sx={{
            border: 'none',
            '& .MuiDataGrid-cell:focus': { outline: 'none' },
          }}
        />
      </Box>

      <ResultsFilterDialog
        open={filterOpen}
        onClose={() => setFilterOpen(false)}
        onApply={(f) => setFilters(f as unknown as Record<string, string>)}
        surveyTypes={surveyTypes}
      />
    </Box>
  );
}
