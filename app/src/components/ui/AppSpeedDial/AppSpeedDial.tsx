'use client';

import { useState, ReactNode } from 'react';
import {
  SpeedDial,
  SpeedDialProps as MuiSpeedDialProps,
  SpeedDialAction as MuiSpeedDialAction,
  SpeedDialIcon,
  Box,
} from '@mui/material';

export interface SpeedDialAction {
  name: string;
  icon: ReactNode;
  onClick?: () => void;
  disabled?: boolean;
  tooltip?: string;
}

export interface AppSpeedDialProps extends Omit<MuiSpeedDialProps, 'children'> {
  /** Speed dial actions */
  actions: SpeedDialAction[];
  /** Icon for closed state */
  icon?: ReactNode;
  /** Icon for open state */
  openIcon?: ReactNode;
  /** Position offset */
  position?: { bottom?: number; right?: number; top?: number; left?: number };
}

/**
 * Speed dial FAB with actions.
 * @example
 * <AppSpeedDial
 *   actions={[
 *     { name: 'Add', icon: <Add />, onClick: handleAdd },
 *     { name: 'Edit', icon: <Edit />, onClick: handleEdit }
 *   ]}
 * />
 */
export function AppSpeedDial({
  actions,
  icon,
  openIcon,
  position = { bottom: 16, right: 16 },
  ...props
}: AppSpeedDialProps) {
  const [open, setOpen] = useState(false);

  const handleClose = () => setOpen(false);
  const handleOpen = () => setOpen(true);

  return (
    <Box
      sx={{
        position: 'fixed',
        ...position,
      }}
    >
      <SpeedDial
        open={open}
        onClose={handleClose}
        onOpen={handleOpen}
        icon={<SpeedDialIcon icon={icon} openIcon={openIcon} />}
        {...props}
      >
        {actions.map((action) => (
          <MuiSpeedDialAction
            key={action.name}
            icon={action.icon}
            tooltipTitle={action.tooltip || action.name}
            onClick={() => {
              action.onClick?.();
              handleClose();
            }}
            FabProps={{ disabled: action.disabled }}
          />
        ))}
      </SpeedDial>
    </Box>
  );
}