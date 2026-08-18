'use client';

import { ReactNode } from 'react';
import {
  Drawer,
  DrawerProps as MuiDrawerProps,
  Box,
  Typography,
  IconButton,
  Divider,
} from '@mui/material';
import { Close } from '@mui/icons-material';

export interface AppDrawerProps extends Omit<MuiDrawerProps, 'title' | 'onClose'> {
  /** Drawer title */
  title?: string | ReactNode;
  /** Subtitle below title */
  subtitle?: string;
  /** Drawer width */
  width?: number | string;
  /** Callback when drawer closes */
  onClose?: () => void;
  /** Sticky footer actions */
  actions?: ReactNode;
  /** Skeleton overlay */
  loading?: boolean;
  /** Prevents close when form is dirty */
  preventCloseOnDirty?: boolean;
  /** Form dirty state */
  isDirty?: boolean;
}

/**
 * Side panel / navigation drawer with header, scrollable body, and sticky footer.
 * @example
 * <AppDrawer
 *   open={open}
 *   title="Edit User"
 *   onClose={handleClose}
 *   actions={<AppButton onClick={handleSave}>Save</AppButton>}
 * >
 *   Content here
 * </AppDrawer>
 */
export function AppDrawer({
  title,
  subtitle,
  width = 420,
  onClose,
  actions,
  loading = false,
  preventCloseOnDirty = false,
  isDirty = false,
  children,
  ...props
}: AppDrawerProps) {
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

  return (
    <Drawer
      anchor="right"
      onClose={handleClose}
      PaperProps={{
        sx: {
          width,
          borderRadius: '16px 0 0 16px',
        },
      }}
      {...props}
    >
      {/* Header */}
      {(title || onClose) && (
        <Box
          sx={{
            display: 'flex',
            alignItems: 'flex-start',
            justifyContent: 'space-between',
            p: 3,
            borderBottom: '1px solid',
            borderColor: 'divider',
          }}
        >
          <Box>
            {typeof title === 'string' ? (
              <Typography variant="h6" sx={{ fontWeight: 700 }}>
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
      )}

      {/* Content */}
      <Box
        sx={{
          flex: 1,
          overflowY: 'auto',
          p: 3,
          opacity: loading ? 0.5 : 1,
          pointerEvents: loading ? 'none' : 'auto',
        }}
      >
        {children}
      </Box>

      {/* Footer */}
      {actions && (
        <>
          <Divider />
          <Box
            sx={{
              p: 2,
              display: 'flex',
              justifyContent: 'flex-end',
              gap: 1,
              bgcolor: 'background.paper',
            }}
          >
            {actions}
          </Box>
        </>
      )}
    </Drawer>
  );
}