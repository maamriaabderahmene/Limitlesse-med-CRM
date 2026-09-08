'use client';

import { useState, useEffect, useMemo } from 'react';
import { DataGrid, GridColDef } from '@mui/x-data-grid';
import { Box, Typography, Button, Stack, TextField, Chip, Select, MenuItem, FormControl, InputLabel, Card, CardContent, Grid, IconButton } from '@mui/material';
import { Clock, Send, AlertCircle, Phone, RefreshCw, XCircle } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useAgentSession } from '@/hooks/useAgentSession';

interface SessionStat {
  sessionId: string;
  phoneNumber: string;
  sessionName: string;
  pending: number;
  processing: number;
  failed: number;
  sent: number;
  total: number;
  nextScheduledAt: string | null;
}

interface QueueTotals {
  sentToday: number;
  failedToday: number;
  cancelledToday: number;
  totalToday: number;
}

interface QueueMessage {
  queueId: string;
  campaignId?: string;
  contactName: string;
  contactType: 'CLIENT' | 'BUSINESS';
  phone: string;
  message: string;
  messageType: string;
  templateName?: string;
  status: 'PENDING' | 'PROCESSING' | 'SENT' | 'FAILED' | 'CANCELLED';
  scheduledAt: string;
  attempts: number;
  lastError?: string;
  whatsappSessionId?: { phoneNumber: string; name: string; openwaSessionId: string };
}

function CountdownTimer({ scheduledAt }: { scheduledAt: string }) {
  const [timeLeft, setTimeLeft] = useState<number>(0);

  useEffect(() => {
    const target = new Date(scheduledAt).getTime();
    
    const update = () => {
      const now = new Date().getTime();
      const diff = Math.max(0, Math.floor((target - now) / 1000));
      setTimeLeft(diff);
    };
    
    update();
    const timer = setInterval(update, 1000);
    return () => clearInterval(timer);
  }, [scheduledAt]);

  if (timeLeft <= 0) return <span>00:00</span>;

  const m = Math.floor(timeLeft / 60);
  const s = timeLeft % 60;
  return <span>{m.toString().padStart(2, '0')}:{s.toString().padStart(2, '0')}</span>;
}

export default function WhatsAppQueuePage() {
  const { t } = useTranslation();
  const session = useAgentSession();
  
  const [messages, setMessages] = useState<QueueMessage[]>([]);
  const [sessions, setSessions] = useState<SessionStat[]>([]);
  const [totals, setTotals] = useState<QueueTotals | null>(null);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  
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

      const [queueRes, statsRes] = await Promise.all([
        fetch(`/api/whatsapp/queue?${params}`),
        fetch(`/api/whatsapp/queue/stats`)
      ]);

      const queueJson = await queueRes.json();
      if (queueJson.success) {
        setMessages(queueJson.data || []);
        setTotalItems(queueJson.meta?.total || 0);
      }

      const statsJson = await statsRes.json();
      if (statsJson.success) {
        setSessions(statsJson.data?.sessions || []);
        setTotals(statsJson.data?.totals || null);
      }
    } catch (error) {
      console.error('Failed to load queue data', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    setLoading(true);
    loadData();
    const timer = setInterval(loadData, 5000);
    return () => clearInterval(timer);
  }, [page, search, statusFilter, sessionFilter, typeFilter, campaignIdFilter]);

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleSelectAll = () => {
    if (selectedIds.size === messages.length && messages.length > 0) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(messages.map((m) => m.queueId)));
    }
  };

  const handleCancelSelected = async () => {
    for (const id of Array.from(selectedIds)) {
      await fetch(`/api/whatsapp/queue/${id}`, { method: 'DELETE' });
    }
    setSelectedIds(new Set());
    loadData();
  };

  const handleCancelMessage = async (id: string) => {
    await fetch(`/api/whatsapp/queue/${id}`, { method: 'DELETE' });
    loadData();
  };

  const columns: GridColDef[] = [
    {
      field: '__checkbox__',
      headerName: '',
      width: 48,
      sortable: false,
      filterable: false,
      renderHeader: () => (
        <input
          type="checkbox"
          checked={messages.length > 0 && selectedIds.size === messages.length}
          onChange={toggleSelectAll}
        />
      ),
      renderCell: (params) => (
        <input
          type="checkbox"
          checked={selectedIds.has(params.row.queueId)}
          onChange={() => toggleSelect(params.row.queueId)}
        />
      ),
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
      field: 'status',
      headerName: 'Status',
      width: 120,
      renderCell: (params) => {
        let color: 'default' | 'primary' | 'secondary' | 'error' | 'info' | 'success' | 'warning' = 'default';
        if (params.value === 'PENDING') color = 'info';
        if (params.value === 'PROCESSING') color = 'warning';
        if (params.value === 'FAILED') color = 'error';
        if (params.value === 'SENT') color = 'success';
        
        return <Chip label={params.value} size="small" color={color} />;
      }
    },
    { 
      field: 'whatsappSessionId', 
      headerName: 'Session', 
      width: 140,
      valueGetter: (_value: unknown, row: Record<string, unknown>) => {
        const wa = row.whatsappSessionId as { phoneNumber: string } | undefined;
        return wa?.phoneNumber || '-';
      }
    },
    {
      field: 'scheduledAt',
      headerName: 'Scheduled At',
      width: 160,
      valueGetter: (_value: unknown, row: Record<string, unknown>) => {
        return new Date(row.scheduledAt as string).toLocaleString();
      }
    },
    {
      field: 'countdown',
      headerName: 'Countdown',
      width: 100,
      renderCell: (params) => {
        if (params.row.status !== 'PENDING') return '-';
        return <CountdownTimer scheduledAt={params.row.scheduledAt} />;
      }
    },
    { field: 'attempts', headerName: 'Attempts', width: 80 },
    { 
      field: 'lastError', 
      headerName: 'Error', 
      width: 150,
      renderCell: (params) => (
        <Typography variant="body2" color="error.main" noWrap sx={{ textOverflow: 'ellipsis', overflow: 'hidden', whiteSpace: 'nowrap' }}>
          {params.value || '-'}
        </Typography>
      )
    },
    {
      field: 'actions',
      headerName: '',
      width: 60,
      sortable: false,
      filterable: false,
      renderCell: (params) => {
        if (params.row.status === 'PENDING' || params.row.status === 'PROCESSING') {
          return (
            <IconButton 
              size="small" 
              color="error"
              onClick={() => handleCancelMessage(params.row.queueId)}
            >
              <XCircle size={18} />
            </IconButton>
          );
        }
        return null;
      }
    }
  ];

  return (
    <Box sx={{ p: 3 }}>
      <Stack direction="row" alignItems="center" spacing={1.5} mb={3}>
        <Clock size={28} />
        <Typography variant="h5" fontWeight={700}>WhatsApp Queue</Typography>
      </Stack>

      {/* Sessions Stats */}
      <Grid container spacing={3} sx={{ mb: 4 }}>
        {sessions.map((sess) => (
          <Grid size={{ xs: 12, sm: 6, md: 3 }} key={sess.sessionId}>
            <Card sx={{ borderRadius: 2, boxShadow: 1, border: '1px solid', borderColor: 'divider' }}>
              <CardContent sx={{ pb: '16px !important' }}>
                <Stack direction="row" alignItems="center" spacing={1} mb={2}>
                  <Phone size={18} />
                  <Typography variant="subtitle1" fontWeight={600}>{sess.phoneNumber}</Typography>
                </Stack>
                <Stack spacing={1}>
                  <Stack direction="row" justifyContent="space-between">
                    <Typography variant="body2" color="text.secondary">Queued</Typography>
                    <Typography variant="body2" fontWeight={600}>{sess.pending}</Typography>
                  </Stack>
                  <Stack direction="row" justifyContent="space-between">
                    <Typography variant="body2" color="text.secondary">Processing</Typography>
                    <Typography variant="body2" fontWeight={600} color="warning.main">{sess.processing}</Typography>
                  </Stack>
                  <Stack direction="row" justifyContent="space-between">
                    <Typography variant="body2" color="text.secondary">Next Message</Typography>
                    <Typography variant="body2" fontWeight={600}>
                      {sess.nextScheduledAt ? <CountdownTimer scheduledAt={sess.nextScheduledAt} /> : '-'}
                    </Typography>
                  </Stack>
                </Stack>
              </CardContent>
            </Card>
          </Grid>
        ))}
      </Grid>

      {/* Totals Bar */}
      {totals && (
        <Stack direction="row" spacing={3} sx={{ mb: 3, p: 2, bgcolor: 'background.paper', borderRadius: 2, border: '1px solid', borderColor: 'divider' }}>
          <Box>
            <Typography variant="caption" color="text.secondary">Total Queued</Typography>
            <Typography variant="h6">{sessions.reduce((acc, s) => acc + s.pending, 0)}</Typography>
          </Box>
          <Box>
            <Typography variant="caption" color="text.secondary">Processing</Typography>
            <Typography variant="h6" color="warning.main">{sessions.reduce((acc, s) => acc + s.processing, 0)}</Typography>
          </Box>
          <Box>
            <Typography variant="caption" color="text.secondary">Failed Today</Typography>
            <Typography variant="h6" color="error.main">{totals.failedToday}</Typography>
          </Box>
          <Box>
            <Typography variant="caption" color="text.secondary">Sent Today</Typography>
            <Typography variant="h6" color="success.main">{totals.sentToday}</Typography>
          </Box>
        </Stack>
      )}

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
            <MenuItem value="PENDING">Pending</MenuItem>
            <MenuItem value="PROCESSING">Processing</MenuItem>
            <MenuItem value="SENT">Sent</MenuItem>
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
          rows={messages}
          columns={columns}
          loading={loading}
          getRowId={(row) => row.queueId}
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
            startIcon={<XCircle size={16} />}
            onClick={handleCancelSelected}
          >
            Cancel Selected
          </Button>
        </Box>
      )}
    </Box>
  );
}
