'use client';

import {
  Alert,
  AlertProps as MuiAlertProps,
  AlertTitle,
  Collapse,
  IconButton,
  Box,
} from '@mui/material';
import { ExpandMore, ExpandLess } from '@mui/icons-material';
import { useState } from 'react';

export interface AppAlertProps extends MuiAlertProps {
  /** Renders AlertTitle */
  title?: string;
  /** Shorthand for text action button */
  actionLabel?: string;
  /** Callback for action button */
  onAction?: () => void;
  /** Toggle collapse */
  collapsible?: boolean;
}

/**
 * Inline alert banner wrapping MUI Alert with optional title and action button shorthand.
 * @example
 * <AppAlert severity="warning" title="Warning">
 *   This action cannot be undone.
 * </AppAlert>
 */
export function AppAlert({
  title,
  actionLabel,
  onAction,
  collapsible = false,
  children,
  action,
  ...props
}: AppAlertProps) {
  const [expanded, setExpanded] = useState(true);

  const collapseIcon = collapsible ? (
    <IconButton
      onClick={() => setExpanded(!expanded)}
      size="small"
      sx={{ color: 'inherit' }}
    >
      {expanded ? <ExpandLess /> : <ExpandMore />}
    </IconButton>
  ) : undefined;

  const actionButton = actionLabel ? (
    <Box
      component="button"
      onClick={onAction}
      sx={{
        background: 'transparent',
        border: 'none',
        color: 'inherit',
        cursor: 'pointer',
        fontWeight: 600,
        textDecoration: 'underline',
        ml: 1,
        '&:hover': { opacity: 0.8 },
      }}
    >
      {actionLabel}
    </Box>
  ) : (
    action
  );

  const content = (
    <>
      {title && <AlertTitle>{title}</AlertTitle>}
      {children}
    </>
  );

  if (collapsible) {
    return (
      <Alert
        action={collapseIcon}
        {...props}
      >
        <Collapse in={expanded}>
          {content}
        </Collapse>
      </Alert>
    );
  }

  return (
    <Alert action={actionButton} {...props}>
      {content}
    </Alert>
  );
}