'use client';

import { useState, useRef, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import {
  Box, Typography, Paper, Stack, Button, TextField, MenuItem,
  CircularProgress, Table, TableBody, TableCell, TableContainer, TableHead,
  TableRow, Alert, Stepper, Step, StepLabel, FormControl, InputLabel, Select,
} from '@mui/material';
import { ArrowLeft, Upload, Send, Clock } from 'lucide-react';
import { useAgentSession } from '@/hooks/useAgentSession';

interface Recipient {
  phone: string;
  [key: string]: string;
}

export default function NewCampaignPage() {
  const router = useRouter();
  const session = useAgentSession();

  const [activeStep, setActiveStep] = useState(0);
  const [recipients, setRecipients] = useState<Recipient[]>([]);
  const [csvHeaders, setCsvHeaders] = useState<string[]>([]);
  const [phoneColumn, setPhoneColumn] = useState('');
  const [templateName, setTemplateName] = useState('');
  const [templates, setTemplates] = useState<{ id: string; name: string }[]>([]);
  const [templatesLoaded, setTemplatesLoaded] = useState(false);
  const [scheduledAt, setScheduledAt] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);

  const loadTemplates = useCallback(async () => {
    if (templatesLoaded) return;
    try {
      const res = await fetch('/api/whatsapp/templates');
      const json = await res.json();
      if (json.success) setTemplates(json.data || []);
    } catch {
      console.error('Failed to load templates');
    }
    setTemplatesLoaded(true);
  }, [templatesLoaded]);

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError('');

    const reader = new FileReader();
    reader.onload = (evt) => {
      const text = evt.target?.result as string;
      const lines = text.split('\n').filter((l) => l.trim());
      if (lines.length < 2) {
        setError('CSV must have at least a header row and one data row');
        return;
      }
      const headers = lines[0].split(',').map((h) => h.trim());
      setCsvHeaders(headers);
      setPhoneColumn(headers[0] || '');

      const rows: Recipient[] = [];
      for (let i = 1; i < lines.length; i++) {
        const vals = lines[i].split(',').map((v) => v.trim());
        if (vals.length >= 1 && vals[0]) {
          const row: Recipient = { phone: vals[0] };
          headers.forEach((h, idx) => {
            if (idx > 0) row[h] = vals[idx] || '';
          });
          rows.push(row);
        }
      }
      setRecipients(rows);
      setActiveStep(1);
    };
    reader.readAsText(file);
  };

  const handleSubmit = async () => {
    if (recipients.length === 0) {
      setError('No recipients loaded');
      return;
    }
    setSending(true);
    setError('');

    try {
      const messages = recipients.map((r) => ({
        chatId: r[phoneColumn] || r.phone,
        type: templateName ? 'template' as const : 'text' as const,
        content: templateName
          ? { templateName, vars: { ...r } }
          : { text: `Campaign message` },
      }));

      const res = await fetch('/api/whatsapp/messages/send-bulk', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages,
          scheduledAt: scheduledAt || undefined,
        }),
      });
      const json = await res.json();
      if (!json.success) {
        setError(json.error?.message || 'Failed to send campaign');
        setSending(false);
        return;
      }
      router.push('/whatsapp/campaigns');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to send campaign');
    }
    setSending(false);
  };

  if (!session.hasSession) {
    return (
      <Box sx={{ p: 3, maxWidth: 720, mx: 'auto' }}>
        <Paper sx={{ p: 4, textAlign: 'center' }} variant="outlined">
          <Send size={48} style={{ color: '#d1d5db', marginBottom: 8 }} />
          <Typography color="text.secondary">Connect WhatsApp to create campaigns.</Typography>
        </Paper>
      </Box>
    );
  }

  return (
    <Box sx={{ p: 3, maxWidth: 720, mx: 'auto' }}>
      <Stack direction="row" alignItems="center" spacing={1} mb={3}>
        <Button size="small" startIcon={<ArrowLeft size={16} />} onClick={() => router.push('/whatsapp/campaigns')}>
          Back
        </Button>
        <Typography variant="h5" fontWeight={700}>New Campaign</Typography>
      </Stack>

      <Stepper activeStep={activeStep} sx={{ mb: 4 }}>
        <Step><StepLabel>Upload CSV</StepLabel></Step>
        <Step><StepLabel>Configure</StepLabel></Step>
        <Step><StepLabel>Review & Send</StepLabel></Step>
      </Stepper>

      {/* Step 1: Upload */}
      {activeStep === 0 && (
        <Paper sx={{ p: 4, textAlign: 'center' }} variant="outlined">
          <input
            ref={fileInputRef}
            type="file"
            accept=".csv"
            hidden
            onChange={handleFileUpload}
          />
          <Upload size={48} style={{ color: '#d1d5db', marginBottom: 12 }} />
          <Typography variant="subtitle1" fontWeight={600} gutterBottom>
            Upload CSV file
          </Typography>
          <Typography variant="body2" color="text.secondary" mb={2}>
            The CSV should contain a column with phone numbers.
          </Typography>
          <Button variant="contained" onClick={() => fileInputRef.current?.click()}>
            Select CSV File
          </Button>
          {error && <Alert severity="error" sx={{ mt: 2 }}>{error}</Alert>}
        </Paper>
      )}

      {/* Step 2: Configure */}
      {activeStep === 1 && (
        <Stack spacing={2}>
          <Paper sx={{ p: 3 }} variant="outlined">
            <Typography variant="subtitle2" fontWeight={600} mb={2}>CSV Columns</Typography>
            <FormControl fullWidth size="small" sx={{ mb: 2 }}>
              <InputLabel>Phone Number Column</InputLabel>
              <Select value={phoneColumn} label="Phone Number Column" onChange={(e) => setPhoneColumn(e.target.value)}>
                {csvHeaders.map((h) => (
                  <MenuItem key={h} value={h}>{h}</MenuItem>
                ))}
              </Select>
            </FormControl>
            <Typography variant="caption" color="text.secondary">
              {recipients.length} recipients loaded
            </Typography>
          </Paper>

          <Paper sx={{ p: 3 }} variant="outlined">
            <Typography variant="subtitle2" fontWeight={600} mb={2}>Message Template</Typography>
            <FormControl fullWidth size="small">
              <InputLabel>Template (optional)</InputLabel>
              <Select
                value={templateName}
                label="Template (optional)"
                onChange={(e) => { setTemplateName(e.target.value); loadTemplates(); }}
              >
                <MenuItem value="">-- No template (send text) --</MenuItem>
                {templates.map((tmpl) => (
                  <MenuItem key={tmpl.id} value={tmpl.name}>{tmpl.name}</MenuItem>
                ))}
              </Select>
            </FormControl>
          </Paper>

          <Paper sx={{ p: 3 }} variant="outlined">
            <Typography variant="subtitle2" fontWeight={600} mb={2}>
              <Stack direction="row" alignItems="center" spacing={1}>
                <Clock size={16} />
                <span>Schedule (optional)</span>
              </Stack>
            </Typography>
            <TextField
              type="datetime-local"
              size="small"
              fullWidth
              value={scheduledAt}
              onChange={(e) => setScheduledAt(e.target.value)}
              InputLabelProps={{ shrink: true }}
            />
          </Paper>

          <Stack direction="row" spacing={2} justifyContent="flex-end">
            <Button variant="outlined" onClick={() => setActiveStep(0)}>Back</Button>
            <Button variant="contained" onClick={() => setActiveStep(2)}>Review</Button>
          </Stack>
          {error && <Alert severity="error">{error}</Alert>}
        </Stack>
      )}

      {/* Step 3: Review & Send */}
      {activeStep === 2 && (
        <Stack spacing={2}>
          <Paper sx={{ p: 3 }} variant="outlined">
            <Typography variant="subtitle2" fontWeight={600} mb={1}>Campaign Summary</Typography>
            <Stack spacing={0.5}>
              <Typography variant="body2">Recipients: <strong>{recipients.length}</strong></Typography>
              <Typography variant="body2">
                Phone column: <strong>{phoneColumn}</strong>
              </Typography>
              <Typography variant="body2">
                Template: <strong>{templateName || 'None (text)'}</strong>
              </Typography>
              {scheduledAt && (
                <Typography variant="body2">
                  Scheduled: <strong>{new Date(scheduledAt).toLocaleString()}</strong>
                </Typography>
              )}
            </Stack>
          </Paper>

          <TableContainer component={Paper} variant="outlined" sx={{ maxHeight: 240 }}>
            <Table size="small" stickyHeader>
              <TableHead>
                <TableRow>
                  <TableCell>#</TableCell>
                  <TableCell>Phone</TableCell>
                  {csvHeaders.slice(0, 3).map((h) => h !== csvHeaders[0] && (
                    <TableCell key={h}>{h}</TableCell>
                  ))}
                </TableRow>
              </TableHead>
              <TableBody>
                {recipients.slice(0, 10).map((r, idx) => (
                  <TableRow key={idx}>
                    <TableCell>{idx + 1}</TableCell>
                    <TableCell>{r[phoneColumn] || r.phone}</TableCell>
                    {csvHeaders.slice(0, 3).map((h) => h !== csvHeaders[0] && (
                      <TableCell key={h}>{r[h] || '-'}</TableCell>
                    ))}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
          {recipients.length > 10 && (
            <Typography variant="caption" color="text.secondary">
              Showing first 10 of {recipients.length} recipients
            </Typography>
          )}

          <Stack direction="row" spacing={2} justifyContent="flex-end">
            <Button variant="outlined" onClick={() => setActiveStep(1)}>Back</Button>
            <Button
              variant="contained"
              color="success"
              startIcon={sending ? <CircularProgress size={16} color="inherit" /> : <Send size={16} />}
              onClick={handleSubmit}
              disabled={sending}
            >
              {sending ? 'Sending...' : `Send to ${recipients.length} recipients`}
            </Button>
          </Stack>
          {error && <Alert severity="error">{error}</Alert>}
        </Stack>
      )}
    </Box>
  );
}
