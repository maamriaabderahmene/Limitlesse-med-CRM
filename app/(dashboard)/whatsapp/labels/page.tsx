'use client';

import { useState, useEffect, useCallback } from 'react';
import {
  Box, Typography, Button, Paper, Stack, IconButton, Chip, Alert, TextField, Dialog,
  DialogTitle, DialogContent, DialogActions, FormControl, InputLabel, Select, MenuItem,
} from '@mui/material';
import { Tag, Plus, Trash2, X, Save, MessageSquare } from 'lucide-react';

export default function LabelsPage() {
  const [labels, setLabels] = useState<any[]>([]);
  const [error, setError] = useState('');
  const [assignOpen, setAssignOpen] = useState(false);
  const [selectedLabel, setSelectedLabel] = useState('');
  const [chatId, setChatId] = useState('');

  const loadLabels = useCallback(async () => {
    try {
      const res = await fetch('/api/whatsapp/labels');
      const json = await res.json();
      if (json.success) setLabels(Array.isArray(json.data) ? json.data : []);
    } catch {
      setError('Failed to load labels');
    }
  }, []);

  useEffect(() => { loadLabels(); }, [loadLabels]);

  const handleAssignLabel = async () => {
    if (!selectedLabel || !chatId) return;
    try {
      const res = await fetch(`/api/whatsapp/labels/chat/${chatId}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ labelId: selectedLabel }),
      });
      const json = await res.json();
      if (!json.success) throw new Error(json.error?.message);
      setAssignOpen(false);
      setChatId('');
      setSelectedLabel('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to assign label');
    }
  };

  const handleRemoveLabel = async (chatIdVal: string, labelId: string) => {
    try {
      const res = await fetch(`/api/whatsapp/labels/chat/${chatIdVal}?labelId=${labelId}`, { method: 'DELETE' });
      const json = await res.json();
      if (!json.success) throw new Error(json.error?.message);
      await loadLabels();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to remove label');
    }
  };

  return (
    <Box sx={{ p: 3, maxWidth: 1000 }}>
      <Stack direction="row" justifyContent="space-between" alignItems="center" mb={3}>
        <Stack direction="row" alignItems="center" spacing={1.5}>
          <Tag size={28} />
          <Typography variant="h5" fontWeight={700}>Labels</Typography>
        </Stack>
        <Button variant="contained" color="success" startIcon={<Plus size={16} />} onClick={() => setAssignOpen(true)}>
          Assign Label
        </Button>
      </Stack>

      {error && <Alert severity="error" sx={{ mb: 2 }} onClose={() => setError('')}>{error}</Alert>}

      <Stack spacing={1.5}>
        {labels.map((label: any) => (
          <Paper key={label.id} sx={{ p: 2 }} variant="outlined">
            <Stack direction="row" justifyContent="space-between" alignItems="center">
              <Stack direction="row" spacing={1.5} alignItems="center">
                <Box sx={{ width: 16, height: 16, borderRadius: '50%', bgcolor: label.color || '#6366f1' }} />
                <Typography variant="subtitle2" fontWeight={600}>{label.name || label.label}</Typography>
                <Chip label={label.id} size="small" variant="outlined" sx={{ fontFamily: 'monospace', fontSize: 11 }} />
              </Stack>
              <Stack direction="row" spacing={1} alignItems="center">
                <IconButton size="small" color="error" onClick={() => handleRemoveLabel(chatId || label.id, label.id)}>
                  <Trash2 size={14} />
                </IconButton>
              </Stack>
            </Stack>
          </Paper>
        ))}
        {labels.length === 0 && (
          <Paper sx={{ p: 4, textAlign: 'center' }} variant="outlined">
            <Tag size={48} style={{ color: '#d1d5db', marginBottom: 8 }} />
            <Typography color="text.secondary">No labels found</Typography>
          </Paper>
        )}
      </Stack>

      <Dialog open={assignOpen} onClose={() => setAssignOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle>
          <Stack direction="row" alignItems="center" spacing={1}>
            <MessageSquare size={20} />
            <Typography variant="h6">Assign Label to Chat</Typography>
          </Stack>
        </DialogTitle>
        <DialogContent dividers>
          <Stack spacing={2} mt={1}>
            <TextField
              size="small"
              label="Chat ID"
              value={chatId}
              onChange={(e) => setChatId(e.target.value)}
              fullWidth
              placeholder="e.g. 1234567890@c.us"
            />
            <FormControl size="small" fullWidth>
              <InputLabel>Label</InputLabel>
              <Select value={selectedLabel} label="Label" onChange={(e) => setSelectedLabel(e.target.value)}>
                {labels.map((l: any) => (
                  <MenuItem key={l.id} value={l.id}>{l.name || l.label}</MenuItem>
                ))}
              </Select>
            </FormControl>
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setAssignOpen(false)} color="inherit" startIcon={<X size={16} />}>Cancel</Button>
          <Button variant="contained" color="success" onClick={handleAssignLabel} startIcon={<Save size={16} />}>Assign</Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
