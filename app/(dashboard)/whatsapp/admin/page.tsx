'use client';

import { useState, useEffect, useCallback } from 'react';
import { Box, Typography, Tabs, Tab, Card, CardContent, Grid, Chip, Alert, Stack, Button } from '@mui/material';
import { Activity, Shield, Key, Settings, FileText, ArrowRight } from 'lucide-react';

const TABS = [
  { label: 'Overview', icon: Activity },
  { label: 'Audit Log', icon: FileText },
  { label: 'API Keys', icon: Key },
  { label: 'Settings', icon: Settings },
  { label: 'Health', icon: Shield },
] as const;

type TabId = typeof TABS[number]['label'];

export default function AdminDashboardPage() {
  const [tab, setTab] = useState<TabId>('Overview');
  const [overview, setOverview] = useState<any>(null);
  const [health, setHealth] = useState<any>(null);
  const [audit, setAudit] = useState<any[]>([]);
  const [error, setError] = useState('');

  const loadAll = useCallback(async () => {
    setError('');
    try {
      const [overviewRes, healthRes, auditRes] = await Promise.all([
        fetch('/api/whatsapp/stats/overview'),
        fetch('/api/whatsapp/health'),
        fetch('/api/whatsapp/audit?limit=10'),
      ]);
      const overviewJson = await overviewRes.json();
      const healthJson = await healthRes.json();
      const auditJson = await auditRes.json();

      if (overviewJson.success) setOverview(overviewJson.data);
      else setError('Failed to load overview');

      if (healthJson.success) setHealth(healthJson.data);
      else setError('Failed to load health');

      if (auditJson.success) setAudit(Array.isArray(auditJson.data) ? auditJson.data : []);
      else setError('Failed to load audit log');
    } catch {
      setError('Failed to load dashboard data');
    }
  }, []);

  useEffect(() => { loadAll(); }, [loadAll]);

  const statsCards = [
    { label: 'Messages', value: overview?.messages?.total ?? overview?.totalMessages ?? '—' },
    { label: 'Sessions', value: overview?.sessions?.total ?? overview?.totalSessions ?? '—' },
    { label: 'Health', value: health?.status ?? '—', color: health?.status === 'ok' ? 'success' : health?.status === 'degraded' ? 'warning' : 'default' },
  ];

  return (
    <Box sx={{ p: 3, maxWidth: 1200 }}>
      <Stack direction="row" alignItems="center" spacing={1.5} mb={3}>
        <Shield size={28} />
        <Typography variant="h5" fontWeight={700}>Admin Dashboard</Typography>
      </Stack>

      {error && <Alert severity="error" sx={{ mb: 2 }} onClose={() => setError('')}>{error}</Alert>}

      <Tabs value={tab} onChange={(_, v) => setTab(v)} sx={{ mb: 3 }}>
        {TABS.map((t) => (
          <Tab key={t.label} label={t.label} value={t.label} />
        ))}
      </Tabs>

      {tab === 'Overview' && (
        <Grid container spacing={2}>
          {statsCards.map((item) => (
            <Grid size={{ xs: 12, sm: 6, md: 4 }} key={item.label}>
              <Card variant="outlined">
                <CardContent>
                  <Typography variant="caption" color="text.secondary">{item.label}</Typography>
                  {'color' in item && item.color ? (
                    <Chip label={String(item.value)} size="small" color={item.color as any} sx={{ mt: 0.5 }} />
                  ) : (
                    <Typography variant="h6">{String(item.value)}</Typography>
                  )}
                </CardContent>
              </Card>
            </Grid>
          ))}
          <Grid size={{ xs: 12 }}>
            <Card variant="outlined">
              <CardContent>
                <Typography variant="subtitle2" fontWeight={600} mb={1}>Raw Data</Typography>
                <Box component="pre" sx={{ fontSize: 13, whiteSpace: 'pre-wrap', maxHeight: 400, overflow: 'auto' }}>
                  {JSON.stringify(overview, null, 2)}
                </Box>
              </CardContent>
            </Card>
          </Grid>
        </Grid>
      )}

      {tab === 'Audit Log' && (
        <Stack spacing={1}>
          {audit.length === 0 && <Typography color="text.secondary">No audit logs found.</Typography>}
          {audit.map((log: any, idx: number) => (
            <Card key={idx} variant="outlined">
              <CardContent>
                <Stack direction="row" justifyContent="space-between" alignItems="center">
                  <Typography variant="body2" fontWeight={600}>{log.action || log.event || 'Event'}</Typography>
                  <Chip label={log.resourceType || log.resource || 'unknown'} size="small" variant="outlined" />
                </Stack>
                <Typography variant="caption" color="text.secondary">
                  {log.createdAt ? new Date(log.createdAt).toLocaleString() : ''}
                </Typography>
              </CardContent>
            </Card>
          ))}
          <Button href="/whatsapp/admin/audit" size="small" endIcon={<ArrowRight size={14} />}>View full audit log</Button>
        </Stack>
      )}

      {tab === 'API Keys' && (
        <Stack spacing={2}>
          <Typography variant="body2" color="text.secondary">
            Manage API keys for external integrations. Admin access required.
          </Typography>
          <Button href="/whatsapp/admin/api-keys" variant="contained" endIcon={<ArrowRight size={14} />}>Manage API Keys</Button>
        </Stack>
      )}

      {tab === 'Settings' && (
        <Stack spacing={2}>
          <Typography variant="body2" color="text.secondary">
            Configure WhatsApp module default settings.
          </Typography>
          <Button href="/whatsapp/admin/infra" variant="contained" endIcon={<ArrowRight size={14} />}>Open Settings (Infra)</Button>
        </Stack>
      )}

      {tab === 'Health' && (
        <Stack spacing={2}>
          {health ? (
            <>
              <Card variant="outlined">
                <CardContent>
                  <Stack direction="row" justifyContent="space-between" alignItems="center">
                    <Typography variant="subtitle2" fontWeight={600}>Overall Status</Typography>
                    <Chip
                      label={health.status || health.state || 'unknown'}
                      color={(health.status === 'ok' || health.state === 'running' || health.state === 'ok') ? 'success' : 'warning'}
                    />
                  </Stack>
                </CardContent>
              </Card>
              <Card variant="outlined">
                <CardContent>
                  <Typography variant="subtitle2" fontWeight={600} mb={1}>Services</Typography>
                  <Box component="pre" sx={{ fontSize: 13, whiteSpace: 'pre-wrap' }}>
                    {JSON.stringify(health.services || health, null, 2)}
                  </Box>
                </CardContent>
              </Card>
            </>
          ) : (
            <Typography color="text.secondary">Loading health data...</Typography>
          )}
        </Stack>
      )}
    </Box>
  );
}
