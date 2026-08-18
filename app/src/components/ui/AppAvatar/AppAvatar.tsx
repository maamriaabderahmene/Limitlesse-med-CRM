'use client';

import {
  Avatar,
  AvatarProps as MuiAvatarProps,
  Badge,
} from '@mui/material';

export interface AppAvatarProps extends MuiAvatarProps {
  /** Generates initials + deterministic background if src fails */
  name?: string;
  /** Preset sizes */
  size?: number | 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  /** Status badge overlay */
  status?: 'online' | 'offline' | 'away' | 'busy';
  /** White border ring (for stacked avatars) */
  bordered?: boolean;
  /** Square with rounded corners instead of circle */
  square?: boolean;
}

const SIZE_MAP = {
  xs: 24,
  sm: 32,
  md: 40,
  lg: 56,
  xl: 80,
};

const STATUS_COLORS = {
  online: '#10b981',
  offline: '#6b7280',
  away: '#f59e0b',
  busy: '#ef4444',
};

/**
 * User/entity avatar with auto-generated initials and deterministic color.
 * Supports status badge overlay.
 * @example
 * <AppAvatar name="John Doe" status="online" />
 * <AppAvatar src="/avatar.png" size="lg" bordered />
 */
export function AppAvatar({
  name,
  size = 'md',
  status,
  bordered = false,
  square = false,
  src,
  alt,
  sx,
  ...props
}: AppAvatarProps) {
  const numericSize = typeof size === 'number' ? size : SIZE_MAP[size] || 40;

  // Generate deterministic color from name
  const getColorFromName = (nameStr: string): string => {
    const colors = [
      '#29a8df', '#10b981', '#f59e0b', '#ef4444', '#3b82f6',
      '#8b5cf6', '#ec4899', '#14b8a6', '#f97316', '#6366f1',
    ];
    let hash = 0;
    for (let i = 0; i < nameStr.length; i++) {
      hash = nameStr.charCodeAt(i) + ((hash << 5) - hash);
    }
    return colors[Math.abs(hash) % colors.length];
  };

  // Generate initials from name
  const getInitials = (nameStr: string): string => {
    const parts = nameStr.trim().split(' ');
    if (parts.length >= 2) {
      return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
    }
    return nameStr.substring(0, 2).toUpperCase();
  };

  const avatarContent = (
    <Avatar
      src={src}
      alt={alt || name}
      sx={{
        width: numericSize,
        height: numericSize,
        fontSize: numericSize * 0.4,
        bgcolor: !src && name ? getColorFromName(name) : undefined,
        border: bordered ? '2px solid' : undefined,
        borderColor: bordered ? 'background.paper' : undefined,
        borderRadius: square ? 2 : '50%',
        ...sx,
      }}
      {...props}
    >
      {!src && name && getInitials(name)}
    </Avatar>
  );

  if (status) {
    const badgeSize = numericSize * 0.25;
    return (
      <Badge
        overlap="circular"
        anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
        sx={{
          '& .MuiBadge-badge': {
            width: badgeSize,
            height: badgeSize,
            minWidth: badgeSize,
            borderRadius: '50%',
            bgcolor: STATUS_COLORS[status],
            border: '2px solid',
            borderColor: 'background.default',
          },
        }}
        badgeContent=""
      >
        {avatarContent}
      </Badge>
    );
  }

  return avatarContent;
}