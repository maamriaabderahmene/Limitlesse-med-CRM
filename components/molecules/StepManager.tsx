'use client';

import { Stack, TextField, IconButton, Typography, Button, Paper } from '@mui/material';
import { Add, Delete } from '@mui/icons-material';

interface QuestionStep {
  stepNumber: number;
  stepTitle: string;
}

interface StepManagerProps {
  steps: QuestionStep[];
  onAdd: () => void;
  onRemove: (stepNumber: number) => void;
  onRename: (stepNumber: number, title: string) => void;
}

export function StepManager({ steps, onAdd, onRemove, onRename }: StepManagerProps) {
  return (
    <Paper variant="outlined" sx={{ p: 2 }}>
      <Stack spacing={1.5}>
        <Stack direction="row" justifyContent="space-between" alignItems="center">
          <Typography variant="subtitle2" fontWeight={600}>
            Wizard Steps
          </Typography>
          <Button size="small" startIcon={<Add />} onClick={onAdd} disabled={steps.length >= 10}>
            Add Step
          </Button>
        </Stack>

        {steps.length === 0 && (
          <Typography variant="body2" color="text.secondary">
            No steps defined. Questions will appear on a single page.
          </Typography>
        )}

        {steps.map((step) => (
          <Stack key={step.stepNumber} direction="row" spacing={1} alignItems="center">
            <Typography
              variant="caption"
              sx={{
                width: 24,
                height: 24,
                borderRadius: '50%',
                bgcolor: 'primary.main',
                color: 'primary.contrastText',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0,
                fontWeight: 700,
                fontSize: 12,
              }}
            >
              {step.stepNumber}
            </Typography>
            <TextField
              size="small"
              value={step.stepTitle}
              onChange={(e) => onRename(step.stepNumber, e.target.value)}
              sx={{ flex: 1 }}
              placeholder="Step title"
            />
            {steps.length > 1 && (
              <IconButton
                size="small"
                color="error"
                onClick={() => onRemove(step.stepNumber)}
              >
                <Delete fontSize="small" />
              </IconButton>
            )}
          </Stack>
        ))}
      </Stack>
    </Paper>
  );
}
