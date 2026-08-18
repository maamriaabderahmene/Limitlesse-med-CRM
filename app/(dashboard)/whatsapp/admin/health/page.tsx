'use client';

import { useState, useEffect, useCallback } from 'react';
import {
  Box, Typography, Paper, Stack, Grid, Card, CardContent, Chip, Alert, IconButton,
} from '@mui/material';
import { Heart, Activity, CheckCircle, XCircle, AlertTriangle, RefreshCw } from 'lucide-react';

export default function HealthPage() {
  const [health, setHealth] = useState<any>(null);
  const [liveness, setLiveness] = useState<any>(null);
  const [readiness, setReadiness] = useState<any>(null);
  const [error, setError] = useState('');

  const loadData = useCallback(async () => {
    try {
      const [hRes, lRes, rRes] = await Promise.all([
        fetch('/api/whatsapp/health'),
        fetch('/api/whatsapp/health/live'),
        fetch('/api/whatsapp/health/ready'),
      ]);
      const hJson = await hRes.json();
      const lJson = await lRes.json();
      const rJson = await rRes.json();

      if (hJson.success) setHealth(hJson.data);
      if (lJson.success) setLiveness(lJson.data);
      if (rJson.success) setReadiness(rJson.data);
    } catch {
      setError('Failed to load health data');
    }
  }, []);

  useEffect(() => { loadData(); }, [loadData]);

  const isHealthy = (data: any) => {
    if (!data) return 'unknown';
    if (data.status === 'healthy' || data.status === 'ok' || data.status === 'pass' || data.healthy === true) return 'healthy';
    if (data.status === 'unhealthy' || data.status === 'error' || data.healthy === false) return 'unhealthy';
    return 'unknown';
  };

  const HealthCard = ({ title, data, icon }: { title: string; data: any; icon: React.ReactNode }) => {
    const status = isHealthy(data);
    return (
      <Card variant="outlined" sx={{ height: '100%' }}>
        <CardContent>
          <Stack direction="row" justifyContent="space-between" alignItems="center" mb={2}>
            <Typography variant="h6">{title}</Typography>
            {icon}
          </Stack>
          <Stack direction="row" spacing={1} alignItems="center" mb={2}>
            {status === 'healthy' ? <CheckCircle size={24} color="#22c55e" /> : status === 'unhealthy' ? <XCircle size={24} color="#ef4444" /> : <AlertTriangle size={24} color="#f59e0b" />}
            <Chip
              label={status.toUpperCase()}
              color={status === 'healthy' ? 'success' : status === 'unhealthy' ? 'error' : 'warning'}
              size="small"
            />
          </Stack>
          {data?.uptime && (
            <Typography variant="body2" color="text.secondary">Uptime: {data.uptime}</Typography>
          )}
          {data?.version && (
            <Typography variant="body2" color="text.secondary">Version: {data.version}</Typography>
          )}
          {data?.timestamp && (
            <Typography variant="caption" color="text.disabled">Last check: {new Date(data.timestamp).toLocaleString()}</Typography>
          )}
        </CardContent>
      </Card>
    );
  };

  return (
    <Box sx={{ p: 3, maxWidth: 1000 }}>
      <Stack direction="row" justifyContent="space-between" alignItems="center" mb={3}>
        <Stack direction="row" alignItems="center" spacing={1.5}>
          <Heart size={28} />
          <Typography variant="h5" fontWeight={700}>Health Dashboard</Typography>
        </Stack>
        <IconButton onClick={loadData}><RefreshCw size={18} /></IconButton>
      </Stack>

      {error && <Alert severity="error" sx={{ mb: 2 }} onClose={() => setError('')}>{error}</Alert>}

      <Grid container spacing={3} mb={3}>
        <Grid size={{ xs: 12, md: 4 }}>
          <HealthCard title="Health Check" data={health} icon={<Heart size={24} />} />
        </Grid>
        <Grid size={{ xs: 12, md: 4 }}>
          <HealthCard title="Liveness Probe" data={liveness} icon={<Activity size={24} />} />
        </Grid>
        <Grid size={{ xs: 12, md: 4 }}>
          <HealthCard title="Readiness Probe" data={readiness} icon={<CheckCircle size={24} />} />
        </Grid>
      </Grid>

      {health && (
        <Paper sx={{ p: 2 }} variant="outlined">
          <Typography variant="subtitle2" fontWeight={600} mb={2}>Health Details</Typography>
          <pre style={{ fontSize: 13, fontFamily: 'monospace', whiteSpace: 'pre-wrap', maxHeight: 500, overflow: 'auto' }}>{JSON.stringify(health, null, 2)}</pre>
        </Paper>
      )}

      {health?.checks && Array.isArray(health.checks) && (
        <Paper sx={{ p: 2, mt: 2 }} variant="outlined">
          <Typography variant="subtitle2" fontWeight={600} mb={2}>Individual Checks</Typography>
          <Stack spacing={1.5}>
            {health.checks.map((check: any, i: number) => (
              <Stack key={i} direction="row" justifyContent="space-between" alignItems="center">
                <Stack direction="row" spacing={1} alignItems="center">
                  {check.status === 'pass' || check.healthy ? <CheckCircle size={16} color="#22c55e" /> : check.status === 'fail' ? <XCircle size={16} color="#ef4444" /> : <AlertTriangle size={16} color="#f59e0b" />}
                  <Typography variant="body2">{check.name || check.component || `Check ${i + 1}`}</Typography>
                </Stack>
                <Stack direction="row" spacing={1} alignItems="center">
                  {check.metric !== undefined && (
                    <Typography variant="caption" color="text.secondary">{check.metric}</Typography>
                  )}
                  <Chip label={check.status || (check.healthy ? 'pass' : 'fail')} size="small" color={check.status === 'pass' || check.healthy ? 'success' : 'error'} />
                </Stack>
              </Stack>
            ))}
          </Stack>
        </Paper>
      )}

      <Grid container spacing={3} mt={1}>
        <Grid size={{ xs: 12, md: 6 }}>
          <Paper sx={{ p: 2 }} variant="outlined">
            <Typography variant="subtitle2" fontWeight={600} mb={2}>Liveness Details</Typography>
            <pre style={{ fontSize: 13, fontFamily: 'monospace', whiteSpace: 'pre-wrap', maxHeight: 300, overflow: 'auto' }}>{JSON.stringify(liveness, null, 2)}</pre>
          </Paper>
        </Grid>
        <Grid size={{ xs: 12, md: 6 }}>
          <Paper sx={{ p: 2 }} variant="outlined">
            <Typography variant="subtitle2" fontWeight={600} mb={2}>Readiness Details</Typography>
            <pre style={{ fontSize: 13, fontFamily: 'monospace', whiteSpace: 'pre-wrap', maxHeight: 300, overflow: 'auto' }}>{JSON.stringify(readiness, null, 2)}</pre>
          </Paper>
        </Grid>
      </Grid>
    </Box>
  );
}
