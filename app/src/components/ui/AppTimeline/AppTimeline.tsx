'use client';

import { ReactNode } from 'react';
import {
  Avatar,
  Box,
  Divider,
  Skeleton,
  Stack,
  Typography,
} from '@mui/material';

export interface TimelineEvent {
  id: string | number;
  timestamp: string | Date;
  label: string;
  description?: string;
  icon?: ReactNode;
  color?: 'primary' | 'secondary' | 'success' | 'error' | 'warning' | 'info' | 'grey';
  user?: {
    name: string;
    avatar?: string;
  };
}

export interface AppTimelineProps {
  /** Timeline events */
  events: TimelineEvent[];
  /** Loading state */
  loading?: boolean;
  /** Number of skeleton rows */
  skeletonCount?: number;
  /** Reduced spacing */
  compact?: boolean;
  /** Timeline position */
  position?: 'left' | 'right' | 'alternate';
}

const COLOR_MAP: Record<NonNullable<TimelineEvent['color']>, string> = {
  primary: 'primary.main',
  secondary: 'secondary.main',
  success: 'success.main',
  error: 'error.main',
  warning: 'warning.main',
  info: 'info.main',
  grey: 'text.disabled',
};

/**
 * Activity timeline / audit log display.
 * @example
 * <AppTimeline
 *   events={[
 *     { id: 1, timestamp: new Date(), label: 'Status changed', description: 'Lead moved to Contacted' }
 *   ]}
 * />
 */
export function AppTimeline({
  events,
  loading = false,
  skeletonCount = 4,
  compact = false,
  position = 'right',
}: AppTimelineProps) {
  const formatTimestamp = (timestamp: string | Date): string => {
    const date = typeof timestamp === 'string' ? new Date(timestamp) : timestamp;
    return date.toLocaleString();
  };

  if (loading) {
    return (
      <Stack spacing={compact ? 1 : 2}>
        {Array.from({ length: skeletonCount }).map((_, i) => (
          <Box
            key={i}
            sx={{
              display: 'grid',
              gridTemplateColumns: position === 'left' ? '1fr 32px minmax(0, 1fr)' : '120px 32px minmax(0, 1fr)',
              alignItems: 'start',
              gap: 1,
            }}
          >
            <Box>
              <Skeleton variant="text" width={90} />
            </Box>
            <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', pt: 0.5 }}>
              <Box sx={{ width: 10, height: 10, borderRadius: '50%', bgcolor: 'divider' }} />
              {i < skeletonCount - 1 && <Divider orientation="vertical" flexItem sx={{ my: 0.5 }} />}
            </Box>
            <Box>
              <Skeleton variant="text" width="65%" />
              <Skeleton variant="text" width="45%" />
            </Box>
          </Box>
        ))}
      </Stack>
    );
  }

  return (
    <Stack spacing={compact ? 1 : 2}>
      {events.map((event, index) => (
        <Box
          key={event.id}
          sx={{
            display: 'grid',
            gridTemplateColumns: position === 'left' ? '1fr 32px minmax(0, 1fr)' : '120px 32px minmax(0, 1fr)',
            alignItems: 'start',
            gap: 1,
            minHeight: compact ? 36 : 52,
          }}
        >
          <Box sx={{ pt: compact ? 0 : 0.25 }}>
            <Typography variant="caption" color="text.secondary">
              {formatTimestamp(event.timestamp)}
            </Typography>
          </Box>

          <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', pt: 0.5 }}>
            <Box
              sx={{
                width: 12,
                height: 12,
                borderRadius: '50%',
                bgcolor: event.color ? COLOR_MAP[event.color] : 'primary.main',
                display: 'grid',
                placeItems: 'center',
                color: 'common.white',
                fontSize: '0.6rem',
              }}
            >
              {event.icon}
            </Box>
            {index < events.length - 1 && <Divider orientation="vertical" flexItem sx={{ my: 0.5 }} />}
          </Box>

          <Box sx={{ pt: compact ? 0 : 0.25 }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              {event.user && (
                <Avatar
                  src={event.user.avatar}
                  sx={{ width: 24, height: 24, fontSize: '0.75rem' }}
                >
                  {event.user.name[0]}
                </Avatar>
              )}
              <Typography variant="body2" sx={{ fontWeight: 600 }}>
                {event.label}
              </Typography>
            </Box>
            {event.description && (
              <Typography variant="caption" color="text.secondary">
                {event.description}
              </Typography>
            )}
            </Box>
          </Box>
      ))}
      </Stack>
  );
}