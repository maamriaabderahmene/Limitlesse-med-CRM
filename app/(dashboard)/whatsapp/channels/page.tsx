'use client';

import { useState, useEffect, useCallback } from 'react';
import {
  Box, Typography, Button, Paper, Stack, IconButton, Chip, Alert, TextField, Dialog,
  DialogTitle, DialogContent, DialogActions, Card, CardContent,
} from '@mui/material';
import { Radio, Plus, Trash2, X, Save, MessageSquare } from 'lucide-react';

export default function ChannelsPage() {
  const [channels, setChannels] = useState<any[]>([]);
  const [error, setError] = useState('');
  const [subscribeOpen, setSubscribeOpen] = useState(false);
  const [inviteCode, setInviteCode] = useState('');
  const [selectedChannel, setSelectedChannel] = useState<any>(null);
  const [channelMessages, setChannelMessages] = useState<any[]>([]);

  const loadChannels = useCallback(async () => {
    try {
      const res = await fetch('/api/whatsapp/channels');
      const json = await res.json();
      if (json.success) setChannels(Array.isArray(json.data) ? json.data : []);
    } catch {
      setError('Failed to load channels');
    }
  }, []);

  useEffect(() => { loadChannels(); }, [loadChannels]);

  const handleSubscribe = async () => {
    if (!inviteCode) return;
    try {
      const res = await fetch('/api/whatsapp/channels', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ inviteCode }),
      });
      const json = await res.json();
      if (!json.success) throw new Error(json.error?.message);
      setSubscribeOpen(false);
      setInviteCode('');
      await loadChannels();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to subscribe');
    }
  };

  const handleUnsubscribe = async (channelId: string) => {
    if (!confirm('Unsubscribe from this channel?')) return;
    try {
      const res = await fetch(`/api/whatsapp/channels/${channelId}`, { method: 'DELETE' });
      const json = await res.json();
      if (!json.success) throw new Error(json.error?.message);
      await loadChannels();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to unsubscribe');
    }
  };

  const loadChannelMessages = async (channel: any) => {
    try {
      const res = await fetch(`/api/whatsapp/channels/${channel.id}/messages`);
      const json = await res.json();
      if (json.success) {
        const msgs = Array.isArray(json.data) ? json.data : json.data?.messages || [];
        setChannelMessages(msgs);
        setSelectedChannel(channel);
      }
    } catch {
      setError('Failed to load channel messages');
    }
  };

  return (
    <Box sx={{ p: 3, maxWidth: 1000 }}>
      <Stack direction="row" justifyContent="space-between" alignItems="center" mb={3}>
        <Stack direction="row" alignItems="center" spacing={1.5}>
          <Radio size={28} />
          <Typography variant="h5" fontWeight={700}>Channels</Typography>
        </Stack>
        <Button variant="contained" color="success" startIcon={<Plus size={16} />} onClick={() => setSubscribeOpen(true)}>
          Subscribe
        </Button>
      </Stack>

      {error && <Alert severity="error" sx={{ mb: 2 }} onClose={() => setError('')}>{error}</Alert>}

      <Stack spacing={2}>
        {channels.map((ch: any) => (
          <Card key={ch.id} variant="outlined">
            <CardContent>
              <Stack direction="row" justifyContent="space-between" alignItems="flex-start">
                <Box>
                  <Typography variant="subtitle1" fontWeight={600}>{ch.name || ch.title || 'Unnamed'}</Typography>
                  {ch.handle && (
                    <Typography variant="caption" color="text.secondary" sx={{ fontFamily: 'monospace' }}>
                      @{ch.handle}
                    </Typography>
                  )}
                  <Stack direction="row" spacing={1} mt={1}>
                    {ch.subscriberCount !== undefined && (
                      <Chip label={`${ch.subscriberCount} subscribers`} size="small" variant="outlined" />
                    )}
                    {ch.lastMessageAt && (
                      <Chip label={new Date(ch.lastMessageAt).toLocaleDateString()} size="small" variant="outlined" />
                    )}
                  </Stack>
                </Box>
                <Stack direction="row">
                  <IconButton size="small" onClick={() => loadChannelMessages(ch)}>
                    <MessageSquare size={16} />
                  </IconButton>
                  <IconButton size="small" color="error" onClick={() => handleUnsubscribe(ch.id)}>
                    <Trash2 size={16} />
                  </IconButton>
                </Stack>
              </Stack>
            </CardContent>
          </Card>
        ))}
        {channels.length === 0 && (
          <Paper sx={{ p: 4, textAlign: 'center' }} variant="outlined">
            <Radio size={48} style={{ color: '#d1d5db', marginBottom: 8 }} />
            <Typography color="text.secondary">No channels subscribed</Typography>
            <Typography variant="caption" color="text.disabled">Subscribe to a channel using an invite code</Typography>
          </Paper>
        )}
      </Stack>

      <Dialog open={subscribeOpen} onClose={() => setSubscribeOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle>
          <Stack direction="row" alignItems="center" spacing={1}>
            <Radio size={20} />
            <Typography variant="h6">Subscribe to Channel</Typography>
          </Stack>
        </DialogTitle>
        <DialogContent dividers>
          <Stack spacing={2} mt={1}>
            <TextField
              size="small"
              label="Invite Code"
              value={inviteCode}
              onChange={(e) => setInviteCode(e.target.value)}
              fullWidth
              placeholder="Enter channel invite code"
            />
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setSubscribeOpen(false)} color="inherit" startIcon={<X size={16} />}>Cancel</Button>
          <Button variant="contained" color="success" onClick={handleSubscribe} startIcon={<Save size={16} />}>Subscribe</Button>
        </DialogActions>
      </Dialog>

      <Dialog open={!!selectedChannel} onClose={() => { setSelectedChannel(null); setChannelMessages([]); }} maxWidth="md" fullWidth>
        <DialogTitle>
          <Stack direction="row" alignItems="center" spacing={1}>
            <MessageSquare size={20} />
            <Typography variant="h6">{selectedChannel?.name || selectedChannel?.title} — Messages</Typography>
          </Stack>
        </DialogTitle>
        <DialogContent dividers>
          <Stack spacing={1}>
            {channelMessages.map((msg: any, i: number) => (
              <Paper key={msg.id || i} sx={{ p: 1.5 }} variant="outlined">
                <Typography variant="body2">{msg.text || msg.body || '(no content)'}</Typography>
                <Typography variant="caption" color="text.disabled">
                  {msg.timestamp ? new Date(msg.timestamp).toLocaleString() : ''}
                </Typography>
              </Paper>
            ))}
            {channelMessages.length === 0 && (
              <Typography color="text.secondary" textAlign="center">No messages</Typography>
            )}
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => { setSelectedChannel(null); setChannelMessages([]); }} color="inherit" startIcon={<X size={16} />}>Close</Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
