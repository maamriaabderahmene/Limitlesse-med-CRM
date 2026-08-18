'use client';

import { Badge, BadgeProps as MuiBadgeProps } from '@mui/material';

export interface AppBadgeProps extends MuiBadgeProps {
  /** Shows colored dot indicator instead of count */
  dot?: boolean;
  /** Color of the dot (if dot is true) */
  dotColor?: 'primary' | 'secondary' | 'success' | 'error' | 'warning' | 'info' | 'default';
}

/**
 * Badge wrapper for notifications and status indicators.
 * @example
 * <AppBadge badgeContent={4} color="primary">
 *   <Notifications />
 * </AppBadge>
 */
export function AppBadge({
  dot = false,
  dotColor = 'primary',
  children,
  ...props
}: AppBadgeProps) {
  if (dot) {
    return (
      <Badge
        variant="dot"
        color={dotColor}
        sx={{
          '& .MuiBadge-badge': {
            width: 8,
            height: 8,
            minWidth: 8,
            borderRadius: '50%',
          },
        }}
        {...props}
      >
        {children}
      </Badge>
    );
  }

  return <Badge {...props}>{children}</Badge>;
}