'use client';

import { Chip, Tooltip, Stack } from '@mui/material';

interface CategoryChipsProps {
  categories: string[];
  maxVisible?: number;
}

export function CategoryChips({ categories, maxVisible = 1 }: CategoryChipsProps) {
  if (!categories || categories.length === 0) {
    return <span style={{ color: 'var(--color-text-muted)', fontSize: '0.75rem' }}>—</span>;
  }

  const visible = categories.slice(0, maxVisible);
  const hidden = categories.slice(maxVisible);

  return (
    <Stack direction="row" spacing={0.5} alignItems="center" flexWrap="nowrap" overflow="hidden">
      {visible.map(cat => (
        <Chip
          key={cat}
          label={cat}
          size="small"
          variant="outlined"
          sx={{
            maxWidth: 120,
            fontSize: '0.7rem',
            height: 20,
            '& .MuiChip-label': { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' },
          }}
        />
      ))}

      {hidden.length > 0 && (
        <Tooltip
          title={
            <Stack spacing={0.5}>
              {hidden.map(cat => (
                <span key={cat} style={{ fontSize: '0.75rem' }}>{cat}</span>
              ))}
            </Stack>
          }
          arrow
          placement="top"
        >
          <Chip
            label={`+${hidden.length} more`}
            size="small"
            color="default"
            sx={{ fontSize: '0.7rem', height: 20, cursor: 'default' }}
          />
        </Tooltip>
      )}
    </Stack>
  );
}
