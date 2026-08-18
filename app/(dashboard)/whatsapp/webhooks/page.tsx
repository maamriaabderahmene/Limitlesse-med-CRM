'use client';

import { useState, useEffect, useCallback } from 'react';
import {
  Box, Typography, Paper, Stack, TextField, CircularProgress, Chip, IconButton,
  Table, TableBody, TableCell, TableContainer, TableHead, TableRow,
  TablePagination, Button, Tooltip, Dialog, DialogTitle, DialogContent,
  DialogActions, Alert, FormControl, FormLabel, FormGroup, FormControlLabel,
  Checkbox, Tab, Tabs,
} from '@mui/material';
import {
  Webhook, Plus, Trash2, TestTube, Copy, CheckCircle,
  XCircle, AlertTriangle, Eye, EyeOff,
} from 'lucide-react';
import { useAgentSession } from '@/hooks/useAgentSession';

interface WebhookEntry {
  _id: string;
  openwaId: string;
  sessionId: { _id: string; name: string; phoneNumber: string; status: string } | string;
  url: string;
  events: string[];
  status: string;
  lastTriggered: string | null;
  lastFailedCode: string | null;
  failCount: number;
  createdAt: string;
}

interface DeliveryFailure {
  _id: string;
  webhookId: { _id: string; url: string } | string;
  sessionId: { _id: string; name: string } | string;
  eventType: string;
  retryCount: number;
  lastAttemptAt: string | null;
  resolved: boolean;
  createdAt: string;
}

const WEBHOOK_EVENTS = [
  'message.received',
  'message.sent',
  'message.ack',
  'message.reaction',
  'message.failed',
  'session.status',
  'session.connected',
  'session.disconnected',
  'session.qr_generated',
  'presence.update',
];

export default function WebhooksPage() {
  const session = useAgentSession();
  const [tab, setTab] = useState(0);
  const [webhooks, setWebhooks] = useState<WebhookEntry[]>([]);
  const [failures, setFailures] = useState<DeliveryFailure[]>([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(20);
  const [total, setTotal] = useState(0);
  const [createOpen, setCreateOpen] = useState(false);
  const [createUrl, setCreateUrl] = useState('');
  const [createEvents, setCreateEvents] = useState<string[]>(['message.received']);
  const [createSecret, setCreateSecret] = useState('');
  const [createLoading, setCreateLoading] = useState(false);
  const [error, setError] = useState('');
  const [testLoading, setTestLoading] = useState<string | null>(null);
  const [testResult, setTestResult] = useState<{ webhookId: string; success: boolean; message?: string } | null>(null);
  const [showSecret, setShowSecret] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({
        page: String(page + 1),
        limit: String(rowsPerPage),
      });
      const res = await fetch(`/api/whatsapp/webhooks?${params}`);
      const json = await res.json();
      if (json.success) {
        setWebhooks(json.data || []);
        setTotal(json.meta?.total || 0);
      }
    } catch {
      console.error('Failed to load webhooks');
    }
    setLoading(false);
  }, [page, rowsPerPage]);

  const loadFailures = useCallback(async () => {
    try {
      const params = new URLSearchParams({ page: '1', limit: '50' });
      const res = await fetch(`/api/whatsapp/webhooks/delivery-failures?${params}`);
      const json = await res.json();
      if (json.success) setFailures(json.data || []);
    } catch {
      console.error('Failed to load delivery failures');
    }
  }, []);

  useEffect(() => {
    if (session.hasSession) {
      load();
      if (tab === 1) loadFailures();
    } else {
      setLoading(false);
    }
  }, [session.hasSession, load, loadFailures, tab]);

  const handleTabChange = (_: unknown, newTab: number) => {
    setTab(newTab);
    if (newTab === 1) loadFailures();
  };

  const generateSecret = () => {
    const chars = 'abcdefghijklmnopqrstuvwxyz0123456789';
    let result = 'whsec_';
    for (let i = 0; i < 32; i++) result += chars.charAt(Math.floor(Math.random() * chars.length));
    setCreateSecret(result);
  };

  const toggleEvent = (event: string) => {
    setCreateEvents((prev) =>
      prev.includes(event) ? prev.filter((e) => e !== event) : [...prev, event]
    );
  };

  const handleCreate = async () => {
    if (!createUrl || createEvents.length === 0) {
      setError('URL and at least one event are required');
      return;
    }
    setCreateLoading(true);
    setError('');
    try {
      const res = await fetch(`/api/whatsapp/webhooks`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          url: createUrl,
          events: createEvents,
          secret: createSecret || undefined,
        }),
      });
      const json = await res.json();
      if (json.success) {
        setCreateOpen(false);
        setCreateUrl('');
        setCreateEvents(['message.received']);
        setCreateSecret('');
        await load();
      } else {
        setError(json.error?.message || 'Failed to create webhook');
      }
    } catch {
      setError('Failed to create webhook');
    }
    setCreateLoading(false);
  };

  const handleDelete = async (webhook: WebhookEntry) => {
    if (!confirm('Delete this webhook?')) return;
    try {
      const sessionId = typeof webhook.sessionId === 'object' ? webhook.sessionId._id : webhook.sessionId;
      await fetch(`/api/whatsapp/webhooks/sessions/${sessionId}/${webhook._id}`, { method: 'DELETE' });
      await load();
    } catch {
      console.error('Failed to delete webhook');
    }
  };

  const handleTest = async (webhook: WebhookEntry) => {
    setTestLoading(webhook._id);
    setTestResult(null);
    try {
      const sessionId = typeof webhook.sessionId === 'object' ? webhook.sessionId._id : webhook.sessionId;
      const res = await fetch(`/api/whatsapp/webhooks/sessions/${sessionId}/${webhook._id}/test`, { method: 'POST' });
      const json = await res.json();
      setTestResult({ webhookId: webhook._id, success: json.success, message: json.data?.message || json.error?.message });
    } catch {
      setTestResult({ webhookId: webhook._id, success: false, message: 'Request failed' });
    }
    setTestLoading(null);
  };

  const getSessionName = (s: { _id: string; name: string; phoneNumber: string; status: string } | string): string => {
    if (typeof s === 'object') return s.name || s.phoneNumber || s._id;
    return s;
  };

  return (
    <Box sx={{ p: 3, maxWidth: 1000 }}>
      <Stack direction="row" alignItems="center" justifyContent="space-between" mb={3}>
        <Stack direction="row" alignItems="center" spacing={1.5}>
          <Webhook size={28} />
          <Typography variant="h5" fontWeight={700}>Webhooks</Typography>
        </Stack>
        <Button variant="contained" startIcon={<Plus size={16} />} onClick={() => setCreateOpen(true)}>
          Create Webhook
        </Button>
      </Stack>

      <Tabs value={tab} onChange={handleTabChange} sx={{ mb: 2 }}>
        <Tab label={`Webhooks (${webhooks.length})`} />
        <Tab label={`Delivery Failures (${failures.length})`} />
      </Tabs>

      {tab === 0 && (
        <>
          {loading ? (
            <Box sx={{ display: 'flex', justifyContent: 'center', py: 8 }}><CircularProgress /></Box>
          ) : !session.hasSession ? (
            <Paper sx={{ p: 4, textAlign: 'center' }} variant="outlined">
              <Webhook size={48} style={{ color: '#d1d5db', marginBottom: 8 }} />
              <Typography color="text.secondary">Connect WhatsApp to manage webhooks</Typography>
            </Paper>
          ) : (
            <Paper variant="outlined">
              <TableContainer>
                <Table size="small">
                  <TableHead>
                    <TableRow>
                      <TableCell>URL</TableCell>
                      <TableCell>Session</TableCell>
                      <TableCell>Events</TableCell>
                      <TableCell>Status</TableCell>
                      <TableCell>Last Triggered</TableCell>
                      <TableCell align="right">Actions</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {webhooks.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={6} align="center" sx={{ py: 4 }}>
                          <Typography color="text.secondary">No webhooks configured</Typography>
                        </TableCell>
                      </TableRow>
                    ) : (
                      webhooks.map((wh) => (
                        <TableRow key={wh._id} hover>
                          <TableCell>
                            <Typography variant="body2" sx={{ maxWidth: 250, overflow: 'hidden', textOverflow: 'ellipsis', fontFamily: 'monospace', fontSize: 13 }}>
                              {wh.url}
                            </Typography>
                          </TableCell>
                          <TableCell>
                            <Typography variant="caption">{getSessionName(wh.sessionId)}</Typography>
                          </TableCell>
                          <TableCell>
                            <Stack direction="row" spacing={0.5} flexWrap="wrap" useFlexGap>
                              {wh.events.slice(0, 3).map((ev) => (
                                <Chip key={ev} label={ev} size="small" variant="outlined" sx={{ fontSize: 11 }} />
                              ))}
                              {wh.events.length > 3 && (
                                <Chip label={`+${wh.events.length - 3}`} size="small" color="info" variant="outlined" sx={{ fontSize: 11 }} />
                              )}
                            </Stack>
                          </TableCell>
                          <TableCell>
                            <Chip
                              icon={wh.status === 'active' ? <CheckCircle size={12} /> : <XCircle size={12} />}
                              label={wh.status}
                              size="small"
                              color={wh.status === 'active' ? 'success' : 'default'}
                            />
                          </TableCell>
                          <TableCell>
                            <Typography variant="caption" color="text.secondary">
                              {wh.lastTriggered ? new Date(wh.lastTriggered).toLocaleString() : 'Never'}
                            </Typography>
                            {wh.failCount > 0 && (
                              <Chip
                                icon={<AlertTriangle size={12} />}
                                label={`${wh.failCount} failures`}
                                size="small"
                                color="warning"
                                variant="outlined"
                                sx={{ ml: 0.5, fontSize: 11 }}
                              />
                            )}
                          </TableCell>
                          <TableCell align="right">
                            <Stack direction="row" spacing={0.5} justifyContent="flex-end">
                              <Tooltip title="Test webhook">
                                <IconButton
                                  size="small"
                                  onClick={() => handleTest(wh)}
                                  disabled={testLoading === wh._id}
                                >
                                  {testLoading === wh._id ? <CircularProgress size={14} /> : <TestTube size={14} />}
                                </IconButton>
                              </Tooltip>
                              <Tooltip title="Delete webhook">
                                <IconButton size="small" color="error" onClick={() => handleDelete(wh)}>
                                  <Trash2 size={14} />
                                </IconButton>
                              </Tooltip>
                            </Stack>
                            {testResult?.webhookId === wh._id && (
                              <Chip
                                icon={testResult.success ? <CheckCircle size={12} /> : <XCircle size={12} />}
                                label={testResult.success ? 'Sent' : 'Failed'}
                                size="small"
                                color={testResult.success ? 'success' : 'error'}
                                sx={{ mt: 0.5, fontSize: 11 }}
                              />
                            )}
                          </TableCell>
                        </TableRow>
                      ))
                    )}
                  </TableBody>
                </Table>
              </TableContainer>
              <TablePagination
                component="div"
                count={total}
                page={page}
                onPageChange={(_, p) => setPage(p)}
                rowsPerPage={rowsPerPage}
                onRowsPerPageChange={(e) => { setRowsPerPage(parseInt(e.target.value, 10)); setPage(0); }}
              />
            </Paper>
          )}
        </>
      )}

      {tab === 1 && (
        <Paper variant="outlined">
          <TableContainer>
            <Table size="small">
              <TableHead>
                <TableRow>
                  <TableCell>Webhook</TableCell>
                  <TableCell>Event Type</TableCell>
                  <TableCell>Retries</TableCell>
                  <TableCell>Last Attempt</TableCell>
                  <TableCell>Status</TableCell>
                  <TableCell>Created</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {failures.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={6} align="center" sx={{ py: 4 }}>
                      <Typography color="text.secondary">No delivery failures</Typography>
                    </TableCell>
                  </TableRow>
                ) : (
                  failures.map((f) => (
                    <TableRow key={f._id} hover>
                      <TableCell>
                        <Typography variant="body2" sx={{ maxWidth: 200, overflow: 'hidden', textOverflow: 'ellipsis', fontSize: 13 }}>
                          {typeof f.webhookId === 'object' ? f.webhookId.url : f.webhookId}
                        </Typography>
                      </TableCell>
                      <TableCell>
                        <Chip label={f.eventType} size="small" variant="outlined" />
                      </TableCell>
                      <TableCell>
                        <Chip label={String(f.retryCount)} size="small" color={f.retryCount > 2 ? 'error' : 'warning'} variant="outlined" />
                      </TableCell>
                      <TableCell>
                        <Typography variant="caption" color="text.secondary">
                          {f.lastAttemptAt ? new Date(f.lastAttemptAt).toLocaleString() : '—'}
                        </Typography>
                      </TableCell>
                      <TableCell>
                        <Chip
                          icon={f.resolved ? <CheckCircle size={12} /> : <AlertTriangle size={12} />}
                          label={f.resolved ? 'Resolved' : 'Pending'}
                          size="small"
                          color={f.resolved ? 'success' : 'warning'}
                        />
                      </TableCell>
                      <TableCell>
                        <Typography variant="caption" color="text.secondary">
                          {new Date(f.createdAt).toLocaleDateString()}
                        </Typography>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </TableContainer>
        </Paper>
      )}

      <Dialog open={createOpen} onClose={() => setCreateOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle>Create Webhook</DialogTitle>
        <DialogContent>
          <Stack spacing={2} mt={1}>
            <TextField
              label="Webhook URL"
              fullWidth
              size="small"
              placeholder="https://example.com/webhook"
              value={createUrl}
              onChange={(e) => setCreateUrl(e.target.value)}
            />
            <FormControl component="fieldset" variant="standard">
              <FormLabel component="legend" sx={{ fontSize: 14, mb: 1 }}>Events</FormLabel>
              <FormGroup>
                <Stack direction="row" flexWrap="wrap" useFlexGap spacing={0}>
                  {WEBHOOK_EVENTS.map((event) => (
                    <FormControlLabel
                      key={event}
                      control={
                        <Checkbox
                          size="small"
                          checked={createEvents.includes(event)}
                          onChange={() => toggleEvent(event)}
                        />
                      }
                      label={<Typography variant="body2">{event}</Typography>}
                      sx={{ width: '50%', m: 0 }}
                    />
                  ))}
                </Stack>
              </FormGroup>
            </FormControl>
            <Stack direction="row" spacing={1} alignItems="center">
              <TextField
                label="Secret"
                fullWidth
                size="small"
                value={createSecret}
                onChange={(e) => setCreateSecret(e.target.value)}
                type={showSecret ? 'text' : 'password'}
                placeholder="Leave empty to auto-generate"
              />
              <Tooltip title={showSecret ? 'Hide secret' : 'Show secret'}>
                <IconButton size="small" onClick={() => setShowSecret(!showSecret)}>
                  {showSecret ? <EyeOff size={16} /> : <Eye size={16} />}
                </IconButton>
              </Tooltip>
              <Button size="small" variant="outlined" onClick={generateSecret} startIcon={<Copy size={14} />}>
                Generate
              </Button>
            </Stack>
            {error && <Alert severity="error" sx={{ fontSize: 14 }}>{error}</Alert>}
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setCreateOpen(false)}>Cancel</Button>
          <Button variant="contained" onClick={handleCreate} disabled={createLoading}>
            {createLoading ? <CircularProgress size={16} /> : 'Create'}
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
