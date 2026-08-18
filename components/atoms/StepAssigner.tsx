'use client';

import { Select, MenuItem, FormControl, InputLabel } from '@mui/material';

interface QuestionStep {
  stepNumber: number;
  stepTitle: string;
}

interface StepAssignerProps {
  steps: QuestionStep[];
  value?: QuestionStep;
  onChange: (step: QuestionStep | undefined) => void;
}

export function StepAssigner({ steps, value, onChange }: StepAssignerProps) {
  return (
    <FormControl size="small" sx={{ minWidth: 140 }}>
      <InputLabel>Step</InputLabel>
      <Select
        value={value?.stepNumber ?? -1}
        label="Step"
        onChange={(e) => {
          const num = e.target.value as number;
          const step = steps.find((s) => s.stepNumber === num);
          onChange(step);
        }}
      >
        <MenuItem value={-1}>
          <em>None</em>
        </MenuItem>
        {steps.map((step) => (
          <MenuItem key={step.stepNumber} value={step.stepNumber}>
            {step.stepTitle}
          </MenuItem>
        ))}
      </Select>
    </FormControl>
  );
}
