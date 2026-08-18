'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  Box, Paper, Stack, Typography, TextField, Button, MenuItem,
  CircularProgress, Alert,
} from '@mui/material';
import { ArrowLeft, Plus } from 'lucide-react';

export default function NewSessionPage() {
  const router = useRouter();
  const [name, setName] = useState('');
  const [proxyUrl, setProxyUrl] = useState('');
  const [proxyType, setProxyType] = useState('http');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError('Session name is required');
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const body: Record<string, unknown> = { name: name.trim() };
      if (proxyUrl.trim()) {
        body.config = { proxyUrl: proxyUrl.trim() };
        body.proxyType = proxyType;
      }

      const res = await fetch('/api/whatsapp/sessions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const json = await res.json();

      if (!json.success) {
        throw new Error(json.error?.message || 'Failed to create session');
      }

      router.push('/whatsapp/sessions');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create session');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Box sx={{ maxWidth: 600 }}>
      <Stack direction="row" alignItems="center" spacing={1} mb={3}>
        <Button
          variant="text"
          startIcon={<ArrowLeft size={16} />}
          onClick={() => router.push('/whatsapp/sessions')}
        >
          Back
        </Button>
        <Typography variant="h6" fontWeight={600}>New Session</Typography>
      </Stack>

      <Paper variant="outlined" sx={{ p: 3 }}>
        <form onSubmit={handleSubmit}>
          <Stack spacing={3}>
            <TextField
              label="Session Name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
              fullWidth
              placeholder="My WhatsApp Session"
              disabled={loading}
            />

            <TextField
              label="Proxy URL (optional)"
              value={proxyUrl}
              onChange={(e) => setProxyUrl(e.target.value)}
              fullWidth
              placeholder="http://proxy.example.com:8080"
              disabled={loading}
            />

            <TextField
              select
              label="Proxy Type"
              value={proxyType}
              onChange={(e) => setProxyType(e.target.value)}
              fullWidth
              disabled={loading || !proxyUrl.trim()}
            >
              <MenuItem value="http">HTTP</MenuItem>
              <MenuItem value="socks">SOCKS</MenuItem>
            </TextField>

            {error && <Alert severity="error">{error}</Alert>}

            <Stack direction="row" spacing={2} justifyContent="flex-end">
              <Button
                variant="outlined"
                onClick={() => router.push('/whatsapp/sessions')}
                disabled={loading}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                variant="contained"
                startIcon={loading ? <CircularProgress size={16} /> : <Plus size={16} />}
                disabled={loading}
              >
                {loading ? 'Creating...' : 'Create Session'}
              </Button>
            </Stack>
          </Stack>
        </form>
      </Paper>
    </Box>
  );
}
