'use client';

import { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import {
  Box, Table, TableBody, TableCell, TableContainer, TableHead, TableRow,
  Paper, Button, Chip, IconButton, Typography, CircularProgress,
  Alert, Stack, Tooltip,
} from '@mui/material';
import {
  RefreshCw, Play, Square, Skull, QrCode, Link, Trash2, Plus, Smartphone,
} from 'lucide-react';

interface Session {
  id: string;
  name: string;
  status: string;
  phone?: string;
  pushName?: string;
  lastActive?: string;
}

const statusColors: Record<string, 'default' | 'warning' | 'success' | 'error' | 'info'> = {
  CREATED: 'default',
  STARTING: 'warning',
  QR_READY: 'warning',
  PAIRING_CODE_READY: 'info',
  CONNECTING: 'warning',
  READY: 'success',
  ERROR: 'error',
  DISCONNECTED: 'error',
};

const statusLabels: Record<string, string> = {
  CREATED: 'Created',
  STARTING: 'Starting',
  QR_READY: 'QR Ready',
  PAIRING_CODE_READY: 'Pairing Ready',
  CONNECTING: 'Connecting',
  READY: 'Connected',
  ERROR: 'Error',
  DISCONNECTED: 'Disconnected',
};

export default function SessionsPage() {
  const router = useRouter();
  const [sessions, setSessions] = useState<Session[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionLoading, setActionLoading] = useState<string | null>(null);

  const fetchSessions = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/whatsapp/sessions?limit=100');
      const json = await res.json();
      if (json.success) {
        const data = Array.isArray(json.data) ? json.data : (json.data?.sessions || json.data?.data || []);
        setSessions(data);
      } else {
        setError(json.error?.message || 'Failed to load sessions');
      }
    } catch {
      setError('Failed to load sessions');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { fetchSessions(); }, [fetchSessions]);

  const handleAction = async (id: string, action: string, endpoint: string) => {
    if (action === 'forceKill') {
      const confirmed = window.prompt('Type "KILL" to confirm force killing this session:');
      if (confirmed !== 'KILL') return;
    } else if (action === 'delete') {
      if (!window.confirm('Are you sure you want to delete this session?')) return;
    }

    setActionLoading(`${id}-${action}`);
    try {
      const res = await fetch(endpoint, { method: 'POST' });
      const json = await res.json();
      if (!json.success) throw new Error(json.error?.message || 'Action failed');
      await fetchSessions();
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Action failed');
    } finally {
      setActionLoading(null);
    }
  };

  if (loading && sessions.length === 0) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', py: 8 }}>
        <CircularProgress />
      </Box>
    );
  }

  if (error && sessions.length === 0) {
    return (
      <Box sx={{ py: 4 }}>
        <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>
        <Button startIcon={<RefreshCw size={16} />} onClick={fetchSessions}>Retry</Button>
      </Box>
    );
  }

  return (
    <Box>
      <Stack direction="row" justifyContent="space-between" alignItems="center" mb={2}>
        <Typography variant="h6" fontWeight={600}>
          Sessions ({sessions.length})
        </Typography>
        <Stack direction="row" spacing={1}>
          <Button
            variant="outlined"
            startIcon={<RefreshCw size={16} />}
            onClick={fetchSessions}
            disabled={loading}
          >
            Refresh
          </Button>
          <Button
            variant="contained"
            startIcon={<Plus size={16} />}
            onClick={() => router.push('/whatsapp/sessions/new')}
          >
            New Session
          </Button>
        </Stack>
      </Stack>

      {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}

      <TableContainer component={Paper} variant="outlined">
        <Table>
          <TableHead>
            <TableRow>
              <TableCell sx={{ fontWeight: 600 }}>Name</TableCell>
              <TableCell sx={{ fontWeight: 600 }}>Status</TableCell>
              <TableCell sx={{ fontWeight: 600 }}>Phone</TableCell>
              <TableCell sx={{ fontWeight: 600 }}>Push Name</TableCell>
              <TableCell sx={{ fontWeight: 600 }}>Last Active</TableCell>
              <TableCell sx={{ fontWeight: 600 }} align="right">Actions</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {sessions.length === 0 && (
              <TableRow>
                <TableCell colSpan={6} align="center" sx={{ py: 6, color: 'text.secondary' }}>
                  <Stack alignItems="center" spacing={1}>
                    <Smartphone size={40} opacity={0.3} />
                    <Typography variant="body2">No sessions found</Typography>
                    <Button
                      variant="text"
                      startIcon={<Plus size={16} />}
                      onClick={() => router.push('/whatsapp/sessions/new')}
                    >
                      Create your first session
                    </Button>
                  </Stack>
                </TableCell>
              </TableRow>
            )}
            {sessions.map((session) => (
              <TableRow key={session.id} hover sx={{ cursor: 'pointer' }} onClick={() => router.push(`/whatsapp/sessions/${session.id}`)}>
                <TableCell>
                  <Typography variant="body2" fontWeight={500}>{session.name}</Typography>
                </TableCell>
                <TableCell>
                  <Chip
                    label={statusLabels[session.status] || session.status}
                    color={statusColors[session.status] || 'default'}
                    size="small"
                    variant="filled"
                  />
                </TableCell>
                <TableCell>
                  <Typography variant="body2" color="text.secondary">{session.phone || '\u2014'}</Typography>
                </TableCell>
                <TableCell>
                  <Typography variant="body2" color="text.secondary">{session.pushName || '\u2014'}</Typography>
                </TableCell>
                <TableCell>
                  <Typography variant="body2" color="text.secondary">
                    {session.lastActive ? new Date(session.lastActive).toLocaleString() : '\u2014'}
                  </Typography>
                </TableCell>
                <TableCell align="right">
                  <Stack direction="row" spacing={0.5} justifyContent="flex-end" onClick={(e) => e.stopPropagation()}>
                    {session.status !== 'READY' && (
                      <Tooltip title="Start">
                        <IconButton
                          size="small"
                          color="success"
                          disabled={actionLoading === `${session.id}-start`}
                          onClick={() => handleAction(session.id, 'start', `/api/whatsapp/sessions/${session.id}/start`)}
                        >
                          {actionLoading === `${session.id}-start` ? <CircularProgress size={16} /> : <Play size={16} />}
                        </IconButton>
                      </Tooltip>
                    )}
                    {session.status === 'READY' && (
                      <Tooltip title="Stop">
                        <IconButton
                          size="small"
                          color="warning"
                          disabled={actionLoading === `${session.id}-stop`}
                          onClick={() => handleAction(session.id, 'stop', `/api/whatsapp/sessions/${session.id}/stop`)}
                        >
                          {actionLoading === `${session.id}-stop` ? <CircularProgress size={16} /> : <Square size={16} />}
                        </IconButton>
                      </Tooltip>
                    )}
                    <Tooltip title="Force Kill">
                      <IconButton
                        size="small"
                        color="error"
                        disabled={actionLoading === `${session.id}-forceKill`}
                        onClick={() => handleAction(session.id, 'forceKill', `/api/whatsapp/sessions/${session.id}/force-kill`)}
                      >
                        {actionLoading === `${session.id}-forceKill` ? <CircularProgress size={16} /> : <Skull size={16} />}
                      </IconButton>
                    </Tooltip>
                    {(session.status === 'QR_READY' || session.status === 'STARTING') && (
                      <Tooltip title="QR Code">
                        <IconButton
                          size="small"
                          onClick={() => router.push(`/whatsapp/sessions/${session.id}`)}
                        >
                          <QrCode size={16} />
                        </IconButton>
                      </Tooltip>
                    )}
                    {session.status === 'PAIRING_CODE_READY' && (
                      <Tooltip title="Pairing Code">
                        <IconButton
                          size="small"
                          onClick={() => router.push(`/whatsapp/sessions/${session.id}`)}
                        >
                          <Link size={16} />
                        </IconButton>
                      </Tooltip>
                    )}
                    <Tooltip title="Delete">
                      <IconButton
                        size="small"
                        color="error"
                        disabled={actionLoading === `${session.id}-delete`}
                        onClick={() => handleAction(session.id, 'delete', `/api/whatsapp/sessions/${session.id}`)}
                      >
                        {actionLoading === `${session.id}-delete` ? <CircularProgress size={16} /> : <Trash2 size={16} />}
                      </IconButton>
                    </Tooltip>
                  </Stack>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableContainer>
    </Box>
  );
}
