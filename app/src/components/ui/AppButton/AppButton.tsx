'use client';

import { forwardRef, ReactNode, useState } from 'react';
import {
  Button,
  ButtonProps as MuiButtonProps,
  CircularProgress,
  Box,
} from '@mui/material';

export interface AppButtonProps extends MuiButtonProps {
  /** Shows CircularProgress and disables interaction */
  loading?: boolean;
  /** Text shown while loading */
  loadingText?: string;
  /** If set, first click shows confirm state before firing onClick */
  confirmLabel?: string;
  /** Icon before label */
  leftIcon?: ReactNode;
  /** Icon after label */
  rightIcon?: ReactNode;
  /** Fully rounded border-radius */
  pill?: boolean;
  /** Adds box shadow for elevated CTA style */
  shadow?: boolean;
}

/**
 * Universal button component wrapping MUI Button.
 * Handles loading state, icon slots, and confirmation mode.
 * @example
 * <AppButton loading={isSubmitting} leftIcon={<SaveIcon />} onClick={handleSave}>
 *   Save Changes
 * </AppButton>
 */
const AppButton = forwardRef<HTMLButtonElement, AppButtonProps>(
  (
    {
      loading = false,
      loadingText = 'Loading...',
      confirmLabel,
      leftIcon,
      rightIcon,
      pill = false,
      shadow = false,
      children,
      disabled,
      onClick,
      sx,
      ...props
    },
    ref
  ) => {
    const [needsConfirm, setNeedsConfirm] = useState(false);

    const handleClick = (e: React.MouseEvent<HTMLButtonElement>) => {
      if (loading) return;

      if (confirmLabel && !needsConfirm) {
        setNeedsConfirm(true);
        return;
      }

      setNeedsConfirm(false);
      onClick?.(e);
    };

    const handleBlur = () => {
      if (needsConfirm) {
        setNeedsConfirm(false);
      }
    };

    const displayChildren = loading ? loadingText : children;

    return (
      <Button
        ref={ref}
        disabled={disabled || loading}
        onClick={handleClick}
        onBlur={handleBlur}
        startIcon={loading ? undefined : leftIcon}
        endIcon={loading ? undefined : rightIcon}
        sx={{
          borderRadius: pill ? '999px' : undefined,
          boxShadow: shadow ? '0 4px 20px rgba(41, 168, 223, 0.3)' : undefined,
          ...sx,
        }}
        {...props}
      >
        {loading && (
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <CircularProgress size={16} color="inherit" />
            {displayChildren}
          </Box>
        )}
        {!loading && (needsConfirm ? confirmLabel : displayChildren)}
      </Button>
    );
  }
);

AppButton.displayName = 'AppButton';

export { AppButton };