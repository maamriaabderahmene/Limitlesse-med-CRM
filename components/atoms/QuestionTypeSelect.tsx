'use client';

import { Select, MenuItem, FormControl, InputLabel } from '@mui/material';
import { QuestionType } from '@/types';

interface QuestionTypeSelectProps {
  value: QuestionType;
  onChange: (type: QuestionType) => void;
}

const typeLabels: Record<QuestionType, string> = {
  [QuestionType.SHORT_TEXT]: 'Short Text',
  [QuestionType.LONG_TEXT]: 'Long Text',
  [QuestionType.SINGLE_CHOICE]: 'Single Choice',
  [QuestionType.MULTIPLE_CHOICE]: 'Multiple Choice',
  [QuestionType.RATING]: 'Rating',
  [QuestionType.BOOLEAN]: 'Yes/No',
  [QuestionType.DATE]: 'Date',
  [QuestionType.NUMBER]: 'Number',
  [QuestionType.PHONE]: 'Phone',
};

export function QuestionTypeSelect({ value, onChange }: QuestionTypeSelectProps) {
  return (
    <FormControl size="small" sx={{ minWidth: 140 }}>
      <InputLabel>Type</InputLabel>
      <Select
        value={value}
        label="Type"
        onChange={(e) => onChange(e.target.value as QuestionType)}
      >
        {Object.values(QuestionType).map((type) => (
          <MenuItem key={type} value={type}>
            {typeLabels[type]}
          </MenuItem>
        ))}
      </Select>
    </FormControl>
  );
}
