'use client';

import { Stack, TextField, IconButton } from '@mui/material';
import { Add, Delete } from '@mui/icons-material';

interface OptionsEditorProps {
  options: string[];
  onChange: (options: string[]) => void;
}

export function OptionsEditor({ options, onChange }: OptionsEditorProps) {
  const update = (index: number, value: string) => {
    const next = [...options];
    next[index] = value;
    onChange(next);
  };

  const remove = (index: number) => {
    onChange(options.filter((_, i) => i !== index));
  };

  const add = () => {
    onChange([...options, '']);
  };

  return (
    <Stack spacing={1}>
      {options.map((opt, i) => (
        <Stack key={i} direction="row" spacing={0.5} alignItems="center">
          <TextField
            size="small"
            placeholder={`Option ${i + 1}`}
            value={opt}
            onChange={(e) => update(i, e.target.value)}
            sx={{ flex: 1 }}
          />
          {options.length > 1 && (
            <IconButton size="small" color="error" onClick={() => remove(i)}>
              <Delete fontSize="small" />
            </IconButton>
          )}
        </Stack>
      ))}
      <IconButton size="small" onClick={add} color="primary" sx={{ alignSelf: 'flex-start' }}>
        <Add fontSize="small" />
      </IconButton>
    </Stack>
  );
}
