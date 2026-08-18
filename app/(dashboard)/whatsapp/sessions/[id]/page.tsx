'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import { useParams, useRouter } from 'next/navigation';
import {
  Box, Paper, Stack, Typography, Button, Chip, CircularProgress,
  Alert, TextField,
} from '@mui/material';
import {
  ArrowLeft, Smartphone, Play, Square, Skull, Trash2, RefreshCw,
  CheckCircle, Loader2, Link,
} from 'lucide-react';

const statusConfig: Record<string, { label: string; color: string; chipColor: 'default' | 'warning' | 'success' | 'error' | 'info' }> = {
  CREATED: { label: 'Created', color: '#6b7280', chipColor: 'default' },
  STARTING: { label: 'Starting...', color: '#eab308', chipColor: 'warning' },
  QR_READY: { label: 'QR Ready', color: '#f59e0b', chipColor: 'warning' },
  PAIRING_CODE_READY: { label: 'Pairing Ready', color: '#3b82f6', chipColor: 'info' },
  CONNECTING: { label: 'Connecting...', color: '#eab308', chipColor: 'warning' },
  READY: { label: 'Connected', color: '#22c55e', chipColor: 'success' },
  ERROR: { label: 'Error', color: '#dc2626', chipColor: 'error' },
  DISCONNECTED: { label: 'Disconnected', color: '#ef4444', chipColor: 'error' },
};

const POLLING_STATES = ['STARTING', 'QR_READY', 'PAIRING_CODE_READY', 'CONNECTING'];

export default function SessionDetailPage() {
  const params = useParams();
  const router = useRouter();
  const id = params.id as string;

  const [sessionData, setSessionData] = useState<Record<string, unknown> | null>(null);
  const [qrCode, setQrCode] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pairingPhone, setPairingPhone] = useState('');
  const [pairingResult, setPairingResult] = useState<string | null>(null);
  const [pairingLoading, setPairingLoading] = useState(false);

  const pollRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const fetchSession = useCallback(async () => {
    try {
      const res = await fetch(`/api/whatsapp/sessions/${id}`);
      const json = await res.json();
      if (json.success) {
        setSessionData(json.data);
        setError(null);
      } else {
        setError(json.error?.message || 'Failed to load session');
      }
    } catch {
      setError('Failed to load session');
    } finally {
      setLoading(false);
    }
  }, [id]);

  const fetchQR = useCallback(async () => {
    try {
      const res = await fetch(`/api/whatsapp/sessions/${id}/qr`);
      const json = await res.json();
      if (json.success && json.data?.qrCode) {
        setQrCode(json.data.qrCode);
      }
    } catch {
      // QR not ready yet
    }
  }, [id]);

  useEffect(() => {
    fetchSession();
    return () => {
      if (pollRef.current) clearTimeout(pollRef.current);
    };
  }, [fetchSession]);

  useEffect(() => {
    if (!sessionData) return;
    const status = sessionData.status as string;

    if (POLLING_STATES.includes(status)) {
      fetchQR();
      pollRef.current = setTimeout(fetchSession, 3000);
      return () => {
        if (pollRef.current) clearTimeout(pollRef.current);
      };
    }
  }, [sessionData, fetchSession, fetchQR]);

  const handleAction = async (action: string, endpoint: string, needsConfirm?: string) => {
    if (needsConfirm === 'KILL') {
      const confirmed = window.prompt('Type "KILL" to confirm force killing this session:');
      if (confirmed !== 'KILL') return;
    } else if (needsConfirm === 'delete') {
      if (!window.confirm('Delete this session permanently?')) return;
    }

    setActionLoading(action);
    try {
      const res = await fetch(endpoint, { method: 'POST' });
      const json = await res.json();
      if (!json.success) throw new Error(json.error?.message || 'Action failed');
      await fetchSession();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Action failed');
    } finally {
      setActionLoading(null);
    }
  };

  const handlePairingCode = async () => {
    if (!pairingPhone.trim()) return;
    setPairingLoading(true);
    setPairingResult(null);
    try {
      const res = await fetch(`/api/whatsapp/sessions/${id}/pairing-code`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phoneNumber: pairingPhone.trim() }),
      });
      const json = await res.json();
      if (json.success) {
        setPairingResult(json.data?.pairingCode || JSON.stringify(json.data));
      } else {
        setPairingResult(`Error: ${json.error?.message || 'Failed'}`);
      }
    } catch (err) {
      setPairingResult(`Error: ${err instanceof Error ? err.message : 'Failed'}`);
    } finally {
      setPairingLoading(false);
    }
  };

  if (loading) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', py: 8 }}>
        <CircularProgress />
      </Box>
    );
  }

  const status = (sessionData?.status as string) || '';
  const cfg = statusConfig[status] || null;

  return (
    <Box sx={{ maxWidth: 800 }}>
      <Stack direction="row" alignItems="center" spacing={1} mb={3}>
        <Button
          variant="text"
          startIcon={<ArrowLeft size={16} />}
          onClick={() => router.push('/whatsapp/sessions')}
        >
          Back
        </Button>
        <Typography variant="h6" fontWeight={600}>
          {String(sessionData?.name || 'Session')}
        </Typography>
      </Stack>

      {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}

      <Paper variant="outlined" sx={{ p: 3, mb: 3 }}>
        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={3} alignItems="flex-start">
          {/* QR / Status Display */}
          <Box
            sx={{
              width: 200, height: 200,
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              bgcolor: 'grey.50', borderRadius: 2, flexShrink: 0,
              border: '1px solid', borderColor: 'divider',
              position: 'relative',
            }}
          >
            {qrCode && POLLING_STATES.includes(status) ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={qrCode}
                alt="Scan with WhatsApp"
                style={{ width: '100%', height: '100%', objectFit: 'contain' }}
              />
            ) : status === 'READY' ? (
              <Stack alignItems="center" spacing={1}>
                <CheckCircle size={48} color="#22c55e" />
                <Typography variant="body2" fontWeight={600} color="success.main">Connected</Typography>
                {String(sessionData?.phone || '') && (
                  <Typography variant="caption" color="text.secondary">
                    {String(sessionData?.phone || '')}
                  </Typography>
                )}
              </Stack>
            ) : (
              <Stack alignItems="center" spacing={1}>
                <Smartphone size={48} color="#d1d5db" />
                <Typography variant="body2" color="text.disabled">
                  {(cfg?.label || status) as string}
                </Typography>
              </Stack>
            )}
          </Box>

          {/* Session Info */}
          <Box sx={{ flex: 1, width: '100%' }}>
            <Stack spacing={1.5}>
              <Stack direction="row" spacing={1} alignItems="center">
                <Typography variant="body2" color="text.secondary" sx={{ minWidth: 80 }}>Name:</Typography>
                <Typography variant="body2">{String(sessionData?.name || '')}</Typography>
              </Stack>
              <Stack direction="row" spacing={1} alignItems="center">
                <Typography variant="body2" color="text.secondary" sx={{ minWidth: 80 }}>Status:</Typography>
                {cfg ? (
                  <Chip
                    icon={POLLING_STATES.includes(status) ? <Loader2 size={14} /> : undefined}
                    label={cfg.label}
                    color={cfg.chipColor}
                    size="small"
                    variant="filled"
                  />
                ) : (
                  <Typography variant="body2" color="text.disabled">{status}</Typography>
                )}
              </Stack>
              <Stack direction="row" spacing={1} alignItems="center">
                <Typography variant="body2" color="text.secondary" sx={{ minWidth: 80 }}>Phone:</Typography>
                <Typography variant="body2">{String(sessionData?.phone || '\u2014')}</Typography>
              </Stack>
              {String(sessionData?.pushName || '') && (
                <Stack direction="row" spacing={1} alignItems="center">
                  <Typography variant="body2" color="text.secondary" sx={{ minWidth: 80 }}>Device:</Typography>
                  <Typography variant="body2">{String(sessionData?.pushName || '')}</Typography>
                </Stack>
              )}
              {String(sessionData?.lastActive || '') && (
                <Stack direction="row" spacing={1} alignItems="center">
                  <Typography variant="body2" color="text.secondary" sx={{ minWidth: 80 }}>Last Active:</Typography>
                  <Typography variant="body2">
                    {new Date(String(sessionData?.lastActive || '')).toLocaleString()}
                  </Typography>
                </Stack>
              )}
            </Stack>

            {/* Action Buttons */}
            <Stack direction="row" spacing={1.5} mt={3} flexWrap="wrap" useFlexGap>
              {status !== 'READY' && (
                <Button
                  variant="contained"
                  color="success"
                  startIcon={actionLoading === 'start' ? <CircularProgress size={16} /> : <Play size={16} />}
                  onClick={() => handleAction('start', `/api/whatsapp/sessions/${id}/start`)}
                  disabled={actionLoading === 'start'}
                >
                  Start
                </Button>
              )}
              {status === 'READY' && (
                <Button
                  variant="outlined"
                  color="warning"
                  startIcon={actionLoading === 'stop' ? <CircularProgress size={16} /> : <Square size={16} />}
                  onClick={() => handleAction('stop', `/api/whatsapp/sessions/${id}/stop`)}
                  disabled={actionLoading === 'stop'}
                >
                  Stop
                </Button>
              )}
              <Button
                variant="outlined"
                color="error"
                startIcon={actionLoading === 'forceKill' ? <CircularProgress size={16} /> : <Skull size={16} />}
                onClick={() => handleAction('forceKill', `/api/whatsapp/sessions/${id}/force-kill`, 'KILL')}
                disabled={actionLoading === 'forceKill'}
              >
                Force Kill
              </Button>
              <Button
                variant="outlined"
                color="error"
                startIcon={actionLoading === 'delete' ? <CircularProgress size={16} /> : <Trash2 size={16} />}
                onClick={() => handleAction('delete', `/api/whatsapp/sessions/${id}`, 'delete')}
                disabled={actionLoading === 'delete'}
                sx={{ ml: 'auto' }}
              >
                Delete
              </Button>
              <Button
                variant="text"
                startIcon={<RefreshCw size={16} />}
                onClick={fetchSession}
                disabled={loading}
              >
                Refresh
              </Button>
            </Stack>
          </Box>
        </Stack>
      </Paper>

      {/* Pairing Code Section */}
      {status === 'PAIRING_CODE_READY' && (
        <Paper variant="outlined" sx={{ p: 3, mb: 3 }}>
          <Stack spacing={2}>
            <Stack direction="row" alignItems="center" spacing={1}>
              <Link size={20} />
              <Typography variant="subtitle1" fontWeight={600}>Pairing Code</Typography>
            </Stack>
            <Stack direction="row" spacing={2} alignItems="flex-start">
              <TextField
                label="Phone Number"
                value={pairingPhone}
                onChange={(e) => setPairingPhone(e.target.value)}
                placeholder="212600000000"
                size="small"
                sx={{ flex: 1 }}
                disabled={pairingLoading}
              />
              <Button
                variant="contained"
                onClick={handlePairingCode}
                disabled={pairingLoading || !pairingPhone.trim()}
                startIcon={pairingLoading ? <CircularProgress size={16} /> : undefined}
              >
                {pairingLoading ? 'Requesting...' : 'Get Code'}
              </Button>
            </Stack>
            {pairingResult && (
              <Alert severity={pairingResult.startsWith('Error') ? 'error' : 'success'}>
                {pairingResult}
              </Alert>
            )}
          </Stack>
        </Paper>
      )}
    </Box>
  );
}
