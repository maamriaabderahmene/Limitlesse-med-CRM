'use client';

import { Box, Typography, Button, Paper, Stack, Chip, CircularProgress, Alert } from '@mui/material';
import { Smartphone, Play, Square, Trash2, RefreshCw, CheckCircle, Loader2 } from 'lucide-react';
import { useAgentSession } from '@/hooks/useAgentSession';
import { useTranslation } from 'react-i18next';

const statusConfig: Record<string, { label: string; color: string; chipColor: 'default' | 'warning' | 'success' | 'error' }> = {
  stopped: { label: 'Stopped', color: '#6b7280', chipColor: 'default' },
  starting: { label: 'Starting...', color: '#eab308', chipColor: 'warning' },
  connected: { label: 'Connected', color: '#22c55e', chipColor: 'success' },
  disconnected: { label: 'Disconnected', color: '#ef4444', chipColor: 'error' },
  error: { label: 'Error', color: '#dc2626', chipColor: 'error' },
};

export default function SignInPage() {
  const session = useAgentSession();
  const { t } = useTranslation();

  const displayStatus = session.status || 'no_session';
  const displayPhone = session.phoneNumber || '—';
  const displayName = session.name || '—';
  const current = session.status ? statusConfig[session.status] : null;

  return (
    <Box sx={{ p: 3, maxWidth: 800 }}>
      <Stack direction="row" alignItems="center" spacing={1.5} mb={3}>
        <Smartphone size={28} />
        <Typography variant="h5" fontWeight={700}>{t('whatsapp.session')}</Typography>
      </Stack>

      <Paper sx={{ p: 3, mb: 3 }} variant="outlined">
        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={3} alignItems="flex-start">
          {/* QR / Status Display */}
          <Box
            sx={{
              width: 200,
              height: 200,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              bgcolor: 'grey.50',
              borderRadius: 2,
              flexShrink: 0,
              border: '1px solid',
              borderColor: 'divider',
              position: 'relative',
            }}
          >
            {session.isStarting && session.qrCode ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={session.qrCode}
                alt="Scan with WhatsApp"
                style={{ width: '100%', height: '100%', objectFit: 'contain' }}
              />
            ) : session.isConnected ? (
              <Stack alignItems="center" spacing={1}>
                <CheckCircle size={48} color="#22c55e" />
                <Typography variant="body2" fontWeight={600} color="success.main">
                  {t('whatsapp.connected')}
                </Typography>
                {displayPhone !== '—' && (
                  <Typography variant="caption" color="text.secondary">
                    {displayPhone}
                  </Typography>
                )}
              </Stack>
            ) : session.isStarting && !session.qrCode ? (
              <Stack alignItems="center" spacing={1}>
                <Loader2 size={48} className="animate-spin" color="#eab308" />
                <Typography variant="body2" fontWeight={500} color="warning.main">
                  {t('whatsapp.starting')}
                </Typography>
              </Stack>
            ) : (
              <Stack alignItems="center" spacing={1}>
                <Smartphone size={48} color="#d1d5db" />
                <Typography variant="body2" color="text.disabled">
                  {displayStatus === 'no_session' ? t('whatsapp.noSession') : displayStatus}
                </Typography>
              </Stack>
            )}
          </Box>

          {/* Session Info */}
          <Box sx={{ flex: 1, width: '100%' }}>
            <Stack spacing={1.5}>
              <Stack direction="row" spacing={1} alignItems="center">
                <Typography variant="body2" color="text.secondary" sx={{ minWidth: 80 }}>
                  {t('whatsapp.name')}:
                </Typography>
                <Typography variant="body2">{displayName}</Typography>
              </Stack>
              <Stack direction="row" spacing={1} alignItems="center">
                <Typography variant="body2" color="text.secondary" sx={{ minWidth: 80 }}>
                  {t('common.status')}:
                </Typography>
                {current ? (
                  <Chip
                    icon={session.isStarting ? <Loader2 size={14} /> : undefined}
                    label={current.label}
                    color={current.chipColor}
                    size="small"
                    variant="filled"
                  />
                ) : (
                  <Typography variant="body2" color="text.disabled">
                    {t('whatsapp.noSession')}
                  </Typography>
                )}
              </Stack>
              <Stack direction="row" spacing={1} alignItems="center">
                <Typography variant="body2" color="text.secondary" sx={{ minWidth: 80 }}>
                  {t('whatsapp.phone')}:
                </Typography>
                <Typography variant="body2">{displayPhone}</Typography>
              </Stack>
              {session.pushName && (
                <Stack direction="row" spacing={1} alignItems="center">
                  <Typography variant="body2" color="text.secondary" sx={{ minWidth: 80 }}>
                    Device:
                  </Typography>
                  <Typography variant="body2">{session.pushName}</Typography>
                </Stack>
              )}
            </Stack>

            {/* Action Buttons */}
            <Stack direction="row" spacing={1.5} mt={3} flexWrap="wrap" useFlexGap>
              {session.isConnected ? (
                <Button
                  variant="outlined"
                  color="warning"
                  startIcon={<Square size={16} />}
                  onClick={session.pause}
                  disabled={session.loading}
                >
                  {t('whatsapp.pauseSession')}
                </Button>
              ) : (
                <Button
                  variant="contained"
                  color="success"
                  startIcon={session.loading ? <CircularProgress size={16} /> : <Play size={16} />}
                  onClick={session.start}
                  disabled={session.loading}
                >
                  {t('whatsapp.startSession')}
                </Button>
              )}

              <Button
                variant="outlined"
                color="error"
                startIcon={<Trash2 size={16} />}
                onClick={() => { if (confirm(t('whatsapp.confirmDelete'))) session.delete(); }}
                disabled={session.loading || !session.hasSession}
              >
                {t('whatsapp.deleteSession')}
              </Button>

              <Button
                variant="text"
                startIcon={<RefreshCw size={16} />}
                onClick={() => session.refresh(false)}
                disabled={session.loading}
              >
                {t('whatsapp.refresh')}
              </Button>

              {session.error && (
                <Button
                  variant="contained"
                  color="primary"
                  startIcon={session.loading ? <CircularProgress size={16} /> : <Play size={16} />}
                  onClick={session.start}
                  disabled={session.loading}
                >
                  {t('whatsapp.retry')}
                </Button>
              )}
            </Stack>

            {session.error && (
              <Alert severity="error" sx={{ mt: 2 }}>
                {session.error}
              </Alert>
            )}
          </Box>
        </Stack>
      </Paper>

      {/* How to Connect */}
      <Paper sx={{ p: 3 }} variant="outlined">
        <Typography variant="subtitle1" fontWeight={600} mb={1}>
          {t('whatsapp.howToConnect')}
        </Typography>
        <Box component="ol" sx={{ pl: 2, '& li': { mb: 1, color: 'text.secondary' } }}>
          <li>{t('whatsapp.step1')}</li>
          <li>{t('whatsapp.step2')}</li>
          <li>{t('whatsapp.step3')}</li>
          <li>{t('whatsapp.step4')}</li>
        </Box>
      </Paper>
    </Box>
  );
}
