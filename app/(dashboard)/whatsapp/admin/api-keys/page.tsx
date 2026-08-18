'use client';

import { useState, useEffect, useCallback } from 'react';
import {
  Box, Typography, Button, Paper, Stack, IconButton, Chip, Alert, TextField, Dialog,
  DialogTitle, DialogContent, DialogActions, Table, TableBody, TableCell, TableContainer,
  TableHead, TableRow, FormControl, InputLabel, Select, MenuItem, Tooltip,
} from '@mui/material';
import { KeyRound, Plus, Trash2, X, Save, Copy, Eye, EyeOff, Ban } from 'lucide-react';

export default function ApiKeysPage() {
  const [keys, setKeys] = useState<any[]>([]);
  const [localKeys, setLocalKeys] = useState<any[]>([]);
  const [error, setError] = useState('');
  const [createOpen, setCreateOpen] = useState(false);
  const [formData, setFormData] = useState({ name: '', role: 'operator', allowedIps: '', allowedSessions: '', expiresAt: '' });
  const [createdKey, setCreatedKey] = useState<string | null>(null);
  const [showKey, setShowKey] = useState(false);

  const loadKeys = useCallback(async () => {
    try {
      const res = await fetch('/api/whatsapp/auth/api-keys');
      const json = await res.json();
      if (json.success) {
        setKeys(Array.isArray(json.data?.remote) ? json.data.remote : []);
        setLocalKeys(Array.isArray(json.data?.local) ? json.data.local : []);
      }
    } catch {
      setError('Failed to load API keys');
    }
  }, []);

  useEffect(() => { loadKeys(); }, [loadKeys]);

  const handleCreate = async () => {
    if (!formData.name) return;
    try {
      const payload: Record<string, unknown> = {
        name: formData.name,
        role: formData.role,
      };
      if (formData.allowedIps) payload.allowedIps = formData.allowedIps.split(',').map((s: string) => s.trim());
      if (formData.allowedSessions) payload.allowedSessions = formData.allowedSessions.split(',').map((s: string) => s.trim());
      if (formData.expiresAt) payload.expiresAt = formData.expiresAt;

      const res = await fetch('/api/whatsapp/auth/api-keys', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!json.success) throw new Error(json.error?.message);

      const keyValue = json.data?.key || json.data?.apiKey || '';
      setCreatedKey(keyValue);
      setFormData({ name: '', role: 'operator', allowedIps: '', allowedSessions: '', expiresAt: '' });
      await loadKeys();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create API key');
    }
  };

  const handleRevoke = async (id: string) => {
    if (!confirm('Revoke this API key? This cannot be undone.')) return;
    try {
      const res = await fetch(`/api/whatsapp/auth/api-keys/${id}/revoke`, { method: 'POST' });
      const json = await res.json();
      if (!json.success) throw new Error(json.error?.message);
      await loadKeys();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to revoke API key');
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Delete this API key permanently?')) return;
    try {
      const res = await fetch(`/api/whatsapp/auth/api-keys/${id}`, { method: 'DELETE' });
      const json = await res.json();
      if (!json.success) throw new Error(json.error?.message);
      await loadKeys();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete API key');
    }
  };

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
  };

  const allKeys = [
    ...keys.map((k: any) => ({ ...k, source: 'remote' })),
    ...localKeys.map((k: any) => ({ ...k, source: 'local', id: k._id })),
  ];

  return (
    <Box sx={{ p: 3, maxWidth: 1000 }}>
      <Stack direction="row" justifyContent="space-between" alignItems="center" mb={3}>
        <Stack direction="row" alignItems="center" spacing={1.5}>
          <KeyRound size={28} />
          <Typography variant="h5" fontWeight={700}>API Keys</Typography>
        </Stack>
        <Button variant="contained" color="success" startIcon={<Plus size={16} />} onClick={() => { setCreatedKey(null); setCreateOpen(true); }}>
          Create Key
        </Button>
      </Stack>

      {error && <Alert severity="error" sx={{ mb: 2 }} onClose={() => setError('')}>{error}</Alert>}

      {createdKey && (
        <Alert severity="success" sx={{ mb: 2 }} onClose={() => setCreatedKey(null)}>
          <Typography variant="body2" fontWeight={600} mb={1}>API Key Created — Copy it now, it won&apos;t be shown again!</Typography>
          <Stack direction="row" spacing={1} alignItems="center">
            <TextField size="small" value={createdKey} type={showKey ? 'text' : 'password'} sx={{ '& input': { fontFamily: 'monospace', fontSize: 13 }, flex: 1 }} />
            <IconButton size="small" onClick={() => setShowKey(!showKey)}>{showKey ? <EyeOff size={16} /> : <Eye size={16} />}</IconButton>
            <Button size="small" variant="outlined" startIcon={<Copy size={14} />} onClick={() => copyToClipboard(createdKey)}>Copy</Button>
          </Stack>
        </Alert>
      )}

      <TableContainer component={Paper} variant="outlined">
        <Table size="small">
          <TableHead>
            <TableRow>
              <TableCell>Name</TableCell>
              <TableCell>Prefix</TableCell>
              <TableCell>Role</TableCell>
              <TableCell>Status</TableCell>
              <TableCell>Expires</TableCell>
              <TableCell>Last Used</TableCell>
              <TableCell align="right">Actions</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {allKeys.map((key: any) => (
              <TableRow key={(key.id || key._id) as string}>
                <TableCell>
                  <Typography variant="body2" fontWeight={500}>{key.name}</Typography>
                </TableCell>
                <TableCell>
                  <Chip label={key.keyPrefix || 'N/A'} size="small" variant="outlined" sx={{ fontFamily: 'monospace' }} />
                </TableCell>
                <TableCell>
                  <Chip label={key.role} size="small" color={key.role === 'admin' ? 'error' : 'primary'} />
                </TableCell>
                <TableCell>
                  <Chip label={key.isActive ? 'Active' : 'Revoked'} size="small" color={key.isActive ? 'success' : 'default'} />
                </TableCell>
                <TableCell>
                  <Typography variant="caption">{key.expiresAt ? new Date(key.expiresAt).toLocaleDateString() : 'Never'}</Typography>
                </TableCell>
                <TableCell>
                  <Typography variant="caption">{key.lastUsedAt ? new Date(key.lastUsedAt).toLocaleDateString() : 'Never'}</Typography>
                </TableCell>
                <TableCell align="right">
                  <Stack direction="row" justifyContent="flex-end">
                    {key.isActive && (
                      <Tooltip title="Revoke">
                        <IconButton size="small" onClick={() => handleRevoke(key.id || key._id)}><Ban size={14} /></IconButton>
                      </Tooltip>
                    )}
                    <Tooltip title="Delete">
                      <IconButton size="small" color="error" onClick={() => handleDelete(key.id || key._id)}><Trash2 size={14} /></IconButton>
                    </Tooltip>
                  </Stack>
                </TableCell>
              </TableRow>
            ))}
            {allKeys.length === 0 && (
              <TableRow>
                <TableCell colSpan={7} align="center">
                  <Typography color="text.secondary" py={2}>No API keys found</Typography>
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </TableContainer>

      <Dialog open={createOpen} onClose={() => setCreateOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle>
          <Stack direction="row" alignItems="center" spacing={1}>
            <KeyRound size={20} />
            <Typography variant="h6">Create API Key</Typography>
          </Stack>
        </DialogTitle>
        <DialogContent dividers>
          <Stack spacing={2} mt={1}>
            <TextField size="small" label="Name" value={formData.name} onChange={(e) => setFormData({ ...formData, name: e.target.value })} fullWidth required />
            <FormControl size="small" fullWidth>
              <InputLabel>Role</InputLabel>
              <Select value={formData.role} label="Role" onChange={(e) => setFormData({ ...formData, role: e.target.value })}>
                <MenuItem value="admin">Admin</MenuItem>
                <MenuItem value="operator">Operator</MenuItem>
              </Select>
            </FormControl>
            <TextField size="small" label="Allowed IPs (comma separated)" value={formData.allowedIps} onChange={(e) => setFormData({ ...formData, allowedIps: e.target.value })} fullWidth />
            <TextField size="small" label="Allowed Sessions (comma separated)" value={formData.allowedSessions} onChange={(e) => setFormData({ ...formData, allowedSessions: e.target.value })} fullWidth />
            <TextField size="small" label="Expires At" type="date" value={formData.expiresAt} onChange={(e) => setFormData({ ...formData, expiresAt: e.target.value })} fullWidth InputLabelProps={{ shrink: true }} />
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setCreateOpen(false)} color="inherit" startIcon={<X size={16} />}>Cancel</Button>
          <Button variant="contained" color="success" onClick={handleCreate} startIcon={<Save size={16} />}>Create</Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
