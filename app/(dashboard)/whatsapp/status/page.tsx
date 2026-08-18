'use client';

import { useState, useEffect, useCallback } from 'react';
import {
  Box, Typography, Button, Paper, Stack, IconButton, Alert, TextField, Dialog,
  DialogTitle, DialogContent, DialogActions, ImageList, ImageListItem, ImageListItemBar,
  Card, CardMedia, CardContent,
} from '@mui/material';
import { Circle, Trash2, X, Save, Image, Video, Type } from 'lucide-react';

export default function StatusPage() {
  const [gallery, setGallery] = useState<any[]>([]);
  const [error, setError] = useState('');
  const [sendType, setSendType] = useState<'text' | 'image' | 'video'>('text');
  const [sendOpen, setSendOpen] = useState(false);
  const [textData, setTextData] = useState({ text: '', backgroundColor: '#1a73e8', fontColor: '#ffffff' });
  const [mediaUrl, setMediaUrl] = useState('');
  const [caption, setCaption] = useState('');

  const loadStatuses = useCallback(async () => {
    try {
      const res = await fetch('/api/whatsapp/status');
      const json = await res.json();
      if (json.success) {
        const data = json.data?.gallery || [];
        setGallery(Array.isArray(data) ? data : []);
      }
    } catch {
      setError('Failed to load statuses');
    }
  }, []);

  useEffect(() => { loadStatuses(); }, [loadStatuses]);

  const handleSendText = async () => {
    if (!textData.text) return;
    try {
      const res = await fetch('/api/whatsapp/status', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(textData),
      });
      const json = await res.json();
      if (!json.success) throw new Error(json.error?.message);
      setSendOpen(false);
      setTextData({ text: '', backgroundColor: '#1a73e8', fontColor: '#ffffff' });
      await loadStatuses();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to send status');
    }
  };

  const handleSendMedia = async () => {
    if (!mediaUrl) return;
    try {
      const endpoint = sendType === 'image' ? '/api/whatsapp/status/send-image' : '/api/whatsapp/status/send-video';
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: mediaUrl, caption }),
      });
      const json = await res.json();
      if (!json.success) throw new Error(json.error?.message);
      setSendOpen(false);
      setMediaUrl('');
      setCaption('');
      await loadStatuses();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to send status');
    }
  };

  const handleDelete = async (statusId: string) => {
    if (!confirm('Delete this status?')) return;
    try {
      const res = await fetch(`/api/whatsapp/status/${statusId}/delete`, { method: 'DELETE' });
      const json = await res.json();
      if (!json.success) throw new Error(json.error?.message);
      await loadStatuses();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete status');
    }
  };

  const openSend = (type: 'text' | 'image' | 'video') => {
    setSendType(type);
    setSendOpen(true);
  };

  return (
    <Box sx={{ p: 3, maxWidth: 1000 }}>
      <Stack direction="row" justifyContent="space-between" alignItems="center" mb={3}>
        <Stack direction="row" alignItems="center" spacing={1.5}>
          <Circle size={28} />
          <Typography variant="h5" fontWeight={700}>Status</Typography>
        </Stack>
        <Stack direction="row" spacing={1}>
          <Button variant="outlined" size="small" startIcon={<Type size={14} />} onClick={() => openSend('text')}>Text</Button>
          <Button variant="outlined" size="small" startIcon={<Image size={14} />} onClick={() => openSend('image')}>Image</Button>
          <Button variant="outlined" size="small" startIcon={<Video size={14} />} onClick={() => openSend('video')}>Video</Button>
        </Stack>
      </Stack>

      {error && <Alert severity="error" sx={{ mb: 2 }} onClose={() => setError('')}>{error}</Alert>}

      {gallery.length > 0 ? (
        <ImageList cols={3} gap={12}>
          {gallery.map((item: any, i: number) => (
            <ImageListItem key={item.id || i}>
              {item.type === 'image' && item.mediaUrl ? (
                <Card variant="outlined">
                  <CardMedia component="img" height={200} image={item.mediaUrl} alt={item.text || ''} sx={{ objectFit: 'cover' }} />
                  <CardContent sx={{ py: 1 }}>
                    {item.text && <Typography variant="body2" noWrap>{item.text}</Typography>}
                    <Typography variant="caption" color="text.disabled">{item.contactId || item.sender || 'Unknown'}</Typography>
                  </CardContent>
                </Card>
              ) : (
                <Card variant="outlined" sx={{ height: 200, display: 'flex', alignItems: 'center', justifyContent: 'center', bgcolor: item.backgroundColor || 'grey.100' }}>
                  <CardContent>
                    <Typography variant="body1" textAlign="center" sx={{ color: item.fontColor || '#000' }}>{item.text || 'Status'}</Typography>
                  </CardContent>
                </Card>
              )}
              <ImageListItemBar
                subtitle={item.contactId || item.sender || ''}
                actionIcon={
                  <IconButton size="small" sx={{ color: '#fff' }} onClick={() => handleDelete(item.id)}>
                    <Trash2 size={14} />
                  </IconButton>
                }
              />
            </ImageListItem>
          ))}
        </ImageList>
      ) : (
        <Paper sx={{ p: 4, textAlign: 'center' }} variant="outlined">
          <Circle size={48} style={{ color: '#d1d5db', marginBottom: 8 }} />
          <Typography color="text.secondary">No status updates</Typography>
          <Typography variant="caption" color="text.disabled">Send a text or media status to get started</Typography>
        </Paper>
      )}

      <Dialog open={sendOpen} onClose={() => setSendOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle>
          <Stack direction="row" alignItems="center" spacing={1}>
            {sendType === 'text' ? <Type size={20} /> : sendType === 'image' ? <Image size={20} /> : <Video size={20} />}
            <Typography variant="h6">Send {sendType.charAt(0).toUpperCase() + sendType.slice(1)} Status</Typography>
          </Stack>
        </DialogTitle>
        <DialogContent dividers>
          <Stack spacing={2} mt={1}>
            {sendType === 'text' && (
              <>
                <TextField
                  size="small" label="Text" value={textData.text} onChange={(e) => setTextData({ ...textData, text: e.target.value })}
                  multiline rows={3} fullWidth placeholder="What's on your mind?"
                />
                <TextField
                  size="small" label="Background Color" value={textData.backgroundColor}
                  onChange={(e) => setTextData({ ...textData, backgroundColor: e.target.value })} fullWidth
                />
                <TextField
                  size="small" label="Font Color" value={textData.fontColor}
                  onChange={(e) => setTextData({ ...textData, fontColor: e.target.value })} fullWidth
                />
              </>
            )}
            {(sendType === 'image' || sendType === 'video') && (
              <>
                <TextField
                  size="small" label="Media URL" value={mediaUrl} onChange={(e) => setMediaUrl(e.target.value)}
                  fullWidth placeholder="https://example.com/media.jpg"
                />
                <TextField
                  size="small" label="Caption" value={caption} onChange={(e) => setCaption(e.target.value)}
                  fullWidth multiline rows={2}
                />
              </>
            )}
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setSendOpen(false)} color="inherit" startIcon={<X size={16} />}>Cancel</Button>
          <Button
            variant="contained" color="success" onClick={sendType === 'text' ? handleSendText : handleSendMedia}
            startIcon={<Save size={16} />}
          >
            Send
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
