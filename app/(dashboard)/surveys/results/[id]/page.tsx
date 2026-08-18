'use client';

import { useState } from 'react';
import {
  Box, Typography, Card, CardContent, Stack, Chip, CircularProgress, Rating,
  Alert, Autocomplete, TextField, Button, IconButton, Tooltip, InputAdornment,
} from '@mui/material';
import { ContentCopy, CheckCircle } from '@mui/icons-material';
import { useSurveyDetail } from '@/hooks/useSurveys';
import { useSurveyResponse } from '@/hooks/useSurveys';
import { useClients } from '@/hooks/useClients';
import { apiFetch } from '@/lib/apiFetch';
import { useQueryClient } from '@tanstack/react-query';

interface ClientOption {
  _id: string;
  clientId: string;
  fullName: string;
  phoneNumbers: string[];
  companyName: string;
}

export default function SurveyResultDetailPage({ params }: { params: { id: string } }) {
  const queryClient = useQueryClient();
  const { data: surveyData, isLoading: surveyLoading } = useSurveyDetail(params.id);
  const { data: responseData, isLoading: responseLoading } = useSurveyResponse(params.id);
  const { data: clientsData } = useClients({ limit: 100 });
  const clientOptions: ClientOption[] = (clientsData?.data ?? []) as ClientOption[];

  const [assignClient, setAssignClient] = useState<ClientOption | null>(null);
  const [assigning, setAssigning] = useState(false);
  const [linkCopied, setLinkCopied] = useState(false);
  const [assignError, setAssignError] = useState('');
  const [assignSuccess, setAssignSuccess] = useState(false);

  if (surveyLoading || responseLoading) {
    return (
      <Box display="flex" justifyContent="center" py={4}>
        <CircularProgress />
      </Box>
    );
  }

  const survey = surveyData?.data;
  const responseResult = responseData?.data as Record<string, unknown> | undefined;
  const response = responseResult?.response as Record<string, unknown> | undefined;
  const surveyType = (survey?.surveyTypeId ?? survey?.surveyType) as Record<string, unknown> | undefined;
  const questions = (surveyType?.questions as Array<Record<string, unknown>>) ?? [];
  const answers = (response?.answers as Array<{ questionId: string; value: unknown }>) ?? [];

  // Client info — check response-level first, then survey-level
  const responseClient = response?.clientId as Record<string, unknown> | undefined;
  const surveyClient = (survey?.clientId ?? survey?.client) as Record<string, unknown> | undefined;
  const client = responseClient ?? surveyClient;
  const hasClient = !!(client?._id);

  const handleAssign = async () => {
    if (!assignClient || !response?.responseId) return;
    setAssigning(true);
    setAssignError('');
    try {
      await apiFetch(`/api/survey-responses/${response.responseId}/assign-client`, {
        method: 'POST',
        body: JSON.stringify({ clientId: assignClient._id }),
      });
      setAssignSuccess(true);
      queryClient.invalidateQueries({ queryKey: ['surveys'] });
    } catch (err) {
      setAssignError((err as Error).message);
    } finally {
      setAssigning(false);
    }
  };

  return (
    <Box sx={{ p: { xs: 1.5, sm: 3 }, maxWidth: 800 }}>
      <Typography variant="h5" fontWeight={700} mb={0.5}>
        {(surveyType?.title as string) ?? 'Survey Result'}
      </Typography>

      {hasClient && (
        <Typography variant="body2" color="text.secondary" mb={0.5}>
          Client: {(client?.fullName ?? client?.name ?? client?._id) as string}
        </Typography>
      )}

      <Typography variant="caption" color="text.secondary" display="block" mb={2}>
        Submitted: {response?.submittedAt ? new Date(response.submittedAt as string).toLocaleString() : survey?.submittedAt ? new Date(survey.submittedAt as string).toLocaleString() : '-'}
        {' | '}
        Status: {survey?.status as string}
        {!!response?.respondentPhone && (
          <> {' | '} Phone: {response.respondentPhone as string}</>
        )}
      </Typography>

      {survey?.publicSlug && (
        <TextField
          label="Public Link"
          value={`${typeof window !== 'undefined' ? window.location.origin : ''}/surveys/${survey.publicSlug as string}`}
          fullWidth
          size="small"
          sx={{ mb: 2 }}
          slotProps={{
            input: {
              readOnly: true,
              endAdornment: (
                <InputAdornment position="end">
                  <Tooltip title={linkCopied ? 'Copied!' : 'Copy link'}>
                    <IconButton
                      size="small"
                      onClick={() => {
                        navigator.clipboard.writeText(
                          `${window.location.origin}/surveys/${survey.publicSlug as string}`
                        );
                        setLinkCopied(true);
                        setTimeout(() => setLinkCopied(false), 2000);
                      }}
                      color={linkCopied ? 'success' : 'default'}
                    >
                      {linkCopied ? <CheckCircle fontSize="small" /> : <ContentCopy fontSize="small" />}
                    </IconButton>
                  </Tooltip>
                </InputAdornment>
              ),
            },
          }}
        />
      )}

      {/* No client warning + assignment */}
      {!hasClient && !assignSuccess && (
        <>
          <Alert severity="warning" sx={{ mb: 2 }}>
            This response has no assigned client.
            {!!response?.respondentPhone && (
              <Typography variant="caption" display="block" mt={0.5}>
                Respondent phone: <strong>{response.respondentPhone as string}</strong>
              </Typography>
            )}
          </Alert>

          <Box sx={{ mb: 3, p: 2, border: '1px solid', borderColor: 'divider', borderRadius: 2 }}>
            <Typography variant="subtitle2" mb={1} fontWeight={600}>
              Assign to Client
            </Typography>
            <Stack direction="row" spacing={1} alignItems="center">
              <Autocomplete
                options={clientOptions}
                getOptionLabel={(opt) => `${opt.fullName}${opt.companyName ? ` (${opt.companyName})` : ''} — ${opt.phoneNumbers?.[0] ?? ''}`}
                value={assignClient}
                onChange={(_, v) => setAssignClient(v)}
                sx={{ flex: 1 }}
                size="small"
                renderInput={(params) => (
                  <TextField {...params} size="small" placeholder="Search client..." />
                )}
              />
              <Button
                variant="contained"
                size="small"
                disabled={!assignClient || assigning}
                onClick={handleAssign}
              >
                {assigning ? 'Assigning...' : 'Assign'}
              </Button>
            </Stack>
            <Typography variant="caption" color="text.secondary" sx={{ mt: 0.5, display: 'block' }}>
              The phone number will be added to the client&apos;s phone list automatically.
            </Typography>
            {assignError && <Alert severity="error" sx={{ mt: 1 }}>{assignError}</Alert>}
          </Box>
        </>
      )}

      {assignSuccess && (
        <Alert severity="success" sx={{ mb: 2 }}>
          Client assigned successfully! The phone number has been linked.
        </Alert>
      )}

      <Stack spacing={1.5}>
        {answers.map((answer) => {
          const question = questions.find((q) => q.questionId === answer.questionId);
          return (
            <Card key={answer.questionId} variant="outlined">
              <CardContent sx={{ pb: '12px !important' }}>
                <Typography variant="caption" color="text.secondary">
                  {(question?.type as string) ?? 'Unknown type'}
                </Typography>
                <Typography variant="body1" fontWeight={500}>
                  {(question?.label as string) ?? 'Unknown question'}
                </Typography>
                <Box sx={{ mt: 0.5 }}>
                  <AnswerDisplay value={answer.value} type={(question?.type as string) ?? ''} />
                </Box>
              </CardContent>
            </Card>
          );
        })}
      </Stack>
    </Box>
  );
}

function AnswerDisplay({ value, type }: { value: unknown; type: string }) {
  if (value === null || value === undefined || value === '') {
    return <Typography variant="body2" color="text.disabled">No answer</Typography>;
  }

  switch (type) {
    case 'RATING':
      return <Rating value={Number(value)} readOnly size="small" />;
    case 'BOOLEAN':
      return (
        <Chip
          label={value ? 'Yes' : 'No'}
          color={value ? 'success' : 'default'}
          size="small"
        />
      );
    case 'MULTIPLE_CHOICE':
      return (
        <Stack direction="row" spacing={0.5} flexWrap="wrap">
          {(value as string[]).map((v) => (
            <Chip key={v} label={v} size="small" variant="outlined" />
          ))}
        </Stack>
      );
    case 'PHONE':
      return (
        <Chip
          label={String(value)}
          size="small"
          variant="outlined"
          color="primary"
          icon={<Typography component="span" sx={{ pl: 0.5 }}>📞</Typography>}
        />
      );
    default:
      return <Typography variant="body2">{String(value)}</Typography>;
  }
}
