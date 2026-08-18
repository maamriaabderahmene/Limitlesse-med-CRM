'use client';

import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import {
  Paper, Stack, TextField, Switch, FormControlLabel, IconButton, Box,
} from '@mui/material';
import {
  DragHandle, Delete, TextFields, Notes, RadioButtonChecked, CheckBox,
  Star, ToggleOn, CalendarToday, Numbers, Phone,
} from '@mui/icons-material';
import { QuestionType } from '@/types';
import { QuestionTypeSelect } from '@/components/atoms/QuestionTypeSelect';
import { OptionsEditor } from '@/components/atoms/OptionsEditor';
import { StepAssigner } from '@/components/atoms/StepAssigner';

interface QuestionStep {
  stepNumber: number;
  stepTitle: string;
}

interface Question {
  questionId: string;
  label: string;
  type: QuestionType;
  required: boolean;
  order: number;
  options?: string[];
  placeholder?: string;
  minValue?: number;
  maxValue?: number;
  step?: QuestionStep;
}

interface QuestionCardProps {
  question: Question;
  index: number;
  steps: QuestionStep[];
  onUpdate: (id: string, patch: Partial<Question>) => void;
  onRemove: (id: string) => void;
}

const typeIcons: Record<string, React.ReactNode> = {
  SHORT_TEXT: <TextFields fontSize="small" />,
  LONG_TEXT: <Notes fontSize="small" />,
  SINGLE_CHOICE: <RadioButtonChecked fontSize="small" />,
  MULTIPLE_CHOICE: <CheckBox fontSize="small" />,
  RATING: <Star fontSize="small" />,
  BOOLEAN: <ToggleOn fontSize="small" />,
  DATE: <CalendarToday fontSize="small" />,
  NUMBER: <Numbers fontSize="small" />,
  PHONE: <Phone fontSize="small" />,
};

export function QuestionCard({ question, index, steps, onUpdate, onRemove }: QuestionCardProps) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: question.questionId,
  });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : 1,
  };

  return (
    <Paper ref={setNodeRef} style={style} sx={{ p: 2 }} elevation={1}>
      <Stack direction="row" spacing={1} alignItems="flex-start">
        <IconButton
          size="small"
          sx={{ cursor: 'grab', mt: 1, color: 'text.secondary' }}
          {...attributes}
          {...listeners}
        >
          <DragHandle fontSize="small" />
        </IconButton>

        <Stack flex={1} spacing={1.5}>
          <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap" gap={1}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5, color: 'text.secondary' }}>
              {typeIcons[question.type]}
            </Box>
            <QuestionTypeSelect
              value={question.type}
              onChange={(type) => onUpdate(question.questionId, { type })}
            />
            <TextField
              label={`Q${index + 1}`}
              value={question.label}
              onChange={(e) => onUpdate(question.questionId, { label: e.target.value })}
              size="small"
              sx={{ flex: 1, minWidth: 200 }}
              required
            />
            <FormControlLabel
              control={
                <Switch
                  checked={question.required}
                  onChange={(e) => onUpdate(question.questionId, { required: e.target.checked })}
                />
              }
              label="Required"
              sx={{ whiteSpace: 'nowrap' }}
            />
          </Stack>

          {[QuestionType.SINGLE_CHOICE, QuestionType.MULTIPLE_CHOICE].includes(question.type) && (
            <OptionsEditor
              options={question.options ?? []}
              onChange={(opts) => onUpdate(question.questionId, { options: opts })}
            />
          )}

          {[QuestionType.RATING, QuestionType.NUMBER].includes(question.type) && (
            <Stack direction="row" spacing={2}>
              <TextField
                label="Min"
                type="number"
                size="small"
                value={question.minValue ?? ''}
                onChange={(e) => onUpdate(question.questionId, {
                  minValue: e.target.value ? Number(e.target.value) : undefined,
                })}
                sx={{ width: 100 }}
              />
              <TextField
                label="Max"
                type="number"
                size="small"
                value={question.maxValue ?? ''}
                onChange={(e) => onUpdate(question.questionId, {
                  maxValue: e.target.value ? Number(e.target.value) : undefined,
                })}
                sx={{ width: 100 }}
              />
            </Stack>
          )}

          {[QuestionType.SHORT_TEXT, QuestionType.LONG_TEXT].includes(question.type) && (
            <TextField
              label="Placeholder"
              size="small"
              value={question.placeholder ?? ''}
              onChange={(e) => onUpdate(question.questionId, { placeholder: e.target.value })}
              sx={{ maxWidth: 300 }}
            />
          )}

          {steps.length > 0 && (
            <StepAssigner
              steps={steps}
              value={question.step}
              onChange={(step) => onUpdate(question.questionId, { step })}
            />
          )}
        </Stack>

        <IconButton size="small" color="error" onClick={() => onRemove(question.questionId)}>
          <Delete fontSize="small" />
        </IconButton>
      </Stack>
    </Paper>
  );
}
