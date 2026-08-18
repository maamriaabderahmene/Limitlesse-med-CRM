'use client';

import { useState, useEffect, useCallback } from 'react';
import {
  Box, Typography, Button, Paper, Stack, Chip, Alert, TextField, Table, TableBody,
  TableCell, TableContainer, TableHead, TableRow, TablePagination, InputAdornment, IconButton,
} from '@mui/material';
import { ClipboardList, Search, Download, RefreshCw } from 'lucide-react';

export default function AuditPage() {
  const [logs, setLogs] = useState<any[]>([]);
  const [error, setError] = useState('');
  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(50);
  const [total, setTotal] = useState(0);
  const [filters, setFilters] = useState({ action: '', actor: '', resource: '', startDate: '', endDate: '' });

  const loadLogs = useCallback(async () => {
    try {
      const params = new URLSearchParams();
      params.set('page', String(page + 1));
      params.set('limit', String(rowsPerPage));
      if (filters.action) params.set('action', filters.action);
      if (filters.actor) params.set('actor', filters.actor);
      if (filters.resource) params.set('resource', filters.resource);
      if (filters.startDate) params.set('startDate', filters.startDate);
      if (filters.endDate) params.set('endDate', filters.endDate);

      const res = await fetch(`/api/whatsapp/audit?${params.toString()}`);
      const json = await res.json();
      if (json.success) {
        const data = Array.isArray(json.data) ? json.data : json.data?.logs || json.data?.data || [];
        setLogs(data);
        setTotal(json.meta?.total || json.data?.total || data.length);
      }
    } catch {
      setError('Failed to load audit logs');
    }
  }, [page, rowsPerPage, filters]);

  useEffect(() => { loadLogs(); }, [loadLogs]);

  const handleExport = () => {
    const csv = [
      ['Timestamp', 'Action', 'Actor', 'Resource', 'Target ID', 'Details'].join(','),
      ...logs.map((log: any) =>
        [
          log.timestamp || log.createdAt || '',
          log.action || '',
          log.actor || log.actorId || '',
          log.resource || log.targetType || '',
          log.targetId || '',
          JSON.stringify(log.payload || log.details || ''),
        ].map((v) => `"${String(v).replace(/"/g, '""')}"`).join(',')
      ),
    ].join('\n');

    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `audit-logs-${new Date().toISOString().split('T')[0]}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <Box sx={{ p: 3, maxWidth: 1200 }}>
      <Stack direction="row" justifyContent="space-between" alignItems="center" mb={3}>
        <Stack direction="row" alignItems="center" spacing={1.5}>
          <ClipboardList size={28} />
          <Typography variant="h5" fontWeight={700}>Audit Logs</Typography>
        </Stack>
        <Stack direction="row" spacing={1}>
          <Button variant="outlined" size="small" startIcon={<Download size={14} />} onClick={handleExport}>Export CSV</Button>
          <IconButton onClick={loadLogs}><RefreshCw size={18} /></IconButton>
        </Stack>
      </Stack>

      {error && <Alert severity="error" sx={{ mb: 2 }} onClose={() => setError('')}>{error}</Alert>}

      <Paper sx={{ p: 2, mb: 2 }} variant="outlined">
        <Stack direction="row" spacing={2} flexWrap="wrap">
          <TextField size="small" placeholder="Filter by action" value={filters.action} onChange={(e) => setFilters({ ...filters, action: e.target.value })} InputProps={{ startAdornment: <InputAdornment position="start"><Search size={14} /></InputAdornment> }} sx={{ minWidth: 150 }} />
          <TextField size="small" placeholder="Filter by actor" value={filters.actor} onChange={(e) => setFilters({ ...filters, actor: e.target.value })} sx={{ minWidth: 150 }} />
          <TextField size="small" placeholder="Filter by resource" value={filters.resource} onChange={(e) => setFilters({ ...filters, resource: e.target.value })} sx={{ minWidth: 150 }} />
          <TextField size="small" type="date" label="From" value={filters.startDate} onChange={(e) => setFilters({ ...filters, startDate: e.target.value })} InputLabelProps={{ shrink: true }} />
          <TextField size="small" type="date" label="To" value={filters.endDate} onChange={(e) => setFilters({ ...filters, endDate: e.target.value })} InputLabelProps={{ shrink: true }} />
        </Stack>
      </Paper>

      <TableContainer component={Paper} variant="outlined">
        <Table size="small">
          <TableHead>
            <TableRow>
              <TableCell>Timestamp</TableCell>
              <TableCell>Action</TableCell>
              <TableCell>Actor</TableCell>
              <TableCell>Resource</TableCell>
              <TableCell>Target</TableCell>
              <TableCell>Details</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {logs.map((log: any, i: number) => (
              <TableRow key={log.id || log._id || i}>
                <TableCell>
                  <Typography variant="caption" sx={{ whiteSpace: 'nowrap' }}>
                    {new Date(log.timestamp || log.createdAt).toLocaleString()}
                  </Typography>
                </TableCell>
                <TableCell>
                  <Chip label={log.action} size="small" variant="outlined" />
                </TableCell>
                <TableCell>
                  <Typography variant="body2">{log.actor || log.actorId || '-'}</Typography>
                </TableCell>
                <TableCell>
                  <Chip label={log.resource || log.targetType || '-'} size="small" variant="outlined" />
                </TableCell>
                <TableCell>
                  <Typography variant="caption" sx={{ fontFamily: 'monospace', fontSize: 11 }}>{log.targetId || '-'}</Typography>
                </TableCell>
                <TableCell>
                  <Typography variant="caption" color="text.secondary" sx={{ maxWidth: 200, display: 'block', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {JSON.stringify(log.payload || log.details || {})}
                  </Typography>
                </TableCell>
              </TableRow>
            ))}
            {logs.length === 0 && (
              <TableRow>
                <TableCell colSpan={6} align="center">
                  <Typography color="text.secondary" py={2}>No audit logs found</Typography>
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
        <TablePagination
          component="div"
          count={total}
          page={page}
          onPageChange={(_, p) => setPage(p)}
          rowsPerPage={rowsPerPage}
          onRowsPerPageChange={(e) => { setRowsPerPage(parseInt(e.target.value, 10)); setPage(0); }}
          rowsPerPageOptions={[25, 50, 100]}
        />
      </TableContainer>
    </Box>
  );
}
