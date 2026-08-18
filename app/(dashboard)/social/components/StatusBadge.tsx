'use client';

import Chip from '@mui/material/Chip';
import { SocialPostStatus } from '@/types';

const STATUS_CONFIG: Record<SocialPostStatus, { label: string; color: 'default' | 'info' | 'success'; variant?: 'outlined' | 'filled' }> = {
  [SocialPostStatus.DRAFT]: { label: 'Draft', color: 'default' },
  [SocialPostStatus.IN_REVIEW]: { label: 'In Review', color: 'info' },
  [SocialPostStatus.PUBLISHED]: { label: 'Published', color: 'success' },
};

export default function StatusBadge({ status }: { status: SocialPostStatus }) {
  const config = STATUS_CONFIG[status] ?? STATUS_CONFIG[SocialPostStatus.DRAFT];
  return <Chip label={config.label} color={config.color} size="small" variant="outlined" />;
}