'use client';

import { useState, useEffect, useCallback } from 'react';
import { DataGrid, GridColDef, GridRowId } from '@mui/x-data-grid';
import {
  Box, Typography, Stack, TextField, Chip, Select, MenuItem,
  FormControl, InputLabel, Button, Tooltip, Snackbar, Alert,
  IconButton,
} from '@mui/material';
import { Clock, RefreshCw, RotateCcw, CheckCircle2 } from 'lucide-react';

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

  // Resend state
  const [selectedIds, setSelectedIds] = useState<Set<GridRowId>>(new Set());
  const [resendingIds, setResendingIds] = useState<Set<string>>(new Set());
  const [bulkResending, setBulkResending] = useState(false);
  const [snackbar, setSnackbar] = useState<{
    open: boolean;
    message: string;
    severity: 'success' | 'error' | 'info';
  }>({ open: false, message: '', severity: 'info' });

  const loadData = useCallback(async () => {
    try {
      const params = new URLSearchParams({ page: String(page + 1), limit: '20' });
      if (search) params.set('search', search);
      if (statusFilter !== 'ALL') params.set('status', statusFilter);
      if (sessionFilter !== 'ALL') params.set('whatsappSessionId', sessionFilter);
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
  }, [page, search, statusFilter, sessionFilter, typeFilter, campaignIdFilter]);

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
  }, [loadData]);

  // --- Resend single message ---
  const handleResend = async (historyId: string) => {
    setResendingIds(prev => new Set(prev).add(historyId));
    try {
      const res = await fetch('/api/whatsapp/queue/resend', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ historyId }),
      });
      const json = await res.json();
      if (json.success) {
        setSnackbar({
          open: true,
          message: 'Message re-queued successfully',
          severity: 'success',
        });
        loadData();
      } else {
        setSnackbar({
          open: true,
          message: json.error?.message || 'Failed to re-queue message',
          severity: 'error',
        });
      }
    } catch {
      setSnackbar({
        open: true,
        message: 'Network error — failed to re-queue',
        severity: 'error',
      });
    } finally {
      setResendingIds(prev => {
        const next = new Set(prev);
        next.delete(historyId);
        return next;
      });
    }
  };

  // --- Bulk resend selected messages ---
  const handleBulkResend = async () => {
    // Filter to only FAILED / CANCELLED rows
    const eligibleIds = Array.from(selectedIds).map(String).filter(id => {
      const row = history.find(h => h.historyId === id);
      return row && (row.status === 'FAILED' || row.status === 'CANCELLED');
    });

    if (eligibleIds.length === 0) {
      setSnackbar({
        open: true,
        message: 'No failed or cancelled messages selected',
        severity: 'info',
      });
      return;
    }

    setBulkResending(true);
    try {
      const res = await fetch('/api/whatsapp/queue/resend', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ historyIds: eligibleIds }),
      });
      const json = await res.json();
      if (json.success) {
        const count = json.data?.requeuedCount || 0;
        const errors = json.data?.errors || [];
        setSnackbar({
          open: true,
          message: `${count} message(s) re-queued${errors.length > 0 ? ` (${errors.length} failed)` : ''}`,
          severity: errors.length > 0 ? 'info' : 'success',
        });
        setSelectedIds(new Set());
        loadData();
      } else {
        setSnackbar({
          open: true,
          message: json.error?.message || 'Bulk re-queue failed',
          severity: 'error',
        });
      }
    } catch {
      setSnackbar({
        open: true,
        message: 'Network error — bulk re-queue failed',
        severity: 'error',
      });
    } finally {
      setBulkResending(false);
    }
  };

  // Count eligible (FAILED + CANCELLED) in selection
  const eligibleSelectedCount = Array.from(selectedIds).map(String).filter(id => {
    const row = history.find(h => h.historyId === id);
    return row && (row.status === 'FAILED' || row.status === 'CANCELLED');
  }).length;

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
        <Tooltip title={params.value || ''} arrow>
          <Typography variant="body2" color="error.main" noWrap sx={{ textOverflow: 'ellipsis', overflow: 'hidden', whiteSpace: 'nowrap' }}>
            {params.value || '-'}
          </Typography>
        </Tooltip>
      )
    },
    { 
      field: 'providerMessageId', 
      headerName: 'Provider Msg ID', 
      width: 130,
      renderCell: (params) => (
        <Typography variant="body2" color="text.secondary" noWrap sx={{ textOverflow: 'ellipsis', overflow: 'hidden', whiteSpace: 'nowrap' }}>
          {params.value || '-'}
        </Typography>
      )
    },
    {
      field: 'actions',
      headerName: 'Actions',
      width: 120,
      sortable: false,
      filterable: false,
      renderCell: (params) => {
        const row = params.row as HistoryMessage;
        const isResendable = row.status === 'FAILED' || row.status === 'CANCELLED';
        const isResending = resendingIds.has(row.historyId);

        if (!isResendable) {
          return (
            <Tooltip title="Delivered successfully" arrow>
              <CheckCircle2 size={18} color="#4caf50" />
            </Tooltip>
          );
        }

        return (
          <Tooltip title="Re-queue this message" arrow>
            <span>
              <IconButton
                size="small"
                color="primary"
                disabled={isResending}
                onClick={(e) => {
                  e.stopPropagation();
                  handleResend(row.historyId);
                }}
                sx={{
                  '&:hover': {
                    bgcolor: 'primary.50',
                  },
                }}
              >
                {isResending ? (
                  <RefreshCw size={18} className="animate-spin" />
                ) : (
                  <RotateCcw size={18} />
                )}
              </IconButton>
            </span>
          </Tooltip>
        );
      }
    },
  ];

  return (
    <Box sx={{ p: 3 }}>
      <Stack direction="row" alignItems="center" justifyContent="space-between" mb={3}>
        <Stack direction="row" alignItems="center" spacing={1.5}>
          <Clock size={28} />
          <Typography variant="h5" fontWeight={700}>WhatsApp History</Typography>
        </Stack>

        <Button
          size="small"
          variant="outlined"
          onClick={() => { setLoading(true); loadData(); }}
          startIcon={<RefreshCw size={16} />}
          sx={{ textTransform: 'none' }}
        >
          Refresh
        </Button>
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

      {/* Bulk action bar */}
      {selectedIds.size > 0 && (
        <Stack
          direction="row"
          alignItems="center"
          spacing={2}
          sx={{
            mb: 2,
            p: 1.5,
            bgcolor: 'primary.50',
            borderRadius: 1,
            border: '1px solid',
            borderColor: 'primary.200',
          }}
        >
          <Typography variant="body2" fontWeight={600}>
            {selectedIds.size} selected
            {eligibleSelectedCount > 0 && eligibleSelectedCount < selectedIds.size && (
              <Typography component="span" variant="body2" color="text.secondary">
                {' '}({eligibleSelectedCount} eligible for re-queue)
              </Typography>
            )}
          </Typography>
          <Button
            size="small"
            variant="contained"
            color="primary"
            disabled={eligibleSelectedCount === 0 || bulkResending}
            onClick={handleBulkResend}
            startIcon={bulkResending ? <RefreshCw size={16} className="animate-spin" /> : <RotateCcw size={16} />}
            sx={{ textTransform: 'none' }}
          >
            {bulkResending ? 'Re-queuing...' : `Add ${eligibleSelectedCount} to Queue`}
          </Button>
        </Stack>
      )}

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
          checkboxSelection
          rowSelectionModel={{ type: 'include', ids: selectedIds }}
          onRowSelectionModelChange={(newSelection) => setSelectedIds(newSelection.ids)}
          getRowHeight={() => 52}
          disableRowSelectionOnClick
          sx={{
            border: 'none',
            '& .MuiDataGrid-cell:focus': { outline: 'none' },
            '& .MuiDataGrid-row:hover': { bgcolor: 'action.hover' },
            '& .MuiDataGrid-columnHeaderCheckbox .MuiDataGrid-columnHeaderTitleContainer': {
              display: 'flex',
            },
          }}
        />
      </Box>

      {/* Snackbar notification */}
      <Snackbar
        open={snackbar.open}
        autoHideDuration={4000}
        onClose={() => setSnackbar(prev => ({ ...prev, open: false }))}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
      >
        <Alert
          onClose={() => setSnackbar(prev => ({ ...prev, open: false }))}
          severity={snackbar.severity}
          variant="filled"
          sx={{ width: '100%' }}
        >
          {snackbar.message}
        </Alert>
      </Snackbar>
    </Box>
  );
}
