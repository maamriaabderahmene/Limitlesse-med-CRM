'use client';

import { useState, useEffect } from 'react';
import {
  Box, Typography, Paper, Stack, TextField, Button, CircularProgress,
  Alert, Switch, FormControlLabel, Chip,
} from '@mui/material';
import {
  Settings, Save, RefreshCw, Bell, Shield, Webhook,
  Smartphone, Clock, Eye, EyeOff, Copy,
} from 'lucide-react';
import { useAgentSession } from '@/hooks/useAgentSession';

interface WhatsAppSettings {
  webhookUrl?: string;
  webhookSecret?: string;
  webhookEvents?: string[];
  autoReply?: boolean;
  autoReplyMessage?: string;
  typingIndicator?: boolean;
  readReceipts?: boolean;
  notificationSound?: boolean;
  businessHours?: {
    enabled: boolean;
    start: string;
    end: string;
    timezone: string;
  };
  defaultMessageExpiry?: number;
  maxAttachmentSize?: number;
  sessionTimeout?: number;
}

export default function SettingsPage() {
  const session = useAgentSession();
  const [settings, setSettings] = useState<WhatsAppSettings>({});
  const [original, setOriginal] = useState<WhatsAppSettings>({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [showSecret, setShowSecret] = useState(false);
  const [tab, setTab] = useState<'general' | 'webhook' | 'business'>('general');

  useEffect(() => {
    (async () => {
      try {
        const res = await fetch('/api/whatsapp/settings');
        const json = await res.json();
        const data = json.data || json;
        const normalized = {
          autoReply: false,
          typingIndicator: true,
          readReceipts: true,
          notificationSound: true,
          maxAttachmentSize: 16,
          sessionTimeout: 30,
          ...data,
          businessHours: {
            enabled: false,
            start: '09:00',
            end: '17:00',
            timezone: 'Africa/Algiers',
            ...(data.businessHours || {}),
          },
        };
        setSettings(normalized);
        setOriginal(normalized);
      } catch {
        setError('Failed to load settings');
      }
      setLoading(false);
    })();
  }, []);

  const hasChanges = JSON.stringify(settings) !== JSON.stringify(original);

  const handleSave = async () => {
    setSaving(true);
    setError('');
    setSuccess('');
    try {
      const res = await fetch('/api/whatsapp/settings', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(settings),
      });
      const json = await res.json();
      if (json.success) {
        setSuccess('Settings saved successfully');
        setOriginal({ ...settings });
      } else {
        setError(json.error?.message || 'Failed to save settings');
      }
    } catch {
      setError('Failed to save settings');
    }
    setSaving(false);
  };

  const update = <K extends keyof WhatsAppSettings>(key: K, value: WhatsAppSettings[K]) => {
    setSettings((prev) => ({ ...prev, [key]: value }));
  };

  if (loading) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: 400 }}>
        <CircularProgress />
      </Box>
    );
  }

  const tabs = [
    { key: 'general', label: 'General', icon: <Settings size={16} /> },
    { key: 'webhook', label: 'Webhook', icon: <Webhook size={16} /> },
    { key: 'business', label: 'Business Hours', icon: <Clock size={16} /> },
  ] as const;

  return (
    <Box sx={{ p: 3, maxWidth: 800 }}>
      <Stack direction="row" alignItems="center" spacing={1.5} mb={3}>
        <Settings size={28} />
        <Typography variant="h5" fontWeight={700}>Settings</Typography>
        {session.status !== 'connected' && (
          <Chip label="Not connected" size="small" color="warning" variant="outlined" />
        )}
      </Stack>

      {error && <Alert severity="error" sx={{ mb: 2, borderRadius: 2 }} onClose={() => setError('')}>{error}</Alert>}
      {success && <Alert severity="success" sx={{ mb: 2, borderRadius: 2 }} onClose={() => setSuccess('')}>{success}</Alert>}

      <Stack direction="row" spacing={1} mb={3}>
        {tabs.map((t) => (
          <Button
            key={t.key}
            size="small"
            variant={tab === t.key ? 'contained' : 'outlined'}
            onClick={() => setTab(t.key)}
            startIcon={t.icon}
            sx={{ borderRadius: 2, textTransform: 'none' }}
          >
            {t.label}
          </Button>
        ))}
      </Stack>

      {tab === 'general' && (
        <Stack spacing={2.5}>
          <Paper sx={{ p: 3, borderRadius: 3, border: '1px solid', borderColor: 'divider' }}>
            <Stack direction="row" alignItems="center" spacing={1} mb={2}>
              <Bell size={18} />
              <Typography variant="h6" fontWeight={600} fontSize={15}>Notifications</Typography>
            </Stack>
            <Stack spacing={1}>
              <FormControlLabel
                control={<Switch checked={settings.notificationSound ?? true} onChange={(e) => update('notificationSound', e.target.checked)} />}
                label={<Typography variant="body2">Notification sound</Typography>}
              />
              <FormControlLabel
                control={<Switch checked={settings.typingIndicator ?? true} onChange={(e) => update('typingIndicator', e.target.checked)} />}
                label={<Typography variant="body2">Show typing indicator</Typography>}
              />
              <FormControlLabel
                control={<Switch checked={settings.readReceipts ?? true} onChange={(e) => update('readReceipts', e.target.checked)} />}
                label={<Typography variant="body2">Read receipts</Typography>}
              />
            </Stack>
          </Paper>

          <Paper sx={{ p: 3, borderRadius: 3, border: '1px solid', borderColor: 'divider' }}>
            <Stack direction="row" alignItems="center" spacing={1} mb={2}>
              <Smartphone size={18} />
              <Typography variant="h6" fontWeight={600} fontSize={15}>Messaging</Typography>
            </Stack>
            <Stack spacing={2}>
              <FormControlLabel
                control={<Switch checked={settings.autoReply ?? false} onChange={(e) => update('autoReply', e.target.checked)} />}
                label={<Typography variant="body2">Auto-reply when away</Typography>}
              />
              {settings.autoReply && (
                <TextField
                  size="small"
                  label="Auto-reply message"
                  value={settings.autoReplyMessage || ''}
                  onChange={(e) => update('autoReplyMessage', e.target.value)}
                  multiline rows={2}
                  fullWidth
                  sx={{ '& .MuiOutlinedInput-root': { borderRadius: 2 } }}
                />
              )}
              <TextField
                size="small"
                label="Message expiry (minutes)"
                type="number"
                value={settings.defaultMessageExpiry ?? ''}
                onChange={(e) => update('defaultMessageExpiry', e.target.value ? parseInt(e.target.value) : undefined)}
                fullWidth
                sx={{ '& .MuiOutlinedInput-root': { borderRadius: 2 } }}
              />
              <TextField
                size="small"
                label="Max attachment size (MB)"
                type="number"
                value={settings.maxAttachmentSize ?? 16}
                onChange={(e) => update('maxAttachmentSize', parseInt(e.target.value))}
                fullWidth
                sx={{ '& .MuiOutlinedInput-root': { borderRadius: 2 } }}
              />
            </Stack>
          </Paper>

          <Paper sx={{ p: 3, borderRadius: 3, border: '1px solid', borderColor: 'divider' }}>
            <Stack direction="row" alignItems="center" spacing={1} mb={2}>
              <Shield size={18} />
              <Typography variant="h6" fontWeight={600} fontSize={15}>Security</Typography>
            </Stack>
            <TextField
              size="small"
              label="Session timeout (minutes)"
              type="number"
              value={settings.sessionTimeout ?? 30}
              onChange={(e) => update('sessionTimeout', parseInt(e.target.value))}
              fullWidth
              sx={{ '& .MuiOutlinedInput-root': { borderRadius: 2 } }}
            />
          </Paper>
        </Stack>
      )}

      {tab === 'webhook' && (
        <Paper sx={{ p: 3, borderRadius: 3, border: '1px solid', borderColor: 'divider' }}>
          <Stack direction="row" alignItems="center" spacing={1} mb={2}>
            <Webhook size={18} />
            <Typography variant="h6" fontWeight={600} fontSize={15}>Webhook Configuration</Typography>
          </Stack>
          <Stack spacing={2.5}>
            <TextField
              size="small"
              label="Webhook URL"
              value={settings.webhookUrl || ''}
              onChange={(e) => update('webhookUrl', e.target.value)}
              fullWidth
              placeholder="https://example.com/webhook"
              sx={{ '& .MuiOutlinedInput-root': { borderRadius: 2 } }}
            />
            <Stack direction="row" spacing={1} alignItems="center">
              <TextField
                size="small"
                label="Webhook Secret"
                value={settings.webhookSecret || ''}
                onChange={(e) => update('webhookSecret', e.target.value)}
                fullWidth
                type={showSecret ? 'text' : 'password'}
                placeholder="whsec_..."
                sx={{ '& .MuiOutlinedInput-root': { borderRadius: 2 } }}
              />
              <Button size="small" variant="outlined" onClick={() => setShowSecret(!showSecret)} sx={{ minWidth: 40, p: 1 }}>
                {showSecret ? <EyeOff size={16} /> : <Eye size={16} />}
              </Button>
              <Button size="small" variant="outlined" onClick={() => {
                if (settings.webhookSecret) navigator.clipboard.writeText(settings.webhookSecret);
              }} sx={{ minWidth: 40, p: 1 }}>
                <Copy size={16} />
              </Button>
            </Stack>
            <Typography variant="caption" color="text.secondary">
              Events: {settings.webhookEvents?.length || 0} configured
            </Typography>
          </Stack>
        </Paper>
      )}

      {tab === 'business' && (
        <Paper sx={{ p: 3, borderRadius: 3, border: '1px solid', borderColor: 'divider' }}>
          <Stack direction="row" alignItems="center" spacing={1} mb={2}>
            <Clock size={18} />
            <Typography variant="h6" fontWeight={600} fontSize={15}>Business Hours</Typography>
          </Stack>
          <Stack spacing={2.5}>
            <FormControlLabel
              control={<Switch checked={settings.businessHours?.enabled ?? false} onChange={(e) => update('businessHours', { ...settings.businessHours, enabled: e.target.checked } as WhatsAppSettings['businessHours'])} />}
              label={<Typography variant="body2">Enable business hours</Typography>}
            />
            <Stack direction="row" spacing={2}>
              <TextField
                size="small"
                label="Start"
                type="time"
                value={settings.businessHours?.start || '09:00'}
                onChange={(e) => update('businessHours', { ...settings.businessHours, start: e.target.value } as WhatsAppSettings['businessHours'])}
                sx={{ '& .MuiOutlinedInput-root': { borderRadius: 2 }, flex: 1 }}
                InputLabelProps={{ shrink: true }}
              />
              <TextField
                size="small"
                label="End"
                type="time"
                value={settings.businessHours?.end || '17:00'}
                onChange={(e) => update('businessHours', { ...settings.businessHours, end: e.target.value } as WhatsAppSettings['businessHours'])}
                sx={{ '& .MuiOutlinedInput-root': { borderRadius: 2 }, flex: 1 }}
                InputLabelProps={{ shrink: true }}
              />
            </Stack>
            <TextField
              size="small"
              label="Timezone"
              value={settings.businessHours?.timezone || 'Africa/Algiers'}
              onChange={(e) => update('businessHours', { ...settings.businessHours, timezone: e.target.value } as WhatsAppSettings['businessHours'])}
              fullWidth
              sx={{ '& .MuiOutlinedInput-root': { borderRadius: 2 } }}
            />
          </Stack>
        </Paper>
      )}

      <Box sx={{ display: 'flex', justifyContent: 'flex-end', mt: 3 }}>
        <Stack direction="row" spacing={1}>
          <Button
            variant="outlined"
            startIcon={<RefreshCw size={16} />}
            onClick={() => setSettings({ ...original })}
            disabled={!hasChanges}
            sx={{ borderRadius: 2, textTransform: 'none' }}
          >
            Reset
          </Button>
          <Button
            variant="contained"
            startIcon={saving ? <CircularProgress size={16} /> : <Save size={16} />}
            onClick={handleSave}
            disabled={!hasChanges || saving}
            sx={{ borderRadius: 2, textTransform: 'none' }}
          >
            {saving ? 'Saving...' : 'Save Settings'}
          </Button>
        </Stack>
      </Box>
    </Box>
  );
}
