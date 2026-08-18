'use client';

import { useState, useEffect, useCallback } from 'react';
import {
  Box, Typography, Button, Paper, Stack, IconButton, Chip, Alert, TextField, Dialog,
  DialogTitle, DialogContent, DialogActions, Tab, Tabs, Card, CardContent,
} from '@mui/material';
import { Puzzle, Plus, Trash2, X, Save, Power, PowerOff, Settings, RefreshCw, Heart, ExternalLink, Download } from 'lucide-react';

export default function PluginsPage() {
  const [tab, setTab] = useState(0);
  const [plugins, setPlugins] = useState<any[]>([]);
  const [error, setError] = useState('');
  const [installOpen, setInstallOpen] = useState(false);
  const [installUrl, setInstallUrl] = useState('');
  const [pluginName, setPluginName] = useState('');
  const [configOpen, setConfigOpen] = useState(false);
  const [configPlugin, setConfigPlugin] = useState<any>(null);
  const [configData, setConfigData] = useState('{}');
  const [healthData, setHealthData] = useState<any>(null);
  const [healthOpen, setHealthOpen] = useState(false);

  const loadPlugins = useCallback(async () => {
    try {
      const res = await fetch('/api/whatsapp/plugins');
      const json = await res.json();
      if (json.success) setPlugins(Array.isArray(json.data) ? json.data : []);
    } catch {
      setError('Failed to load plugins');
    }
  }, []);

  useEffect(() => { loadPlugins(); }, [loadPlugins]);

  const handleInstall = async () => {
    if (!pluginName) return;
    try {
      const res = await fetch('/api/whatsapp/plugins', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: pluginName }),
      });
      const json = await res.json();
      if (!json.success) throw new Error(json.error?.message);
      setInstallOpen(false);
      setPluginName('');
      await loadPlugins();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to install plugin');
    }
  };

  const handleInstallUrl = async () => {
    if (!installUrl) return;
    try {
      const res = await fetch('/api/whatsapp/plugins/install-url', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: installUrl }),
      });
      const json = await res.json();
      if (!json.success) throw new Error(json.error?.message);
      setInstallOpen(false);
      setInstallUrl('');
      await loadPlugins();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to install plugin from URL');
    }
  };

  const handleToggle = async (id: string, currentStatus: string) => {
    const action = currentStatus === 'ACTIVE' ? 'disable' : 'enable';
    try {
      const res = await fetch(`/api/whatsapp/plugins/${id}/${action}`, { method: 'POST' });
      const json = await res.json();
      if (!json.success) throw new Error(json.error?.message);
      await loadPlugins();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to toggle plugin');
    }
  };

  const handleUninstall = async (id: string) => {
    if (!confirm('Uninstall this plugin?')) return;
    try {
      const res = await fetch(`/api/whatsapp/plugins/${id}`, { method: 'DELETE' });
      const json = await res.json();
      if (!json.success) throw new Error(json.error?.message);
      await loadPlugins();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to uninstall plugin');
    }
  };

  const openConfig = async (plugin: any) => {
    setConfigPlugin(plugin);
    setConfigData(JSON.stringify(plugin.config || {}, null, 2));
    setConfigOpen(true);
  };

  const handleSaveConfig = async () => {
    if (!configPlugin) return;
    try {
      const parsed = JSON.parse(configData);
      const res = await fetch(`/api/whatsapp/plugins/${configPlugin.id}/config`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(parsed),
      });
      const json = await res.json();
      if (!json.success) throw new Error(json.error?.message);
      setConfigOpen(false);
      await loadPlugins();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save config');
    }
  };

  const checkHealth = async (id: string) => {
    try {
      const res = await fetch(`/api/whatsapp/plugins/${id}/health`);
      const json = await res.json();
      if (json.success) {
        setHealthData(json.data);
        setHealthOpen(true);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Health check failed');
    }
  };

  const handleUpdate = async (id: string) => {
    try {
      const res = await fetch(`/api/whatsapp/plugins/${id}/update`, { method: 'POST' });
      const json = await res.json();
      if (!json.success) throw new Error(json.error?.message);
      await loadPlugins();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Update failed');
    }
  };

  const activePlugins = tab === 0 ? plugins : tab === 1 ? plugins.filter((p: any) => p.status === 'ACTIVE') : plugins.filter((p: any) => p.status !== 'ACTIVE');

  return (
    <Box sx={{ p: 3, maxWidth: 1000 }}>
      <Stack direction="row" justifyContent="space-between" alignItems="center" mb={3}>
        <Stack direction="row" alignItems="center" spacing={1.5}>
          <Puzzle size={28} />
          <Typography variant="h5" fontWeight={700}>Plugins</Typography>
        </Stack>
        <Stack direction="row" spacing={1}>
          <Button variant="outlined" size="small" startIcon={<ExternalLink size={14} />} onClick={() => { setInstallUrl(''); setPluginName(''); setInstallOpen(true); }}>
            Install
          </Button>
          <Button variant="contained" color="success" size="small" startIcon={<Plus size={14} />} onClick={() => { setInstallUrl(''); setPluginName(''); setInstallOpen(true); }}>
            Add Plugin
          </Button>
        </Stack>
      </Stack>

      {error && <Alert severity="error" sx={{ mb: 2 }} onClose={() => setError('')}>{error}</Alert>}

      <Tabs value={tab} onChange={(_, v) => setTab(v)} sx={{ mb: 2 }}>
        <Tab label="All" />
        <Tab label="Active" />
        <Tab label="Inactive" />
      </Tabs>

      <Stack spacing={2}>
        {activePlugins.map((plugin: any) => (
          <Card key={plugin.id} variant="outlined">
            <CardContent>
              <Stack direction="row" justifyContent="space-between" alignItems="flex-start">
                <Box>
                  <Stack direction="row" spacing={1} alignItems="center" mb={0.5}>
                    <Typography variant="subtitle1" fontWeight={600}>{plugin.name}</Typography>
                    <Chip
                      label={plugin.status}
                      size="small"
                      color={plugin.status === 'ACTIVE' ? 'success' : plugin.status === 'ERROR' ? 'error' : 'default'}
                    />
                    {plugin.version && <Chip label={`v${plugin.version}`} size="small" variant="outlined" />}
                  </Stack>
                  {plugin.scope && <Typography variant="caption" color="text.secondary">Scope: {plugin.scope}</Typography>}
                  {plugin.sessions && plugin.sessions.length > 0 && (
                    <Stack direction="row" spacing={0.5} mt={0.5} flexWrap="wrap">
                      {plugin.sessions?.map((s: string) => <Chip key={s} label={s} size="small" variant="outlined" sx={{ fontSize: 10 }} />)}
                    </Stack>
                  )}
                </Box>
                <Stack direction="row">
                  <IconButton size="small" onClick={() => handleToggle(plugin.id, plugin.status)}>
                    {plugin.status === 'ACTIVE' ? <PowerOff size={16} color="#ef4444" /> : <Power size={16} color="#22c55e" />}
                  </IconButton>
                  <IconButton size="small" onClick={() => openConfig(plugin)}><Settings size={16} /></IconButton>
                  <IconButton size="small" onClick={() => checkHealth(plugin.id)}><Heart size={16} /></IconButton>
                  <IconButton size="small" onClick={() => handleUpdate(plugin.id)}><RefreshCw size={16} /></IconButton>
                  <IconButton size="small" color="error" onClick={() => handleUninstall(plugin.id)}><Trash2 size={16} /></IconButton>
                </Stack>
              </Stack>
            </CardContent>
          </Card>
        ))}
        {activePlugins.length === 0 && (
          <Paper sx={{ p: 4, textAlign: 'center' }} variant="outlined">
            <Puzzle size={48} style={{ color: '#d1d5db', marginBottom: 8 }} />
            <Typography color="text.secondary">No plugins found</Typography>
            <Typography variant="caption" color="text.disabled">Install plugins from the catalog or by URL</Typography>
          </Paper>
        )}
      </Stack>

      <Dialog open={installOpen} onClose={() => setInstallOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle>
          <Stack direction="row" alignItems="center" spacing={1}>
            <Plus size={20} />
            <Typography variant="h6">Install Plugin</Typography>
          </Stack>
        </DialogTitle>
        <DialogContent dividers>
          <Stack spacing={2} mt={1}>
            <TextField size="small" label="Plugin Name" value={pluginName} onChange={(e) => setPluginName(e.target.value)} fullWidth placeholder="e.g. my-plugin" />
            <Typography variant="caption" color="text.secondary" textAlign="center">— or —</Typography>
            <TextField size="small" label="Install from URL" value={installUrl} onChange={(e) => setInstallUrl(e.target.value)} fullWidth placeholder="https://example.com/plugin.zip" />
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setInstallOpen(false)} color="inherit" startIcon={<X size={16} />}>Cancel</Button>
          <Button variant="contained" color="success" onClick={installUrl ? handleInstallUrl : handleInstall} startIcon={<Download size={16} />}>
            Install
          </Button>
        </DialogActions>
      </Dialog>

      <Dialog open={configOpen} onClose={() => setConfigOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle>
          <Stack direction="row" alignItems="center" spacing={1}>
            <Settings size={20} />
            <Typography variant="h6">{configPlugin?.name} — Config</Typography>
          </Stack>
        </DialogTitle>
        <DialogContent dividers>
          <TextField multiline rows={12} value={configData} onChange={(e) => setConfigData(e.target.value)} fullWidth sx={{ fontFamily: 'monospace', fontSize: 13 }} />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setConfigOpen(false)} color="inherit" startIcon={<X size={16} />}>Cancel</Button>
          <Button variant="contained" color="success" onClick={handleSaveConfig} startIcon={<Save size={16} />}>Save</Button>
        </DialogActions>
      </Dialog>

      <Dialog open={healthOpen} onClose={() => setHealthOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle>
          <Stack direction="row" alignItems="center" spacing={1}>
            <Heart size={20} />
            <Typography variant="h6">Plugin Health</Typography>
          </Stack>
        </DialogTitle>
        <DialogContent dividers>
          <pre style={{ fontSize: 13, fontFamily: 'monospace', whiteSpace: 'pre-wrap' }}>{JSON.stringify(healthData, null, 2)}</pre>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setHealthOpen(false)} color="inherit" startIcon={<X size={16} />}>Close</Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
