'use client';

import { useState, useEffect, useCallback } from 'react';
import {
  Box, Typography, Button, Paper, Stack, Chip, Alert, TextField, Dialog, DialogTitle,
  DialogContent, DialogActions, Card, CardContent, Grid, IconButton, Tab, Tabs,
} from '@mui/material';
import { Server, Settings, RefreshCw, Download, Upload, Power, X, Save } from 'lucide-react';

export default function InfraPage() {
  const [tab, setTab] = useState(0);
  const [status, setStatus] = useState<any>(null);
  const [config, setConfig] = useState<any>(null);
  const [engines, setEngines] = useState<any[]>([]);
  const [currentEngine, setCurrentEngine] = useState<any>(null);
  const [error, setError] = useState('');
  const [configOpen, setConfigOpen] = useState(false);
  const [configData, setConfigData] = useState('{}');
  const [exportData, setExportData] = useState<any>(null);
  const [importOpen, setImportOpen] = useState(false);
  const [importJson, setImportJson] = useState('');
  const [storageCount, setStorageCount] = useState<any>(null);

  const loadData = useCallback(async () => {
    try {
      const [statusRes, configRes, enginesRes, currentRes, storageRes] = await Promise.all([
        fetch('/api/whatsapp/infra'),
        fetch('/api/whatsapp/infra/config'),
        fetch('/api/whatsapp/infra/engines'),
        fetch('/api/whatsapp/infra/engines?current=true'),
        fetch('/api/whatsapp/infra/storage/files/count'),
      ]);
      const statusJson = await statusRes.json();
      const configJson = await configRes.json();
      const enginesJson = await enginesRes.json();
      const currentJson = await currentRes.json();
      const storageJson = await storageRes.json();

      if (statusJson.success) setStatus(statusJson.data);
      if (configJson.success) { setConfig(configJson.data); setConfigData(JSON.stringify(configJson.data, null, 2)); }
      if (enginesJson.success) setEngines(Array.isArray(enginesJson.data) ? enginesJson.data : []);
      if (currentJson.success) setCurrentEngine(currentJson.data);
      if (storageJson.success) setStorageCount(storageJson.data);
    } catch {
      setError('Failed to load infra data');
    }
  }, []);

  useEffect(() => { loadData(); }, [loadData]);

  const handleSaveConfig = async () => {
    try {
      const parsed = JSON.parse(configData);
      const res = await fetch('/api/whatsapp/infra/config', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(parsed),
      });
      const json = await res.json();
      if (!json.success) throw new Error(json.error?.message);
      setConfigOpen(false);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save config');
    }
  };

  const handleRestart = async () => {
    if (!confirm('Restart the OpenWA server? This may disrupt active sessions.')) return;
    try {
      const res = await fetch('/api/whatsapp/infra/restart', { method: 'POST' });
      const json = await res.json();
      if (!json.success) throw new Error(json.error?.message);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Restart failed');
    }
  };

  const handleExportData = async () => {
    try {
      const res = await fetch('/api/whatsapp/infra/export-data');
      const json = await res.json();
      if (json.success) setExportData(json.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Export failed');
    }
  };

  const handleImportData = async () => {
    try {
      const parsed = JSON.parse(importJson);
      const res = await fetch('/api/whatsapp/infra/import-data', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(parsed),
      });
      const json = await res.json();
      if (!json.success) throw new Error(json.error?.message);
      setImportOpen(false);
      setImportJson('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Import failed');
    }
  };

  const handleExportStorage = async () => {
    try {
      const res = await fetch('/api/whatsapp/infra/storage/export');
      const json = await res.json();
      if (json.success) setExportData(json.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Storage export failed');
    }
  };

  return (
    <Box sx={{ p: 3, maxWidth: 1000 }}>
      <Stack direction="row" justifyContent="space-between" alignItems="center" mb={3}>
        <Stack direction="row" alignItems="center" spacing={1.5}>
          <Server size={28} />
          <Typography variant="h5" fontWeight={700}>Infrastructure</Typography>
        </Stack>
        <Stack direction="row" spacing={1}>
          <Button variant="outlined" color="error" size="small" startIcon={<Power size={14} />} onClick={handleRestart}>Restart</Button>
          <IconButton onClick={loadData}><RefreshCw size={18} /></IconButton>
        </Stack>
      </Stack>

      {error && <Alert severity="error" sx={{ mb: 2 }} onClose={() => setError('')}>{error}</Alert>}

      <Tabs value={tab} onChange={(_, v) => setTab(v)} sx={{ mb: 2 }}>
        <Tab label="Overview" />
        <Tab label="Engine" />
        <Tab label="Config" />
        <Tab label="Data" />
        <Tab label="Storage" />
      </Tabs>

      {tab === 0 && (
        <Stack spacing={2}>
          <Grid container spacing={2}>
            <Grid size={{ xs: 12, sm: 6, md: 3 }}>
              <Card variant="outlined">
                <CardContent>
                  <Typography variant="caption" color="text.secondary">Status</Typography>
                  <Chip label={status?.status || status?.state || 'Unknown'} size="small" color={status?.status === 'running' || status?.state === 'running' ? 'success' : 'default'} sx={{ mt: 0.5 }} />
                </CardContent>
              </Card>
            </Grid>
            <Grid size={{ xs: 12, sm: 6, md: 3 }}>
              <Card variant="outlined">
                <CardContent>
                  <Typography variant="caption" color="text.secondary">Engine</Typography>
                  <Typography variant="h6">{currentEngine?.name || currentEngine?.type || 'N/A'}</Typography>
                </CardContent>
              </Card>
            </Grid>
            <Grid size={{ xs: 12, sm: 6, md: 3 }}>
              <Card variant="outlined">
                <CardContent>
                  <Typography variant="caption" color="text.secondary">Uptime</Typography>
                  <Typography variant="h6">{status?.uptime || status?.runningSince || 'N/A'}</Typography>
                </CardContent>
              </Card>
            </Grid>
            <Grid size={{ xs: 12, sm: 6, md: 3 }}>
              <Card variant="outlined">
                <CardContent>
                  <Typography variant="caption" color="text.secondary">Files</Typography>
                  <Typography variant="h6">{storageCount?.count ?? storageCount?.fileCount ?? 'N/A'}</Typography>
                </CardContent>
              </Card>
            </Grid>
          </Grid>
          <Paper sx={{ p: 2 }} variant="outlined">
            <pre style={{ fontSize: 13, fontFamily: 'monospace', whiteSpace: 'pre-wrap', maxHeight: 400, overflow: 'auto' }}>{JSON.stringify(status, null, 2)}</pre>
          </Paper>
        </Stack>
      )}

      {tab === 1 && (
        <Stack spacing={2}>
          <Paper sx={{ p: 2 }} variant="outlined">
            <Typography variant="subtitle2" fontWeight={600} mb={1}>Current Engine</Typography>
            <pre style={{ fontSize: 13, fontFamily: 'monospace', whiteSpace: 'pre-wrap' }}>{JSON.stringify(currentEngine, null, 2)}</pre>
          </Paper>
          <Paper sx={{ p: 2 }} variant="outlined">
            <Typography variant="subtitle2" fontWeight={600} mb={1}>Available Engines</Typography>
            {engines.map((engine: any) => (
              <Stack key={engine.name || engine.id} direction="row" spacing={1} alignItems="center" sx={{ py: 0.5 }}>
                <Chip label={engine.name || engine.id} size="small" color={currentEngine?.name === engine.name ? 'success' : 'default'} />
                {engine.version && <Typography variant="caption" color="text.secondary">v{engine.version}</Typography>}
              </Stack>
            ))}
            {engines.length === 0 && <Typography color="text.secondary">No engines available</Typography>}
          </Paper>
        </Stack>
      )}

      {tab === 2 && (
        <Paper sx={{ p: 2 }} variant="outlined">
          <Stack direction="row" justifyContent="space-between" mb={1}>
            <Typography variant="subtitle2" fontWeight={600}>Configuration</Typography>
            <Button size="small" variant="outlined" startIcon={<Settings size={14} />} onClick={() => setConfigOpen(true)}>Edit</Button>
          </Stack>
          <pre style={{ fontSize: 13, fontFamily: 'monospace', whiteSpace: 'pre-wrap', maxHeight: 500, overflow: 'auto' }}>{JSON.stringify(config, null, 2)}</pre>
        </Paper>
      )}

      {tab === 3 && (
        <Stack spacing={2}>
          <Card variant="outlined">
            <CardContent>
              <Stack direction="row" justifyContent="space-between" alignItems="center">
                <Box>
                  <Typography variant="subtitle2" fontWeight={600}>Export Data</Typography>
                  <Typography variant="caption" color="text.secondary">Download all server data as JSON</Typography>
                </Box>
                <Button variant="contained" size="small" startIcon={<Download size={14} />} onClick={handleExportData}>Export</Button>
              </Stack>
            </CardContent>
          </Card>
          <Card variant="outlined">
            <CardContent>
              <Stack direction="row" justifyContent="space-between" alignItems="center">
                <Box>
                  <Typography variant="subtitle2" fontWeight={600}>Import Data</Typography>
                  <Typography variant="caption" color="text.secondary">Import data from a JSON export file</Typography>
                </Box>
                <Button variant="outlined" size="small" startIcon={<Upload size={14} />} onClick={() => setImportOpen(true)}>Import</Button>
              </Stack>
            </CardContent>
          </Card>
          {exportData && (
            <Paper sx={{ p: 2 }} variant="outlined">
              <Typography variant="subtitle2" fontWeight={600} mb={1}>Exported Data</Typography>
              <pre style={{ fontSize: 13, fontFamily: 'monospace', whiteSpace: 'pre-wrap', maxHeight: 400, overflow: 'auto' }}>{JSON.stringify(exportData, null, 2)}</pre>
            </Paper>
          )}
        </Stack>
      )}

      {tab === 4 && (
        <Stack spacing={2}>
          {storageCount && (
            <Card variant="outlined">
              <CardContent>
                <Typography variant="subtitle2" fontWeight={600}>Storage Files</Typography>
                <Typography variant="h3">{storageCount.count ?? storageCount.fileCount ?? 0}</Typography>
              </CardContent>
            </Card>
          )}
          <Card variant="outlined">
            <CardContent>
              <Stack direction="row" justifyContent="space-between" alignItems="center">
                <Box>
                  <Typography variant="subtitle2" fontWeight={600}>Export Storage</Typography>
                  <Typography variant="caption" color="text.secondary">Export stored files</Typography>
                </Box>
                <Button variant="contained" size="small" startIcon={<Download size={14} />} onClick={handleExportStorage}>Export</Button>
              </Stack>
            </CardContent>
          </Card>
          <Card variant="outlined">
            <CardContent>
              <Stack direction="row" justifyContent="space-between" alignItems="center">
                <Box>
                  <Typography variant="subtitle2" fontWeight={600}>Import Storage</Typography>
                  <Typography variant="caption" color="text.secondary">Import storage from URL</Typography>
                </Box>
                <Button variant="outlined" size="small" startIcon={<Upload size={14} />} onClick={() => setImportOpen(true)}>Import</Button>
              </Stack>
            </CardContent>
          </Card>
        </Stack>
      )}

      <Dialog open={configOpen} onClose={() => setConfigOpen(false)} maxWidth="md" fullWidth>
        <DialogTitle>
          <Stack direction="row" alignItems="center" spacing={1}>
            <Settings size={20} />
            <Typography variant="h6">Infrastructure Config</Typography>
          </Stack>
        </DialogTitle>
        <DialogContent dividers>
          <TextField multiline rows={20} value={configData} onChange={(e) => setConfigData(e.target.value)} fullWidth sx={{ '& textarea': { fontFamily: 'monospace', fontSize: 13 } }} />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setConfigOpen(false)} color="inherit" startIcon={<X size={16} />}>Cancel</Button>
          <Button variant="contained" color="success" onClick={handleSaveConfig} startIcon={<Save size={16} />}>Save</Button>
        </DialogActions>
      </Dialog>

      <Dialog open={importOpen} onClose={() => setImportOpen(false)} maxWidth="md" fullWidth>
        <DialogTitle>
          <Stack direction="row" alignItems="center" spacing={1}>
            <Upload size={20} />
            <Typography variant="h6">Import Data</Typography>
          </Stack>
        </DialogTitle>
        <DialogContent dividers>
          <TextField multiline rows={16} value={importJson} onChange={(e) => setImportJson(e.target.value)} fullWidth placeholder="Paste JSON data here..." sx={{ '& textarea': { fontFamily: 'monospace', fontSize: 13 } }} />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setImportOpen(false)} color="inherit" startIcon={<X size={16} />}>Cancel</Button>
          <Button variant="contained" color="success" onClick={handleImportData} startIcon={<Save size={16} />}>Import</Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
