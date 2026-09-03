'use client';

import { useState, useEffect, useCallback } from 'react';
import {
  Box, Typography, Button, Stack, TextField, Chip, Select, MenuItem,
  FormControl, InputLabel, Card, CardContent, IconButton, Tooltip,
  Dialog, DialogTitle, DialogContent, DialogActions, LinearProgress,
} from '@mui/material';
import { DataGrid, GridColDef } from '@mui/x-data-grid';
import {
  Clock, RefreshCw, XCircle, Filter, Search, Wifi, WifiOff,
  ChevronDown, ChevronUp, Loader2,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';

interface QueueItem {
  _id: string;
  queueId: string;
  campaignId: string;
  campaignName: string;
  whatsappSessionId: {
    _id: string;
    phone: string;
    name: string;
    status: string;
  } | string;
  contactId: string;
  contactType: 'CLIENT' | 'BUSINESS';
  phone: string;
  message: string;
  templateName: string | null;
  status: 'PENDING' | 'PROCESSING' | 'SENT' | 'FAILED' | 'CANCELLED';
  scheduledAt: string;
  attempts: number;
  lastError: string | null;
  createdAt: string;
}

interface SessionStats {
  sessionId: string;
  phone: string;
  sessionName: string;
  sessionStatus: string;
  pending: number;
  processing: number;
  failed: number;
  nextScheduledAt: string | null;
}

interface QueueStats {
  sessions: SessionStats[];
  totals: {
    totalQueued: number;
    totalProcessing: number;
    totalFailed: number;
    sentToday: number;
  };
}

function Countdown({ targetDate }: { targetDate: string }) {
  const [seconds, setSeconds] = useState(0);

  useEffect(() => {
    const update = () => {
      const diff = Math.max(0, Math.floor((new Date(targetDate).getTime() - Date.now()) / 1000));
      setSeconds(diff);
    };
    update();
    const interval = setInterval(update, 1000);
    return () => clearInterval(interval);
  }, [targetDate]);

  if (seconds <= 0) return <Chip label="Due" size="small" color="warning" />;
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return (
    <Typography variant="body2" fontFamily="monospace" fontWeight={600}>
      {mins > 0 ? `${mins}m ` : ''}{String(secs).padStart(2, '0')}s
    </Typography>
  );
}

const statusColors: Record<string, 'default' | 'warning' | 'info' | 'success' | 'error'> = {
  PENDING: 'default',
  PROCESSING: 'info',
  SENT: 'success',
  FAILED: 'error',
  CANCELLED: 'warning',
};

export default function WhatsAppQueuePage() {
  const { t } = useTranslation();
  const [items, setItems] = useState<QueueItem[]>([]);
  const [stats, setStats] = useState<QueueStats | null>(null);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(false);
  const [page, setPage] = useState(0);
  const [total, setTotal] = useState(0);

  // Filters
  const [sessionFilter, setSessionFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [contactTypeFilter, setContactTypeFilter] = useState('all');
  const [campaignFilter, setCampaignFilter] = useState('');
  const [search, setSearch] = useState('');
  const [showStats, setShowStats] = useState(true);

  // Cancel dialog
  const [cancelDialog, setCancelDialog] = useState<{ open: boolean; ids: string[]; campaignId?: string }>({
    open: false, ids: [], campaignId: undefined,
  });
  const [cancelling, setCancelling] = useState(false);

  const loadQueue = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ page: String(page + 1), limit: '25' });
      if (sessionFilter !== 'all') params.set('whatsappSessionId', sessionFilter);
      if (statusFilter !== 'all') params.set('status', statusFilter);
      if (contactTypeFilter !== 'all') params.set('contactType', contactTypeFilter);
      if (campaignFilter) params.set('campaignId', campaignFilter);
      if (search) params.set('search', search);
      const res = await fetch(`/api/whatsapp/queue?${params}`);
      const json = await res.json();
      if (json.success) {
        setItems(json.data || []);
        setTotal(json.meta?.total || 0);
      }
    } catch {
      console.error('Failed to load queue');
    }
    setLoading(false);
  }, [page, sessionFilter, statusFilter, contactTypeFilter, campaignFilter, search]);

  const loadStats = useCallback(async () => {
    try {
      const res = await fetch('/api/whatsapp/queue/stats');
      const json = await res.json();
      if (json.success) setStats(json.data);
    } catch {
      console.error('Failed to load stats');
    }
  }, []);

  useEffect(() => {
    loadQueue();
  }, [loadQueue]);

  useEffect(() => {
    loadStats();
    const interval = setInterval(loadStats, 10000);
    return () => clearInterval(interval);
  }, [loadStats]);

  const handleCancel = async () => {
    setCancelling(true);
    try {
      const body: Record<string, unknown> = {};
      if (cancelDialog.campaignId) {
        body.campaignId = cancelDialog.campaignId;
      } else {
        body.queueIds = cancelDialog.ids;
      }
      await fetch('/api/whatsapp/queue/cancel', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      setCancelDialog({ open: false, ids: [], campaignId: undefined });
      setSelectedIds(new Set());
      loadQueue();
      loadStats();
    } catch {
      console.error('Failed to cancel');
    }
    setCancelling(false);
  };

  const getSessionInfo = (item: QueueItem) => {
    if (typeof item.whatsappSessionId === 'object' && item.whatsappSessionId) {
      return item.whatsappSessionId;
    }
    return { _id: String(item.whatsappSessionId), phone: '—', name: '—', status: 'unknown' };
  };

  const columns: GridColDef[] = [
    {
      field: '__checkbox__',
      headerName: '',
      width: 48,
      sortable: false,
      filterable: false,
      renderCell: (params) => (
        <input
          type="checkbox"
          checked={selectedIds.has(params.row.queueId as string)}
          onChange={() => {
            setSelectedIds((prev) => {
              const next = new Set(prev);
              const id = params.row.queueId as string;
              if (next.has(id)) next.delete(id);
              else next.add(id);
              return next;
            });
          }}
        />
      ),
    },
    {
      field: 'whatsappSession',
      headerName: 'WhatsApp',
      width: 150,
      renderCell: (params) => {
        const session = getSessionInfo(params.row as QueueItem);
        return (
          <Stack direction="row" alignItems="center" spacing={0.5}>
            {session.status === 'READY' ? (
              <Wifi size={14} color="#22c55e" />
            ) : (
              <WifiOff size={14} color="#ef4444" />
            )}
            <Typography variant="body2" noWrap>{session.phone || session.name}</Typography>
          </Stack>
        );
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
        const row = params.row as QueueItem;
        const display = row.templateName ? `📝 ${row.templateName}` : (row.message || '—');
        return (
          <Tooltip title={row.message || ''}>
            <Typography variant="body2" noWrap>{display}</Typography>
          </Tooltip>
        );
      },
    },
    {
      field: 'status',
      headerName: 'Status',
      width: 110,
      renderCell: (params) => (
        <Chip
          label={params.value as string}
          size="small"
          color={statusColors[params.value as string] || 'default'}
        />
      ),
    },
    {
      field: 'scheduledAt',
      headerName: 'Scheduled',
      width: 120,
      renderCell: (params) => {
        const date = params.value as string;
        if (!date) return '—';
        return <Countdown targetDate={date} />;
      },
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
      field: 'lastError',
      headerName: 'Error',
      width: 160,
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
      field: 'actions',
      headerName: '',
      width: 60,
      sortable: false,
      filterable: false,
      renderCell: (params) => {
        const row = params.row as QueueItem;
        if (row.status !== 'PENDING') return null;
        return (
          <Tooltip title="Cancel">
            <IconButton
              size="small"
              color="error"
              onClick={() => setCancelDialog({ open: true, ids: [row.queueId] })}
            >
              <XCircle size={16} />
            </IconButton>
          </Tooltip>
        );
      },
    },
  ];

  return (
    <Box sx={{ p: 3 }}>
      {/* Header */}
      <Stack direction="row" alignItems="center" spacing={1.5} mb={3}>
        <Clock size={28} />
        <Typography variant="h5" fontWeight={700}>Message Queue</Typography>
        <Box flex={1} />
        <Button
          size="small"
          variant="outlined"
          startIcon={<RefreshCw size={16} />}
          onClick={() => { loadQueue(); loadStats(); }}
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

      {/* Session Stats Cards */}
      {showStats && stats && (
        <Box sx={{ mb: 3 }}>
          {/* Totals bar */}
          <Stack direction="row" spacing={2} mb={2} flexWrap="wrap" useFlexGap>
            <Chip label={`⏳ Queued: ${stats.totals.totalQueued}`} variant="outlined" />
            <Chip label={`🔄 Processing: ${stats.totals.totalProcessing}`} color="info" variant="outlined" />
            <Chip label={`❌ Failed: ${stats.totals.totalFailed}`} color="error" variant="outlined" />
            <Chip label={`✅ Sent Today: ${stats.totals.sentToday}`} color="success" variant="outlined" />
          </Stack>

          {/* Per-session cards */}
          <Stack direction="row" spacing={2} flexWrap="wrap" useFlexGap>
            {stats.sessions.map((s) => (
              <Card
                key={s.sessionId}
                variant="outlined"
                sx={{
                  minWidth: 220,
                  cursor: 'pointer',
                  borderColor: sessionFilter === s.sessionId ? 'primary.main' : 'divider',
                  borderWidth: sessionFilter === s.sessionId ? 2 : 1,
                }}
                onClick={() => setSessionFilter(sessionFilter === s.sessionId ? 'all' : s.sessionId)}
              >
                <CardContent sx={{ py: 1.5, px: 2, '&:last-child': { pb: 1.5 } }}>
                  <Stack direction="row" alignItems="center" spacing={1} mb={0.5}>
                    {s.sessionStatus === 'READY' ? (
                      <Wifi size={14} color="#22c55e" />
                    ) : (
                      <WifiOff size={14} color="#ef4444" />
                    )}
                    <Typography variant="subtitle2" fontWeight={700}>
                      {s.phone || s.sessionName}
                    </Typography>
                  </Stack>
                  <Stack direction="row" spacing={1.5} alignItems="center">
                    <Typography variant="caption">⏳ {s.pending}</Typography>
                    <Typography variant="caption">🔄 {s.processing}</Typography>
                    {s.failed > 0 && (
                      <Typography variant="caption" color="error">❌ {s.failed}</Typography>
                    )}
                  </Stack>
                  {s.nextScheduledAt && (
                    <Stack direction="row" spacing={0.5} alignItems="center" mt={0.5}>
                      <Typography variant="caption" color="text.secondary">⏱ Next:</Typography>
                      <Countdown targetDate={s.nextScheduledAt} />
                    </Stack>
                  )}
                </CardContent>
              </Card>
            ))}
            {stats.sessions.length === 0 && (
              <Typography variant="body2" color="text.secondary" sx={{ p: 2 }}>
                No active queues
              </Typography>
            )}
          </Stack>
        </Box>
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
        <FormControl size="small" sx={{ minWidth: 160 }}>
          <InputLabel>Session</InputLabel>
          <Select
            label="Session"
            value={sessionFilter}
            onChange={(e) => { setSessionFilter(e.target.value); setPage(0); }}
          >
            <MenuItem value="all">All Sessions</MenuItem>
            {stats?.sessions.map((s) => (
              <MenuItem key={s.sessionId} value={s.sessionId}>
                {s.phone || s.sessionName}
              </MenuItem>
            ))}
          </Select>
        </FormControl>
        <FormControl size="small" sx={{ minWidth: 130 }}>
          <InputLabel>Status</InputLabel>
          <Select
            label="Status"
            value={statusFilter}
            onChange={(e) => { setStatusFilter(e.target.value); setPage(0); }}
          >
            <MenuItem value="all">All</MenuItem>
            <MenuItem value="PENDING">Pending</MenuItem>
            <MenuItem value="PROCESSING">Processing</MenuItem>
            <MenuItem value="FAILED">Failed</MenuItem>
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

      {/* Bulk action bar */}
      {selectedIds.size > 0 && (
        <Box
          sx={{
            position: 'fixed',
            bottom: 24,
            left: '50%',
            transform: 'translateX(-50%)',
            display: 'flex',
            alignItems: 'center',
            gap: 2,
            px: 3,
            py: 1.5,
            bgcolor: 'background.paper',
            border: '1px solid',
            borderColor: 'divider',
            borderRadius: 3,
            boxShadow: 4,
            zIndex: 1000,
          }}
        >
          <Typography variant="body2">{selectedIds.size} selected</Typography>
          <Button
            variant="contained"
            color="error"
            size="small"
            startIcon={<XCircle size={16} />}
            onClick={() =>
              setCancelDialog({ open: true, ids: Array.from(selectedIds) })
            }
          >
            Cancel Selected
          </Button>
        </Box>
      )}

      {/* Cancel confirmation dialog */}
      <Dialog open={cancelDialog.open} onClose={() => setCancelDialog({ open: false, ids: [] })}>
        <DialogTitle>Cancel Messages</DialogTitle>
        <DialogContent>
          <Typography>
            {cancelDialog.campaignId
              ? `Cancel all pending messages in campaign ${cancelDialog.campaignId}?`
              : `Cancel ${cancelDialog.ids.length} selected message(s)?`}
          </Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
            Only PENDING messages will be cancelled. Messages already being processed cannot be cancelled.
          </Typography>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setCancelDialog({ open: false, ids: [] })}>Keep</Button>
          <Button
            variant="contained"
            color="error"
            onClick={handleCancel}
            disabled={cancelling}
            startIcon={cancelling ? <Loader2 size={16} className="animate-spin" /> : <XCircle size={16} />}
          >
            {cancelling ? 'Cancelling...' : 'Cancel Messages'}
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
