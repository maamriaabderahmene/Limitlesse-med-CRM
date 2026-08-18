'use client';

import { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import {
  Box, Typography, Paper, Stack, Chip, Button, CircularProgress, LinearProgress,
  Table, TableBody, TableCell, TableContainer, TableHead, TableRow, IconButton, Tooltip,
} from '@mui/material';
import { Plus, Send, XCircle, CheckCircle, Clock, AlertCircle, BarChart3 } from 'lucide-react';
import { useAgentSession } from '@/hooks/useAgentSession';

interface Campaign {
  batchId: string;
  status: 'pending' | 'in_progress' | 'completed' | 'failed' | 'cancelled';
  totalRecipients: number;
  sent: number;
  failed: number;
  templateName: string | null;
  createdAt: string;
  completedAt: string | null;
}

function formatDate(iso: string | null): string {
  if (!iso) return '-';
  return new Date(iso).toLocaleDateString([], { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
}

function statusChip(status: string) {
  const config: Record<string, { label: string; color: 'info' | 'primary' | 'success' | 'error' | 'warning'; icon: React.ReactNode }> = {
    pending: { label: 'Pending', color: 'info', icon: <Clock size={14} /> },
    in_progress: { label: 'In Progress', color: 'primary', icon: <BarChart3 size={14} /> },
    completed: { label: 'Completed', color: 'success', icon: <CheckCircle size={14} /> },
    failed: { label: 'Failed', color: 'error', icon: <AlertCircle size={14} /> },
    cancelled: { label: 'Cancelled', color: 'warning', icon: <XCircle size={14} /> },
  };
  const c = config[status] || { label: status, color: 'default' as const, icon: null };
  return <Chip icon={c.icon as React.ReactElement} label={c.label} size="small" color={c.color} variant="outlined" />;
}

export default function CampaignsPage() {
  const router = useRouter();
  const session = useAgentSession();
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [loading, setLoading] = useState(true);

  const loadCampaigns = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/whatsapp/campaigns');
      const json = await res.json();
      if (json.success) setCampaigns(json.data || []);
    } catch {
      console.error('Failed to load campaigns');
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    if (session.hasSession) loadCampaigns();
    else setLoading(false);
  }, [session.hasSession, loadCampaigns]);

  const handleCancel = async (batchId: string) => {
    try {
      await fetch(`/api/whatsapp/messages/batch/${batchId}/cancel`, { method: 'POST' });
      loadCampaigns();
    } catch {
      console.error('Cancel failed');
    }
  };

  const inProgress = campaigns.find((c) => c.status === 'in_progress' || c.status === 'pending');

  return (
    <Box sx={{ p: 3, maxWidth: 960 }}>
      <Stack direction="row" justifyContent="space-between" alignItems="center" mb={3}>
        <Stack direction="row" alignItems="center" spacing={1.5}>
          <Send size={28} />
          <Typography variant="h5" fontWeight={700}>Campaigns</Typography>
        </Stack>
        <Button
          variant="contained"
          startIcon={<Plus size={18} />}
          onClick={() => router.push('/whatsapp/campaigns/new')}
          disabled={session.status !== 'connected'}
        >
          New Campaign
        </Button>
      </Stack>

      {!session.hasSession ? (
        <Paper sx={{ p: 4, textAlign: 'center' }} variant="outlined">
          <Send size={48} style={{ color: '#d1d5db', marginBottom: 8 }} />
          <Typography color="text.secondary">Connect WhatsApp to create and manage campaigns.</Typography>
        </Paper>
      ) : (
        <>
          {/* Active campaign progress */}
          {inProgress && (
            <Paper sx={{ p: 3, mb: 3 }} variant="outlined">
              <Stack direction="row" alignItems="center" spacing={1.5} mb={1.5}>
                <BarChart3 size={20} />
                <Typography variant="subtitle1" fontWeight={600}>Active Campaign</Typography>
                {statusChip(inProgress.status)}
              </Stack>
              <LinearProgress
                variant="determinate"
                value={inProgress.totalRecipients > 0 ? (inProgress.sent / inProgress.totalRecipients) * 100 : 0}
                sx={{ height: 8, borderRadius: 4, mb: 1 }}
              />
              <Stack direction="row" spacing={3}>
                <Typography variant="caption" color="text.secondary">
                  Sent: <strong>{inProgress.sent}</strong> / {inProgress.totalRecipients}
                </Typography>
                <Typography variant="caption" color="error">
                  Failed: <strong>{inProgress.failed}</strong>
                </Typography>
                {inProgress.status === 'pending' || inProgress.status === 'in_progress' ? (
                  <Tooltip title="Cancel campaign">
                    <IconButton size="small" color="warning" onClick={() => handleCancel(inProgress.batchId)}>
                      <XCircle size={16} />
                    </IconButton>
                  </Tooltip>
                ) : null}
              </Stack>
            </Paper>
          )}

          {/* Campaign list */}
          {loading ? (
            <Box sx={{ display: 'flex', justifyContent: 'center', py: 8 }}>
              <CircularProgress />
            </Box>
          ) : campaigns.length === 0 ? (
            <Paper sx={{ p: 4, textAlign: 'center' }} variant="outlined">
              <Send size={48} style={{ color: '#d1d5db', marginBottom: 8 }} />
              <Typography color="text.secondary">No campaigns yet</Typography>
              <Typography variant="caption" color="text.disabled">
                Create your first bulk messaging campaign.
              </Typography>
            </Paper>
          ) : (
            <TableContainer component={Paper} variant="outlined">
              <Table size="small">
                <TableHead>
                  <TableRow>
                    <TableCell>Batch ID</TableCell>
                    <TableCell>Template</TableCell>
                    <TableCell>Recipients</TableCell>
                    <TableCell>Sent</TableCell>
                    <TableCell>Failed</TableCell>
                    <TableCell>Status</TableCell>
                    <TableCell>Created</TableCell>
                    <TableCell align="right">Actions</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {campaigns.map((c) => (
                    <TableRow key={c.batchId} hover>
                      <TableCell><Typography variant="caption" fontFamily="monospace">{c.batchId.slice(0, 12)}...</Typography></TableCell>
                      <TableCell>{c.templateName || 'Text'}</TableCell>
                      <TableCell>{c.totalRecipients}</TableCell>
                      <TableCell>{c.sent}</TableCell>
                      <TableCell>
                        <Typography color="error">{c.failed}</Typography>
                      </TableCell>
                      <TableCell>{statusChip(c.status)}</TableCell>
                      <TableCell>
                        <Typography variant="caption" color="text.secondary">{formatDate(c.createdAt)}</Typography>
                      </TableCell>
                      <TableCell align="right">
                        {c.status === 'in_progress' || c.status === 'pending' ? (
                          <IconButton size="small" color="warning" onClick={() => handleCancel(c.batchId)}>
                            <XCircle size={16} />
                          </IconButton>
                        ) : null}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableContainer>
          )}
        </>
      )}
    </Box>
  );
}
