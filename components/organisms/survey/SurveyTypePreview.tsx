'use client';

import {
  Box, Typography, TextField, Radio, RadioGroup, FormControlLabel,
  FormControl, Rating, Switch, Stack,
} from '@mui/material';
import { useSurveyBuilderStore } from '@/store/useSurveyBuilderStore';

interface PreviewQuestion {
  questionId: string;
  label: string;
  type: string;
  required: boolean;
  order: number;
  options?: string[];
  placeholder?: string;
  minValue?: number;
  maxValue?: number;
}

interface SurveyTypePreviewProps {
  questions?: PreviewQuestion[];
  title?: string;
  description?: string;
}

export function SurveyTypePreview({ questions: propQuestions, title: propTitle, description: propDescription }: SurveyTypePreviewProps) {
  const store = useSurveyBuilderStore();
  const questions = propQuestions ?? store.questions;
  const title = propTitle ?? (propQuestions ? undefined : store.title);
  const description = propDescription ?? (propQuestions ? undefined : store.description);

  if (questions.length === 0) {
    return (
      <Typography variant="body2" color="text.disabled" textAlign="center" py={4}>
        Add questions to see a live preview
      </Typography>
    );
  }

  return (
    <Box>
      {title && (
        <Typography variant="h6" fontWeight={700} mb={0.5}>{title}</Typography>
      )}
      {description && (
        <Typography variant="body2" color="text.secondary" mb={2}>{description}</Typography>
      )}

      <Stack spacing={2}>
        {questions
          .slice()
          .sort((a, b) => a.order - b.order)
          .map((q) => (
            <Box key={q.questionId}>
              <Typography variant="body2" fontWeight={600} mb={0.5}>
                {q.label || 'Untitled Question'}
                {q.required && <span style={{ color: '#d32f2f', marginLeft: 2 }}>*</span>}
              </Typography>

              {q.type === 'SHORT_TEXT' && (
                <TextField size="small" fullWidth placeholder={q.placeholder} disabled />
              )}
              {q.type === 'LONG_TEXT' && (
                <TextField size="small" fullWidth multiline rows={3} disabled />
              )}
              {q.type === 'SINGLE_CHOICE' && (
                <FormControl component="fieldset" size="small">
                  <RadioGroup>
                    {(q.options ?? ['Option 1']).map((opt) => (
                      <FormControlLabel
                        key={opt}
                        value={opt}
                        control={<Radio size="small" />}
                        label={opt || `Option`}
                        disabled
                      />
                    ))}
                  </RadioGroup>
                </FormControl>
              )}
              {q.type === 'MULTIPLE_CHOICE' && (
                <Stack>
                  {(q.options ?? ['Option 1']).map((opt) => (
                    <FormControlLabel
                      key={opt}
                      control={<Switch size="small" disabled />}
                      label={opt || `Option`}
                      disabled
                    />
                  ))}
                </Stack>
              )}
              {q.type === 'RATING' && (
                <Rating value={0} max={q.maxValue ?? 5} disabled />
              )}
              {q.type === 'BOOLEAN' && (
                <Stack direction="row" spacing={2}>
                  <FormControlLabel control={<Switch disabled />} label="Yes" disabled />
                  <FormControlLabel control={<Switch disabled />} label="No" disabled />
                </Stack>
              )}
              {q.type === 'NUMBER' && (
                <TextField
                  size="small"
                  type="number"
                  inputProps={{ min: q.minValue, max: q.maxValue }}
                  fullWidth
                  disabled
                />
              )}
              {q.type === 'DATE' && (
                <TextField size="small" type="date" fullWidth disabled />
              )}
              {q.type === 'PHONE' && (
                <TextField size="small" type="tel" fullWidth placeholder="+213 XXX XX XX XX" disabled />
              )}
            </Box>
          ))}
      </Stack>
    </Box>
  );
}
