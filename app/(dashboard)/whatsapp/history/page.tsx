'use client';

import { useState, useEffect, useCallback } from 'react';
import {
  Box, Typography, Button, Stack, TextField, Chip, Select, MenuItem,
  FormControl, InputLabel, Tooltip, Card, CardContent,
} from '@mui/material';
import { DataGrid, GridColDef } from '@mui/x-data-grid';
import {
  History, RefreshCw, Search, Filter, CheckCircle, XCircle, Ban,
  ChevronDown, ChevronUp,
} from 'lucide-react';

interface HistoryItem {
  _id: string;
  historyId: string;
  queueId: string;
  campaignId: string;
  campaignName: string;
  whatsappSessionId: {
    _id: string;
    phone: string;
    name: string;
  } | string;
  contactId: string;
  contactType: 'CLIENT' | 'BUSINESS';
  phone: string;
  message: string;
  templateName: string | null;
  status: 'SUCCESS' | 'FAILED' | 'CANCELLED';
  scheduledAt: string;
  sentAt: string | null;
  attempts: number;
  error: string | null;
  providerMessageId: string | null;
  createdAt: string;
}

interface HistoryStats {
  totalSuccess: number;
  totalFailed: number;
  totalCancelled: number;
  sentToday: number;
  failedToday: number;
}

const statusColors: Record<string, 'success' | 'error' | 'warning' | 'default'> = {
  SUCCESS: 'success',
  FAILED: 'error',
  CANCELLED: 'warning',
};

const statusIcons: Record<string, React.ReactNode> = {
  SUCCESS: <CheckCircle size={14} />,
  FAILED: <XCircle size={14} />,
  CANCELLED: <Ban size={14} />,
};

function formatDate(date: string | null) {
  if (!date) return '—';
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  }).format(new Date(date));
}

export default function WhatsAppHistoryPage() {
  const [items, setItems] = useState<HistoryItem[]>([]);
  const [stats, setStats] = useState<HistoryStats | null>(null);
  const [loading, setLoading] = useState(false);
  const [page, setPage] = useState(0);
  const [total, setTotal] = useState(0);

  // Filters
  const [statusFilter, setStatusFilter] = useState('all');
  const [contactTypeFilter, setContactTypeFilter] = useState('all');
  const [campaignFilter, setCampaignFilter] = useState('');
  const [search, setSearch] = useState('');
  const [showStats, setShowStats] = useState(true);

  const loadHistory = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ page: String(page + 1), limit: '25' });
      if (statusFilter !== 'all') params.set('status', statusFilter);
      if (contactTypeFilter !== 'all') params.set('contactType', contactTypeFilter);
      if (campaignFilter) params.set('campaignId', campaignFilter);
      if (search) params.set('search', search);
      const res = await fetch(`/api/whatsapp/history?${params}`);
      const json = await res.json();
      if (json.success) {
        setItems(json.data || []);
        setTotal(json.meta?.total || 0);
      }
    } catch {
      console.error('Failed to load history');
    }
    setLoading(false);
  }, [page, statusFilter, contactTypeFilter, campaignFilter, search]);

  const loadStats = useCallback(async () => {
    try {
      const res = await fetch('/api/whatsapp/history/stats');
      const json = await res.json();
      if (json.success) setStats(json.data);
    } catch {
      console.error('Failed to load stats');
    }
  }, []);

  useEffect(() => { loadHistory(); }, [loadHistory]);
  useEffect(() => { loadStats(); }, [loadStats]);

  const getSessionInfo = (item: HistoryItem) => {
    if (typeof item.whatsappSessionId === 'object' && item.whatsappSessionId) {
      return item.whatsappSessionId;
    }
    return { _id: String(item.whatsappSessionId), phone: '—', name: '—' };
  };

  const columns: GridColDef[] = [
    {
      field: 'status',
      headerName: 'Status',
      width: 120,
      renderCell: (params) => (
        <Chip
          icon={statusIcons[params.value as string] as React.ReactElement}
          label={params.value as string}
          size="small"
          color={statusColors[params.value as string] || 'default'}
        />
      ),
    },
    {
      field: 'whatsappSession',
      headerName: 'WhatsApp',
      width: 140,
      renderCell: (params) => {
        const session = getSessionInfo(params.row as HistoryItem);
        return <Typography variant="body2" noWrap>{session.phone || session.name}</Typography>;
      },
    },
    {
      field: 'contactType',
      headerName: 'Type',
      width: 90,
      renderCell: (params) => (
        <Chip
          label={params.value as string}
          size="small"
          variant="outlined"
          color={params.value === 'CLIENT' ? 'primary' : 'secondary'}
        />
      ),
    },
    { field: 'phone', headerName: 'Phone', width: 140 },
    {
      field: 'message',
      headerName: 'Message',
      flex: 1,
      minWidth: 200,
      renderCell: (params) => {
        const row = params.row as HistoryItem;
        const display = row.templateName ? `📝 ${row.templateName}` : (row.message || '—');
        return (
          <Tooltip title={row.message || ''}>
            <Typography variant="body2" noWrap>{display}</Typography>
          </Tooltip>
        );
      },
    },
    {
      field: 'sentAt',
      headerName: 'Sent At',
      width: 170,
      renderCell: (params) => (
        <Typography variant="body2">{formatDate(params.value as string | null)}</Typography>
      ),
    },
    {
      field: 'attempts',
      headerName: 'Tries',
      width: 60,
      align: 'center',
    },
    {
      field: 'campaignName',
      headerName: 'Campaign',
      width: 140,
      renderCell: (params) => (
        <Typography variant="body2" noWrap>{(params.value as string) || '—'}</Typography>
      ),
    },
    {
      field: 'error',
      headerName: 'Error',
      width: 200,
      renderCell: (params) => {
        const err = params.value as string | null;
        if (!err) return '—';
        return (
          <Tooltip title={err}>
            <Typography variant="body2" color="error" noWrap>{err}</Typography>
          </Tooltip>
        );
      },
    },
    {
      field: 'createdAt',
      headerName: 'Created',
      width: 170,
      renderCell: (params) => (
        <Typography variant="body2">{formatDate(params.value as string)}</Typography>
      ),
    },
  ];

  return (
    <Box sx={{ p: 3 }}>
      {/* Header */}
      <Stack direction="row" alignItems="center" spacing={1.5} mb={3}>
        <History size={28} />
        <Typography variant="h5" fontWeight={700}>Message History</Typography>
        <Box flex={1} />
        <Button
          size="small"
          variant="outlined"
          startIcon={<RefreshCw size={16} />}
          onClick={() => { loadHistory(); loadStats(); }}
        >
          Refresh
        </Button>
        <Button
          size="small"
          variant="text"
          onClick={() => setShowStats(!showStats)}
          endIcon={showStats ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
        >
          {showStats ? 'Hide Stats' : 'Show Stats'}
        </Button>
      </Stack>

      {/* Stats */}
      {showStats && stats && (
        <Stack direction="row" spacing={2} mb={3} flexWrap="wrap" useFlexGap>
          <Card variant="outlined" sx={{ minWidth: 140 }}>
            <CardContent sx={{ py: 1.5, px: 2, '&:last-child': { pb: 1.5 } }}>
              <Typography variant="caption" color="text.secondary">Total Success</Typography>
              <Typography variant="h6" fontWeight={700} color="success.main">{stats.totalSuccess}</Typography>
            </CardContent>
          </Card>
          <Card variant="outlined" sx={{ minWidth: 140 }}>
            <CardContent sx={{ py: 1.5, px: 2, '&:last-child': { pb: 1.5 } }}>
              <Typography variant="caption" color="text.secondary">Total Failed</Typography>
              <Typography variant="h6" fontWeight={700} color="error.main">{stats.totalFailed}</Typography>
            </CardContent>
          </Card>
          <Card variant="outlined" sx={{ minWidth: 140 }}>
            <CardContent sx={{ py: 1.5, px: 2, '&:last-child': { pb: 1.5 } }}>
              <Typography variant="caption" color="text.secondary">Total Cancelled</Typography>
              <Typography variant="h6" fontWeight={700} color="warning.main">{stats.totalCancelled}</Typography>
            </CardContent>
          </Card>
          <Card variant="outlined" sx={{ minWidth: 140 }}>
            <CardContent sx={{ py: 1.5, px: 2, '&:last-child': { pb: 1.5 } }}>
              <Typography variant="caption" color="text.secondary">Sent Today</Typography>
              <Typography variant="h6" fontWeight={700} color="info.main">{stats.sentToday}</Typography>
            </CardContent>
          </Card>
          <Card variant="outlined" sx={{ minWidth: 140 }}>
            <CardContent sx={{ py: 1.5, px: 2, '&:last-child': { pb: 1.5 } }}>
              <Typography variant="caption" color="text.secondary">Failed Today</Typography>
              <Typography variant="h6" fontWeight={700} color="error.main">{stats.failedToday}</Typography>
            </CardContent>
          </Card>
        </Stack>
      )}

      {/* Filters */}
      <Stack direction="row" spacing={1.5} alignItems="center" sx={{ mb: 2 }} flexWrap="wrap" useFlexGap>
        <TextField
          size="small"
          placeholder="Search phone, message..."
          value={search}
          onChange={(e) => { setSearch(e.target.value); setPage(0); }}
          sx={{ minWidth: 220 }}
          InputProps={{ startAdornment: <Search size={16} style={{ marginRight: 8, opacity: 0.5 }} /> }}
        />
        <FormControl size="small" sx={{ minWidth: 130 }}>
          <InputLabel>Status</InputLabel>
          <Select
            label="Status"
            value={statusFilter}
            onChange={(e) => { setStatusFilter(e.target.value); setPage(0); }}
          >
            <MenuItem value="all">All</MenuItem>
            <MenuItem value="SUCCESS">Success</MenuItem>
            <MenuItem value="FAILED">Failed</MenuItem>
            <MenuItem value="CANCELLED">Cancelled</MenuItem>
          </Select>
        </FormControl>
        <FormControl size="small" sx={{ minWidth: 130 }}>
          <InputLabel>Type</InputLabel>
          <Select
            label="Type"
            value={contactTypeFilter}
            onChange={(e) => { setContactTypeFilter(e.target.value); setPage(0); }}
          >
            <MenuItem value="all">All</MenuItem>
            <MenuItem value="CLIENT">Client</MenuItem>
            <MenuItem value="BUSINESS">Business</MenuItem>
          </Select>
        </FormControl>
        <TextField
          size="small"
          placeholder="Campaign ID"
          value={campaignFilter}
          onChange={(e) => { setCampaignFilter(e.target.value); setPage(0); }}
          sx={{ minWidth: 140 }}
          InputProps={{ startAdornment: <Filter size={14} style={{ marginRight: 6, opacity: 0.5 }} /> }}
        />
      </Stack>

      {/* Data Grid */}
      <Box sx={{ height: 520 }}>
        <DataGrid
          rows={items}
          columns={columns}
          loading={loading}
          getRowId={(row) => row._id}
          rowCount={total}
          paginationMode="server"
          pageSizeOptions={[25]}
          paginationModel={{ page, pageSize: 25 }}
          onPaginationModelChange={(m) => setPage(m.page)}
          getRowHeight={() => 48}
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
