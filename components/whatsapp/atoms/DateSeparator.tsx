'use client';

import { Box, Typography, alpha } from '@mui/material';

export interface DateSeparatorProps {
  date: string;
}

function formatDateLabel(iso: string): string {
  const d = new Date(iso);
  const now = new Date();
  const diff = now.getTime() - d.getTime();
  const days = Math.floor(diff / 86400000);

  const dateStr = d.toLocaleDateString([], { day: 'numeric', month: 'long', year: 'numeric' });

  if (days === 0) return `Today`;
  if (days === 1) return `Yesterday`;
  if (days < 7) return d.toLocaleDateString([], { weekday: 'long' });
  return dateStr;
}

export default function DateSeparator({ date }: DateSeparatorProps) {
  return (
    <Box sx={{ display: 'flex', justifyContent: 'center', my: 1.5 }}>
      <Typography
        sx={{
          fontSize: 11,
          fontWeight: 600,
          color: alpha('#94a3b8', 0.7),
          bgcolor: alpha('#1a1d23', 0.8),
          px: 1.5,
          py: 0.5,
          borderRadius: 1,
          lineHeight: 1,
        }}
      >
        {formatDateLabel(date)}
      </Typography>
    </Box>
  );
}
