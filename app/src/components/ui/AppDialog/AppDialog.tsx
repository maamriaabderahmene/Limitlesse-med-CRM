'use client';

import { ReactNode } from 'react';
import {
  Dialog,
  DialogProps as MuiDialogProps,
  DialogTitle,
  DialogContent,
  IconButton,
  Box,
  Typography,
} from '@mui/material';
import { Close } from '@mui/icons-material';
import { AppDialogActions } from './AppDialogActions';

export interface DialogAction {
  label: string;
  onClick: () => void;
  loading?: boolean;
  color?: 'primary' | 'secondary' | 'error' | 'info' | 'success' | 'warning';
  variant?: 'text' | 'outlined' | 'contained';
}

export interface AppDialogProps extends Omit<MuiDialogProps, 'title'> {
  /** Dialog title (string or ReactNode) */
  title?: string | ReactNode;
  /** Subtitle below the title */
  subtitle?: string;
  /** Icon shown in header left */
  icon?: ReactNode;
  /** Callback when dialog closes */
  onClose?: () => void;
  /** Primary action button config */
  primaryAction?: DialogAction;
  /** Secondary action button config */
  secondaryAction?: DialogAction;
  /** Blocks backdrop/ESC close if form is dirty */
  preventCloseOnDirty?: boolean;
  /** Form dirty state (passed from form) */
  isDirty?: boolean;
  /** Dialog variant */
  variant?: 'default' | 'confirm' | 'destructive' | 'info';
  /** Dialog size */
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl' | 'fullscreen';
}

/**
 * Unified dialog/modal component wrapping MUI Dialog.
 * Handles confirm dialogs, form dialogs, info dialogs.
 * Manages loading on primary action, close prevention when dirty.
 * @example
 * <AppDialog
 *   open={open}
 *   title="Delete Record"
 *   variant="destructive"
 *   primaryAction={{ label: 'Delete', onClick: handleDelete, color: 'error' }}
 *   onClose={handleClose}
 * >
 *   <AppAlert severity="warning">This action is irreversible.</AppAlert>
 * </AppDialog>
 */
export function AppDialog({
  open,
  title,
  subtitle,
  icon,
  onClose,
  primaryAction,
  secondaryAction,
  preventCloseOnDirty = false,
  isDirty = false,
  variant = 'default',
  size = 'md',
  children,
  maxWidth = 'sm',
  ...props
}: AppDialogProps) {
  const canClose = !(preventCloseOnDirty && isDirty);

  const handleClose = (
    _event: object,
    reason: 'backdropClick' | 'escapeKeyDown'
  ) => {
    void _event;
    void reason;
    if (!canClose) return;
    onClose?.();
  };

  const handleHeaderClose = () => {
    if (!canClose) return;
    onClose?.();
  };

  const getPrimaryActionColor = () => {
    if (variant === 'destructive') return 'error';
    if (primaryAction?.color) return primaryAction.color;
    return 'primary';
  };

  const sizeToMaxWidth = {
    xs: 'xs' as const,
    sm: 'sm' as const,
    md: 'md' as const,
    lg: 'lg' as const,
    xl: 'xl' as const,
    fullscreen: false as const,
  };

  return (
    <Dialog
      open={open}
      onClose={handleClose}
      maxWidth={sizeToMaxWidth[size] ?? maxWidth}
      fullWidth
      fullScreen={size === 'fullscreen'}
      {...props}
    >
      {(title || onClose) && (
        <DialogTitle>
          <Box sx={{ display: 'flex', alignItems: 'flex-start', gap: 1 }}>
            {icon && <Box sx={{ color: 'primary.main', mt: 0.5 }}>{icon}</Box>}
            <Box sx={{ flex: 1 }}>
              {typeof title === 'string' ? (
                <Typography variant="h6" component="div">
                  {title}
                </Typography>
              ) : (
                title
              )}
              {subtitle && (
                <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
                  {subtitle}
                </Typography>
              )}
            </Box>
            {onClose && (
              <IconButton
                onClick={handleHeaderClose}
                sx={{
                  color: 'text.secondary',
                  '&:hover': { color: 'text.primary' },
                }}
              >
                <Close />
              </IconButton>
            )}
          </Box>
        </DialogTitle>
      )}
      <DialogContent>{children}</DialogContent>
      <AppDialogActions
        primaryAction={primaryAction}
        secondaryAction={secondaryAction}
        primaryColor={getPrimaryActionColor()}
      />
    </Dialog>
  );
}