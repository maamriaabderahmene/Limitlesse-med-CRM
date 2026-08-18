'use client';

import { useState, useCallback, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import {
  Box, Button, Stack, Typography, TextField, MenuItem, Alert,
  Autocomplete, CircularProgress, IconButton, Tooltip, InputAdornment,
} from '@mui/material';
import { ContentCopy, CheckCircle } from '@mui/icons-material';
import { useSurveyTypes } from '@/hooks/useSurveyTypes';
import { useCreateSurvey } from '@/hooks/useSurveys';

interface ClientOption {
  _id: string;
  clientId: string;
  fullName: string;
  phoneNumbers: string[];
  companyName: string;
}

export default function NewSurveyPage() {
  const router = useRouter();
  const { data: typesData } = useSurveyTypes({ limit: 100 });
  const createSurvey = useCreateSurvey();

  const [surveyTypeId, setSurveyTypeId] = useState('');
  const [selectedClient, setSelectedClient] = useState<ClientOption | null>(null);
  const [clientInput, setClientInput] = useState('');
  const [clientOptions, setClientOptions] = useState<ClientOption[]>([]);
  const [clientLoading, setClientLoading] = useState(false);
  const [expiresAt, setExpiresAt] = useState('');
  const [error, setError] = useState('');
  const [createdUrl, setCreatedUrl] = useState('');
  const [copied, setCopied] = useState(false);

  const surveyTypes = typesData?.data ?? [];

  const searchClients = useCallback(async (query: string) => {
    if (query.length < 2) {
      setClientOptions([]);
      return;
    }
    setClientLoading(true);
    try {
      const res = await fetch(`/api/clients?search=${encodeURIComponent(query)}&limit=20`);
      const json = await res.json();
      if (json.success) {
        setClientOptions(json.data);
      }
    } catch {
      setClientOptions([]);
    } finally {
      setClientLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => searchClients(clientInput), 300);
    return () => clearTimeout(timer);
  }, [clientInput, searchClients]);

  const handleSubmit = async () => {
    if (!surveyTypeId) {
      setError('Survey type is required');
      return;
    }
    setError('');

    try {
      const result = await createSurvey.mutateAsync({
        surveyTypeId,
        clientId: selectedClient?._id ?? null,
        ...(expiresAt ? { expiresAt } : {}),
      }) as Record<string, unknown>;
      const resultData = result?.data as Record<string, unknown> | undefined;
      const url = (resultData?.publicUrl as string) ?? '';
      setCreatedUrl(url);
    } catch (err) {
      setError((err as Error).message);
    }
  };

  return (
    <Box sx={{ p: { xs: 1.5, sm: 3 }, maxWidth: 600 }}>
      <Typography variant="h5" fontWeight={700} mb={3}>New Survey</Typography>

      <Stack spacing={3}>
        {createdUrl ? (
          <>
            <Alert severity="success" sx={{ mb: 1 }}>
              Survey created successfully! Share the public link below.
            </Alert>
            <TextField
              label="Public Survey Link"
              value={createdUrl}
              fullWidth
              size="small"
              slotProps={{
                input: {
                  readOnly: true,
                  endAdornment: (
                    <InputAdornment position="end">
                      <Tooltip title={copied ? 'Copied!' : 'Copy link'}>
                        <IconButton
                          size="small"
                          onClick={() => {
                            navigator.clipboard.writeText(createdUrl);
                            setCopied(true);
                            setTimeout(() => setCopied(false), 2000);
                          }}
                          color={copied ? 'success' : 'default'}
                        >
                          {copied ? <CheckCircle fontSize="small" /> : <ContentCopy fontSize="small" />}
                        </IconButton>
                      </Tooltip>
                    </InputAdornment>
                  ),
                },
              }}
            />
            <Stack direction="row" spacing={2}>
              <Button variant="outlined" onClick={() => router.push('/surveys')}>
                Go to Surveys
              </Button>
              <Button variant="contained" onClick={() => router.push('/surveys/new')}>
                Create Another
              </Button>
            </Stack>
          </>
        ) : (
          <>
            <TextField
              select
              label="Survey Type"
              value={surveyTypeId}
              onChange={(e) => setSurveyTypeId(e.target.value)}
              fullWidth
              required
            >
              {surveyTypes.map((type: Record<string, unknown>) => (
                <MenuItem key={type._id as string} value={type._id as string}>
                  {type.title as string}
                </MenuItem>
              ))}
            </TextField>

            <Autocomplete
              options={clientOptions}
              getOptionLabel={(opt) => `${opt.fullName}${opt.companyName ? ` (${opt.companyName})` : ''} — ${opt.phoneNumbers?.[0] ?? ''}`}
              loading={clientLoading}
              value={selectedClient}
              onChange={(_, v) => setSelectedClient(v)}
              inputValue={clientInput}
              onInputChange={(_, v) => setClientInput(v)}
              isOptionEqualToValue={(o, v) => o._id === v._id}
              noOptionsText={clientInput.length < 2 ? 'Type at least 2 characters to search' : 'No clients found'}
              renderInput={(params) => (
                <TextField
                  {...params}
                  label="Client (optional — leave empty for all clients)"
                  placeholder="Search by name, phone or company"
                  InputProps={{
                    ...params.InputProps,
                    endAdornment: (
                      <>
                        {clientLoading && <CircularProgress size={20} />}
                        {params.InputProps?.endAdornment}
                      </>
                    ),
                  }}
                />
              )}
            />
            <Typography variant="caption" color="text.secondary" sx={{ mt: -2, ml: 1 }}>
              Leave empty to create a survey applicable to all clients.
            </Typography>

            <TextField
              label="Expires At (optional)"
              type="date"
              value={expiresAt}
              onChange={(e) => setExpiresAt(e.target.value)}
              fullWidth
              InputLabelProps={{ shrink: true }}
            />

            {error && <Alert severity="error">{error}</Alert>}

            <Stack direction="row" spacing={2}>
              <Button variant="outlined" onClick={() => router.back()}>Cancel</Button>
              <Button
                variant="contained"
                onClick={handleSubmit}
                disabled={createSurvey.isPending}
              >
                {createSurvey.isPending ? 'Creating...' : 'Create Survey'}
              </Button>
            </Stack>
          </>
        )}
      </Stack>
    </Box>
  );
}
