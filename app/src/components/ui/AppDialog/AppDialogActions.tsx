'use client';

import { DialogActions, type DialogActionsProps } from '@mui/material';
import { AppButton } from '../AppButton';
import type { DialogAction } from './AppDialog';

export interface AppDialogActionsProps extends Omit<DialogActionsProps, 'children'> {
  primaryAction?: DialogAction;
  secondaryAction?: DialogAction;
  primaryColor?: DialogAction['color'];
}

export function AppDialogActions({
  primaryAction,
  secondaryAction,
  primaryColor,
  sx,
  ...props
}: AppDialogActionsProps) {
  if (!primaryAction && !secondaryAction) {
    return null;
  }

  return (
    <DialogActions sx={{ px: 3, pb: 2, ...sx }} {...props}>
      {secondaryAction && (
        <AppButton
          variant={secondaryAction.variant || 'outlined'}
          color={secondaryAction.color || 'inherit'}
          onClick={secondaryAction.onClick}
          disabled={secondaryAction.loading}
        >
          {secondaryAction.label}
        </AppButton>
      )}
      {primaryAction && (
        <AppButton
          variant={primaryAction.variant || 'contained'}
          color={primaryColor || primaryAction.color || 'primary'}
          onClick={primaryAction.onClick}
          loading={primaryAction.loading}
        >
          {primaryAction.label}
        </AppButton>
      )}
    </DialogActions>
  );
}
