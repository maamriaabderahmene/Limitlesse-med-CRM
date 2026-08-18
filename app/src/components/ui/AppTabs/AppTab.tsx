'use client';

import { Badge, Tab, type TabProps as MuiTabProps } from '@mui/material';
import type { SxProps, Theme } from '@mui/material/styles';

export interface AppTabProps extends Omit<MuiTabProps, 'label'> {
  label: string;
  badge?: number | string;
  active?: boolean;
  tabSx?: SxProps<Theme>;
}

export function AppTab({ label, badge, active = false, tabSx, ...props }: AppTabProps) {
  const baseSx = {
    textTransform: 'none',
    fontWeight: active ? 700 : 500,
    minHeight: 44,
  };

  const resolvedSx = tabSx
    ? Array.isArray(tabSx)
      ? [baseSx, ...tabSx]
      : [baseSx, tabSx]
    : baseSx;

  return (
    <Tab
      {...props}
      label={badge !== undefined ? <Badge badgeContent={badge} color="primary">{label}</Badge> : label}
      sx={resolvedSx}
    />
  );
}
