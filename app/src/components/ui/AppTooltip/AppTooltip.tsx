'use client';

import { Fragment } from 'react';
import {
  Tooltip,
  TooltipProps as MuiTooltipProps,
  Box,
  Typography,
} from '@mui/material';

export interface AppTooltipProps extends MuiTooltipProps {
  /** Keyboard shortcut shown in tooltip */
  kbd?: string[];
  /** Renders children as ReactNode in a styled popover */
  rich?: boolean;
}

/**
 * Tooltip with rich content support and keyboard shortcut display.
 * @example
 * <AppTooltip title="Save" kbd={['Ctrl', 'S']}>
 *   <IconButton><Save /></IconButton>
 * </AppTooltip>
 */
export function AppTooltip({
  title,
  kbd,
  rich = false,
  children,
  ...props
}: AppTooltipProps) {
  const renderTitle = () => {
    if (rich && typeof title !== 'string') {
      return title;
    }

    if (kbd && kbd.length > 0) {
      return (
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
          <Typography variant="caption">{title}</Typography>
          {kbd.map((key, i) => (
            <Fragment key={i}>
              <Box
                component="kbd"
                sx={{
                  px: 0.75,
                  py: 0.25,
                  borderRadius: 0.5,
                  bgcolor: 'rgba(255,255,255,0.1)',
                  fontSize: '0.7rem',
                  fontFamily: 'monospace',
                }}
              >
                {key}
              </Box>
              {i < kbd.length - 1 && <Typography variant="caption">+</Typography>}
            </Fragment>
          ))}
        </Box>
      );
    }

    return title;
  };

  return (
    <Tooltip title={renderTitle()} {...props}>
      <span>{children}</span>
    </Tooltip>
  );
}