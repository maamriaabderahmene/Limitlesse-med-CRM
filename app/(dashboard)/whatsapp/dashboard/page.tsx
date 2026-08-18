'use client';

import { useState, useEffect, useCallback } from 'react';
import {
  Box, Typography, Paper, Stack, Grid, Chip, Card, CardContent, Alert, IconButton,
} from '@mui/material';
import {
  MessageSquare, Users, Activity, BarChart3, RefreshCw, CheckCircle2,
  XCircle, AlertTriangle,
} from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell, Legend } from 'recharts';

const COLORS = ['#22c55e', '#3b82f6', '#f59e0b', '#ef4444', '#8b5cf6'];

export default function DashboardPage() {
  const [overview, setOverview] = useState<any>(null);
  const [messageStats, setMessageStats] = useState<any>(null);
  const [error, setError] = useState('');

  const loadData = useCallback(async () => {
    try {
      const [overRes, msgRes] = await Promise.all([
        fetch('/api/whatsapp/stats/overview'),
        fetch('/api/whatsapp/stats/messages'),
      ]);
      const overJson = await overRes.json();
      const msgJson = await msgRes.json();
      if (overJson.success) setOverview(overJson.data);
      if (msgJson.success) setMessageStats(msgJson.data);
    } catch {
      setError('Failed to load dashboard data');
    }
  }, []);

  useEffect(() => { loadData(); }, [loadData]);

  const stats = [
    { label: 'Total Sessions', value: overview?.totalSessions ?? overview?.sessions ?? '-', icon: <Users size={24} />, color: '#3b82f6' },
    { label: 'Messages Sent', value: messageStats?.totalSent ?? messageStats?.sent ?? overview?.totalMessages ?? '-', icon: <MessageSquare size={24} />, color: '#22c55e' },
    { label: 'Active Now', value: overview?.activeSessions ?? overview?.active ?? '-', icon: <Activity size={24} />, color: '#f59e0b' },
    { label: 'Delivery Rate', value: messageStats?.deliveryRate ?? overview?.deliveryRate ?? '-', icon: <CheckCircle2 size={24} />, color: '#8b5cf6' },
  ];

  const chartData = messageStats?.dailyStats || messageStats?.byDate || messageStats?.daily || [];
  const pieData = messageStats?.byStatus || messageStats?.statusBreakdown || [];

  return (
    <Box sx={{ p: 3 }}>
      <Stack direction="row" justifyContent="space-between" alignItems="center" mb={3}>
        <Stack direction="row" alignItems="center" spacing={1.5}>
          <BarChart3 size={28} />
          <Typography variant="h5" fontWeight={700}>Dashboard</Typography>
        </Stack>
        <IconButton onClick={loadData}><RefreshCw size={18} /></IconButton>
      </Stack>

      {error && <Alert severity="error" sx={{ mb: 2 }} onClose={() => setError('')}>{error}</Alert>}

      <Grid container spacing={2} mb={3}>
        {stats.map((stat) => (
          <Grid size={{ xs: 12, sm: 6, md: 3 }} key={stat.label}>
            <Card variant="outlined">
              <CardContent>
                <Stack direction="row" justifyContent="space-between" alignItems="flex-start">
                  <Box>
                    <Typography variant="caption" color="text.secondary">{stat.label}</Typography>
                    <Typography variant="h4" fontWeight={700}>{stat.value}</Typography>
                  </Box>
                  <Box sx={{ color: stat.color, opacity: 0.7 }}>{stat.icon}</Box>
                </Stack>
              </CardContent>
            </Card>
          </Grid>
        ))}
      </Grid>

      <Grid container spacing={2}>
        {chartData.length > 0 && (
          <Grid size={{ xs: 12, md: 8 }}>
            <Paper sx={{ p: 2 }} variant="outlined">
              <Typography variant="subtitle2" fontWeight={600} mb={2}>Messages Over Time</Typography>
              <ResponsiveContainer width="100%" height={300}>
                <BarChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="date || label || name" tick={{ fontSize: 12 }} />
                  <YAxis />
                  <Tooltip />
                  <Bar dataKey="count || value || sent" fill="#3b82f6" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </Paper>
          </Grid>
        )}
        {pieData.length > 0 && (
          <Grid size={{ xs: 12, md: 4 }}>
            <Paper sx={{ p: 2 }} variant="outlined">
              <Typography variant="subtitle2" fontWeight={600} mb={2}>Message Status</Typography>
              <ResponsiveContainer width="100%" height={300}>
                <PieChart>
                  <Pie data={pieData} dataKey="count || value" nameKey="status || name" cx="50%" cy="50%" outerRadius={100} label>
                    {pieData.map((_: any, i: number) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
                  </Pie>
                  <Legend />
                </PieChart>
              </ResponsiveContainer>
            </Paper>
          </Grid>
        )}
      </Grid>

      {overview?.sessions && Array.isArray(overview.sessions) && (
        <Paper sx={{ p: 2, mt: 3 }} variant="outlined">
          <Typography variant="subtitle2" fontWeight={600} mb={2}>Session Health</Typography>
          <Stack spacing={1}>
            {overview.sessions.map((s: any) => (
              <Stack key={s.id || s.name} direction="row" justifyContent="space-between" alignItems="center" sx={{ py: 0.5 }}>
                <Stack direction="row" spacing={1} alignItems="center">
                  {s.status === 'connected' ? <CheckCircle2 size={16} color="#22c55e" /> : s.status === 'error' ? <XCircle size={16} color="#ef4444" /> : <AlertTriangle size={16} color="#f59e0b" />}
                  <Typography variant="body2">{s.name || s.id}</Typography>
                </Stack>
                <Chip label={s.status} size="small" color={s.status === 'connected' ? 'success' : s.status === 'error' ? 'error' : 'warning'} />
              </Stack>
            ))}
          </Stack>
        </Paper>
      )}
    </Box>
  );
}
