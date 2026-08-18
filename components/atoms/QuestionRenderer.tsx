'use client';

import { Controller, UseFormReturn } from 'react-hook-form';
import {
  Box, Typography, TextField, Radio, RadioGroup, FormControlLabel,
  FormControl, FormLabel, Rating, Switch, Checkbox, FormGroup,
} from '@mui/material';

interface Question {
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

interface QuestionRendererProps {
  question: Question;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  control: UseFormReturn<any>['control'];
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  errors: Record<string, any>;
}

export function QuestionRenderer({ question, control, errors }: QuestionRendererProps) {
  const helperText = errors[question.questionId]?.message as string | undefined;

  switch (question.type) {
    case 'SHORT_TEXT':
      return (
        <Controller
          name={question.questionId}
          control={control}
          rules={{ required: question.required ? `${question.label} is required` : false }}
          render={({ field }) => (
            <TextField
              {...field}
              label={question.label}
              placeholder={question.placeholder}
              fullWidth
              size="small"
              required={question.required}
              error={!!errors[question.questionId]}
              helperText={helperText}
            />
          )}
        />
      );

    case 'LONG_TEXT':
      return (
        <Controller
          name={question.questionId}
          control={control}
          rules={{ required: question.required ? `${question.label} is required` : false }}
          render={({ field }) => (
            <TextField
              {...field}
              label={question.label}
              placeholder={question.placeholder}
              multiline
              rows={4}
              fullWidth
              size="small"
              required={question.required}
              error={!!errors[question.questionId]}
              helperText={helperText}
            />
          )}
        />
      );

    case 'SINGLE_CHOICE':
      return (
        <Controller
          name={question.questionId}
          control={control}
          rules={{ required: question.required ? `${question.label} is required` : false }}
          render={({ field }) => (
            <FormControl component="fieldset" error={!!errors[question.questionId]}>
              <FormLabel required={question.required}>{question.label}</FormLabel>
              <RadioGroup {...field}>
                {(question.options ?? []).map((opt) => (
                  <FormControlLabel key={opt} value={opt} control={<Radio size="small" />} label={opt} />
                ))}
              </RadioGroup>
            </FormControl>
          )}
        />
      );

    case 'MULTIPLE_CHOICE':
      return (
        <Controller
          name={question.questionId}
          control={control}
          rules={{ required: question.required ? `${question.label} is required` : false }}
          render={({ field }) => (
            <FormControl component="fieldset" error={!!errors[question.questionId]}>
              <FormLabel required={question.required}>{question.label}</FormLabel>
              <FormGroup>
                {(question.options ?? []).map((opt) => (
                  <FormControlLabel
                    key={opt}
                    control={
                      <Checkbox
                        size="small"
                        checked={(field.value as string[] ?? []).includes(opt)}
                        onChange={(e) => {
                          const current = (field.value as string[]) ?? [];
                          if (e.target.checked) {
                            field.onChange([...current, opt]);
                          } else {
                            field.onChange(current.filter((v) => v !== opt));
                          }
                        }}
                      />
                    }
                    label={opt}
                  />
                ))}
              </FormGroup>
            </FormControl>
          )}
        />
      );

    case 'RATING':
      return (
        <Controller
          name={question.questionId}
          control={control}
          rules={{ required: question.required ? `${question.label} is required` : false }}
          render={({ field }) => (
            <Box>
              <Typography variant="body2" gutterBottom>
                {question.label}
                {question.required && <span style={{ color: '#d32f2f', marginLeft: 2 }}>*</span>}
              </Typography>
              <Rating
                {...field}
                value={field.value ? Number(field.value) : 0}
                onChange={(_, v) => field.onChange(v)}
                max={question.maxValue ?? 5}
              />
            </Box>
          )}
        />
      );

    case 'BOOLEAN':
      return (
        <Controller
          name={question.questionId}
          control={control}
          render={({ field }) => (
            <FormControlLabel
              control={<Switch {...field} checked={!!field.value} />}
              label={question.label}
            />
          )}
        />
      );

    case 'DATE':
      return (
        <Controller
          name={question.questionId}
          control={control}
          rules={{ required: question.required ? `${question.label} is required` : false }}
          render={({ field }) => (
            <TextField
              {...field}
              label={question.label}
              type="date"
              fullWidth
              size="small"
              InputLabelProps={{ shrink: true }}
              required={question.required}
              error={!!errors[question.questionId]}
              helperText={helperText}
            />
          )}
        />
      );

    case 'NUMBER':
      return (
        <Controller
          name={question.questionId}
          control={control}
          rules={{ required: question.required ? `${question.label} is required` : false }}
          render={({ field }) => (
            <TextField
              {...field}
              label={question.label}
              type="number"
              placeholder={question.placeholder}
              fullWidth
              size="small"
              inputProps={{ min: question.minValue, max: question.maxValue }}
              required={question.required}
              error={!!errors[question.questionId]}
              helperText={helperText}
            />
          )}
        />
      );

    default:
      return null;
  }
}
