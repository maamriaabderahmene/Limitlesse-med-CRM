'use client';

import { useState, useEffect } from 'react';
import { DataGrid, GridColDef } from '@mui/x-data-grid';
import { Box, Typography, Stack, TextField, Chip, Select, MenuItem, FormControl, InputLabel } from '@mui/material';
import { Clock, CheckCircle, XCircle } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useAgentSession } from '@/hooks/useAgentSession';

interface HistoryMessage {
  historyId: string;
  queueId: string;
  campaignId?: string;
  contactName: string;
  contactType: 'CLIENT' | 'BUSINESS';
  phone: string;
  message: string;
  messageType: string;
  templateName?: string;
  status: 'SUCCESS' | 'FAILED' | 'CANCELLED';
  scheduledAt: string;
  sentAt?: string;
  attempts: number;
  error?: string;
  providerMessageId?: string;
  openwaSessionId?: string;
  sessionPhoneNumber?: string;
}

export default function WhatsAppHistoryPage() {
  const { t } = useTranslation();
  const session = useAgentSession();
  
  const [history, setHistory] = useState<HistoryMessage[]>([]);
  const [sessions, setSessions] = useState<{sessionId: string, phoneNumber: string}[]>([]);
  
  // Filters
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [sessionFilter, setSessionFilter] = useState('ALL');
  const [typeFilter, setTypeFilter] = useState('ALL');
  const [campaignIdFilter, setCampaignIdFilter] = useState('');
  
  const [page, setPage] = useState(0);
  const [totalItems, setTotalItems] = useState(0);
  const [loading, setLoading] = useState(false);

  const loadData = async () => {
    try {
      const params = new URLSearchParams({ page: String(page + 1), limit: '20' });
      if (search) params.set('search', search);
      if (statusFilter !== 'ALL') params.set('status', statusFilter);
      if (sessionFilter !== 'ALL') params.set('sessionId', sessionFilter);
      if (typeFilter !== 'ALL') params.set('contactType', typeFilter);
      if (campaignIdFilter) params.set('campaignId', campaignIdFilter);

      const res = await fetch(`/api/whatsapp/queue/history?${params}`);
      const json = await res.json();
      if (json.success) {
        setHistory(json.data || []);
        setTotalItems(json.meta?.total || 0);
      }
    } catch (error) {
      console.error('Failed to load history data', error);
    } finally {
      setLoading(false);
    }
  };

  const loadSessions = async () => {
    try {
      const res = await fetch(`/api/whatsapp/queue/stats`);
      const json = await res.json();
      if (json.success && json.data?.sessions) {
        setSessions(json.data.sessions);
      }
    } catch (error) {
      console.error('Failed to load sessions', error);
    }
  };

  useEffect(() => {
    loadSessions();
  }, []);

  useEffect(() => {
    setLoading(true);
    loadData();
  }, [page, search, statusFilter, sessionFilter, typeFilter, campaignIdFilter]);

  const columns: GridColDef[] = [
    { 
      field: 'historyId', 
      headerName: 'ID', 
      width: 100,
      renderCell: (params) => (
        <Typography variant="body2" color="text.secondary">
          {params.value ? String(params.value).slice(0, 8) : '-'}
        </Typography>
      )
    },
    { field: 'contactName', headerName: 'Contact Name', flex: 1, minWidth: 150 },
    { field: 'phone', headerName: 'Phone', width: 140 },
    {
      field: 'contactType',
      headerName: 'Type',
      width: 100,
      renderCell: (params) => (
        <Chip 
          label={params.value} 
          size="small" 
          color={params.value === 'BUSINESS' ? 'primary' : 'default'} 
          variant="outlined" 
        />
      )
    },
    { 
      field: 'message', 
      headerName: 'Message', 
      flex: 1, 
      minWidth: 200,
      renderCell: (params) => (
        <Typography variant="body2" noWrap sx={{ textOverflow: 'ellipsis', overflow: 'hidden', whiteSpace: 'nowrap' }}>
          {params.value}
        </Typography>
      )
    },
    { field: 'templateName', headerName: 'Template', width: 130 },
    {
      field: 'sessionPhoneNumber',
      headerName: 'Session',
      width: 140,
      valueGetter: (_value: unknown, row: Record<string, unknown>) => row.sessionPhoneNumber || '-'
    },
    { field: 'campaignId', headerName: 'Campaign', width: 120 },
    {
      field: 'status',
      headerName: 'Status',
      width: 120,
      renderCell: (params) => {
        let color: 'default' | 'primary' | 'secondary' | 'error' | 'info' | 'success' | 'warning' = 'default';
        if (params.value === 'SUCCESS') color = 'success';
        if (params.value === 'FAILED') color = 'error';
        if (params.value === 'CANCELLED') color = 'default';
        
        return <Chip label={params.value} size="small" color={color} />;
      }
    },
    {
      field: 'scheduledAt',
      headerName: 'Scheduled At',
      width: 160,
      valueGetter: (_value: unknown, row: Record<string, unknown>) => {
        return row.scheduledAt ? new Date(row.scheduledAt as string).toLocaleString() : '-';
      }
    },
    {
      field: 'sentAt',
      headerName: 'Sent At',
      width: 160,
      valueGetter: (_value: unknown, row: Record<string, unknown>) => {
        return row.sentAt ? new Date(row.sentAt as string).toLocaleString() : '-';
      }
    },
    { field: 'attempts', headerName: 'Attempts', width: 80 },
    { 
      field: 'error', 
      headerName: 'Error', 
      width: 150,
      renderCell: (params) => (
        <Typography variant="body2" color="error.main" noWrap sx={{ textOverflow: 'ellipsis', overflow: 'hidden', whiteSpace: 'nowrap' }}>
          {params.value || '-'}
        </Typography>
      )
    },
    { 
      field: 'providerMessageId', 
      headerName: 'Provider Msg ID', 
      width: 150,
      renderCell: (params) => (
        <Typography variant="body2" color="text.secondary" noWrap sx={{ textOverflow: 'ellipsis', overflow: 'hidden', whiteSpace: 'nowrap' }}>
          {params.value || '-'}
        </Typography>
      )
    }
  ];

  return (
    <Box sx={{ p: 3 }}>
      <Stack direction="row" alignItems="center" spacing={1.5} mb={3}>
        <Clock size={28} />
        <Typography variant="h5" fontWeight={700}>WhatsApp History</Typography>
      </Stack>

      {/* Filters */}
      <Stack direction="row" spacing={1.5} alignItems="center" sx={{ mb: 2 }} flexWrap="wrap" useFlexGap>
        <TextField
          size="small"
          placeholder="Search..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          sx={{ minWidth: 200 }}
        />
        
        <FormControl size="small" sx={{ minWidth: 150 }}>
          <InputLabel>Session</InputLabel>
          <Select
            label="Session"
            value={sessionFilter}
            onChange={(e) => setSessionFilter(e.target.value)}
          >
            <MenuItem value="ALL">All Sessions</MenuItem>
            {sessions.map(s => (
              <MenuItem key={s.sessionId} value={s.sessionId}>{s.phoneNumber}</MenuItem>
            ))}
          </Select>
        </FormControl>

        <FormControl size="small" sx={{ minWidth: 150 }}>
          <InputLabel>Status</InputLabel>
          <Select
            label="Status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            <MenuItem value="ALL">All Statuses</MenuItem>
            <MenuItem value="SUCCESS">Success</MenuItem>
            <MenuItem value="FAILED">Failed</MenuItem>
            <MenuItem value="CANCELLED">Cancelled</MenuItem>
          </Select>
        </FormControl>

        <FormControl size="small" sx={{ minWidth: 150 }}>
          <InputLabel>Type</InputLabel>
          <Select
            label="Type"
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
          >
            <MenuItem value="ALL">All Types</MenuItem>
            <MenuItem value="CLIENT">Client</MenuItem>
            <MenuItem value="BUSINESS">Business</MenuItem>
          </Select>
        </FormControl>

        <TextField
          size="small"
          placeholder="Campaign ID"
          value={campaignIdFilter}
          onChange={(e) => setCampaignIdFilter(e.target.value)}
          sx={{ minWidth: 150 }}
        />
      </Stack>

      <Box sx={{ height: 600 }}>
        <DataGrid
          rows={history}
          columns={columns}
          loading={loading}
          getRowId={(row) => row.historyId}
          rowCount={totalItems}
          paginationMode="server"
          pageSizeOptions={[20]}
          paginationModel={{ page, pageSize: 20 }}
          onPaginationModelChange={(m) => setPage(m.page)}
          getRowHeight={() => 52}
          disableRowSelectionOnClick
          sx={{
            border: 'none',
            '& .MuiDataGrid-cell:focus': { outline: 'none' },
            '& .MuiDataGrid-row.selected': { bgcolor: 'success.lighter' },
          }}
        />
      </Box>
    </Box>
  );
}
