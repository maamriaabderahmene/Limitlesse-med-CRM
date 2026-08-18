'use client';

import { useState, useEffect } from 'react';
import {
  Box, Typography, Paper, Stack, CircularProgress, Chip, Grid, alpha,
} from '@mui/material';
import {
  BarChart, TrendingUp, MessageSquare, Users, Activity, Clock,
  Send, CheckCircle, XCircle, AlertTriangle,
} from 'lucide-react';

interface OverallStats {
  totalMessages?: number;
  totalConversations?: number;
  totalContacts?: number;
  totalSessions?: number;
  activeSessions?: number;
  messagesSent?: number;
  messagesReceived?: number;
  messagesPending?: number;
  messagesFailed?: number;
  deliveryRate?: number;
  responseRate?: number;
  avgResponseTime?: number;
}

interface MessageStats {
  total?: number;
  sent?: number;
  delivered?: number;
  read?: number;
  failed?: number;
  pending?: number;
  today?: number;
  thisWeek?: number;
  thisMonth?: number;
}

function StatCard({
  title, value, icon, subtitle, color,
}: {
  title: string; value: string | number; icon: React.ReactNode; subtitle?: string; color?: string;
}) {
  return (
    <Paper sx={{
      p: 2.5, borderRadius: 3, border: '1px solid', borderColor: 'divider',
      bgcolor: 'background.paper',
    }}>
      <Stack direction="row" justifyContent="space-between" alignItems="flex-start">
        <Box>
          <Typography variant="caption" color="text.secondary" fontWeight={500}>{title}</Typography>
          <Typography variant="h4" fontWeight={700} sx={{ mt: 0.5, lineHeight: 1.2 }}>
            {typeof value === 'number' ? value.toLocaleString() : value}
          </Typography>
          {subtitle && (
            <Typography variant="caption" color="text.disabled" sx={{ display: 'block', mt: 0.5 }}>
              {subtitle}
            </Typography>
          )}
        </Box>
        <Box sx={{
          width: 40, height: 40, borderRadius: 2, display: 'flex',
          alignItems: 'center', justifyContent: 'center',
          bgcolor: color ? `${color}15` : 'primary.main',
          color: color || 'primary.main',
        }}>
          {icon}
        </Box>
      </Stack>
    </Paper>
  );
}

function ProgressBar({ label, value, max, color }: { label: string; value: number; max: number; color: string }) {
  const pct = max > 0 ? Math.round((value / max) * 100) : 0;
  return (
    <Box>
      <Stack direction="row" justifyContent="space-between" mb={0.25}>
        <Typography variant="caption" color="text.secondary">{label}</Typography>
        <Typography variant="caption" fontWeight={600}>{value.toLocaleString()} ({pct}%)</Typography>
      </Stack>
      <Box sx={{ height: 8, bgcolor: alpha('#fff', 0.06), borderRadius: 4, overflow: 'hidden' }}>
        <Box sx={{ width: `${pct}%`, height: '100%', bgcolor: color, borderRadius: 4, transition: 'width 0.6s ease' }} />
      </Box>
    </Box>
  );
}

export default function AnalyticsPage() {
  const [overview, setOverview] = useState<OverallStats | null>(null);
  const [msgStats, setMsgStats] = useState<MessageStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    (async () => {
      try {
        const [overviewRes, msgRes] = await Promise.all([
          fetch('/api/whatsapp/stats/overview'),
          fetch('/api/whatsapp/stats/messages'),
        ]);
        const overviewJson = await overviewRes.json();
        const msgJson = await msgRes.json();
        if (overviewJson.success) setOverview(overviewJson.data || overviewJson);
        if (msgJson.success) setMsgStats(msgJson.data || msgJson);
      } catch {
        setError('Failed to load analytics');
      }
      setLoading(false);
    })();
  }, []);

  if (loading) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: 400 }}>
        <CircularProgress />
      </Box>
    );
  }

  const o = overview || {};
  const m = msgStats || {};

  return (
    <Box sx={{ p: 3, maxWidth: 1200 }}>
      <Stack direction="row" alignItems="center" spacing={1.5} mb={3}>
        <BarChart size={28} />
        <Typography variant="h5" fontWeight={700}>Analytics</Typography>
      </Stack>

      {error && (
        <Paper sx={{ p: 3, textAlign: 'center', mb: 3 }} variant="outlined">
          <AlertTriangle size={32} style={{ color: '#f59e0b', marginBottom: 8 }} />
          <Typography color="text.secondary">{error}</Typography>
        </Paper>
      )}

      <Grid container spacing={2} mb={3}>
        <Grid size={{ xs: 12, sm: 6, md: 3 }}>
          <StatCard title="Messages" value={m.total ?? o.totalMessages ?? 0} icon={<MessageSquare size={20} />} color="#3b82f6" />
        </Grid>
        <Grid size={{ xs: 12, sm: 6, md: 3 }}>
          <StatCard title="Conversations" value={o.totalConversations ?? '-'} icon={<Activity size={20} />} color="#8b5cf6" />
        </Grid>
        <Grid size={{ xs: 12, sm: 6, md: 3 }}>
          <StatCard title="Contacts" value={o.totalContacts ?? '-'} icon={<Users size={20} />} color="#10b981" />
        </Grid>
        <Grid size={{ xs: 12, sm: 6, md: 3 }}>
          <StatCard title="Active Sessions" value={o.activeSessions ?? o.totalSessions ?? '-'} icon={<TrendingUp size={20} />} color="#f59e0b" />
        </Grid>
      </Grid>

      <Grid container spacing={2} mb={3}>
        <Grid size={{ xs: 12, md: 7 }}>
          <Paper sx={{ p: 3, borderRadius: 3, border: '1px solid', borderColor: 'divider' }}>
            <Stack direction="row" alignItems="center" spacing={1} mb={2}>
              <Send size={18} />
              <Typography variant="h6" fontWeight={600} fontSize={15}>Message Delivery</Typography>
            </Stack>
            <Stack spacing={1.5}>
              <ProgressBar label="Sent" value={m.sent ?? o.messagesSent ?? 0} max={m.total ?? 1} color="#3b82f6" />
              <ProgressBar label="Delivered" value={m.delivered ?? 0} max={m.total ?? 1} color="#10b981" />
              <ProgressBar label="Read" value={m.read ?? 0} max={m.total ?? 1} color="#8b5cf6" />
              <ProgressBar label="Failed" value={m.failed ?? o.messagesFailed ?? 0} max={m.total ?? 1} color="#ef4444" />
              <ProgressBar label="Pending" value={m.pending ?? o.messagesPending ?? 0} max={m.total ?? 1} color="#f59e0b" />
            </Stack>
          </Paper>
        </Grid>
        <Grid size={{ xs: 12, md: 5 }}>
          <Paper sx={{ p: 3, borderRadius: 3, border: '1px solid', borderColor: 'divider' }}>
            <Stack direction="row" alignItems="center" spacing={1} mb={2}>
              <Clock size={18} />
              <Typography variant="h6" fontWeight={600} fontSize={15}>Volume</Typography>
            </Stack>
            <Stack spacing={1.5}>
              <Paper sx={{ p: 2, borderRadius: 2, bgcolor: alpha('#3b82f6', 0.06) }} variant="outlined">
                <Typography variant="caption" color="text.secondary">Today</Typography>
                <Typography variant="h5" fontWeight={700}>{m.today?.toLocaleString() || 0}</Typography>
              </Paper>
              <Paper sx={{ p: 2, borderRadius: 2, bgcolor: alpha('#8b5cf6', 0.06) }} variant="outlined">
                <Typography variant="caption" color="text.secondary">This Week</Typography>
                <Typography variant="h5" fontWeight={700}>{m.thisWeek?.toLocaleString() || 0}</Typography>
              </Paper>
              <Paper sx={{ p: 2, borderRadius: 2, bgcolor: alpha('#10b981', 0.06) }} variant="outlined">
                <Typography variant="caption" color="text.secondary">This Month</Typography>
                <Typography variant="h5" fontWeight={700}>{m.thisMonth?.toLocaleString() || 0}</Typography>
              </Paper>
            </Stack>
          </Paper>
        </Grid>
      </Grid>

      <Paper sx={{ p: 3, borderRadius: 3, border: '1px solid', borderColor: 'divider' }}>
        <Stack direction="row" alignItems="center" spacing={1} mb={2}>
          <CheckCircle size={18} />
          <Typography variant="h6" fontWeight={600} fontSize={15}>Health</Typography>
        </Stack>
        <Stack direction="row" spacing={2} flexWrap="wrap" useFlexGap>
          <Chip
            icon={o.deliveryRate && o.deliveryRate > 0.9 ? <CheckCircle size={14} /> : <AlertTriangle size={14} />}
            label={`Delivery Rate: ${o.deliveryRate ? `${(o.deliveryRate * 100).toFixed(1)}%` : 'N/A'}`}
            color={o.deliveryRate && o.deliveryRate > 0.9 ? 'success' : 'default'}
            variant="outlined"
          />
          <Chip
            icon={o.responseRate && o.responseRate > 0.7 ? <CheckCircle size={14} /> : <XCircle size={14} />}
            label={`Response Rate: ${o.responseRate ? `${(o.responseRate * 100).toFixed(1)}%` : 'N/A'}`}
            color={o.responseRate && o.responseRate > 0.7 ? 'success' : 'error'}
            variant="outlined"
          />
          <Chip
            icon={<Clock size={14} />}
            label={`Avg Response: ${o.avgResponseTime ? `${o.avgResponseTime}s` : 'N/A'}`}
            variant="outlined"
          />
        </Stack>
      </Paper>
    </Box>
  );
}
