'use client';

import { ReactNode } from 'react';
import {
  Skeleton,
  SkeletonProps as MuiSkeletonProps,
  Box,
  Card,
  CardContent,
  Stack,
} from '@mui/material';

export interface AppSkeletonProps extends MuiSkeletonProps {
  /** Predefined skeleton preset */
  preset?: 'text' | 'paragraph' | 'card' | 'table' | 'avatar-text' | 'list';
  /** Number of rows (for table/list presets) */
  rows?: number;
  /** Number of columns (for table preset) */
  cols?: number;
  /** If false, renders children (loading gate pattern) */
  show?: boolean;
  /** Children to render when show is false */
  children?: ReactNode;
}

/**
 * Predefined skeleton presets for common content shapes.
 * Reduces boilerplate skeleton copy-paste.
 * @example
 * <AppSkeleton preset="card" />
 * <AppSkeleton preset="table" rows={5} cols={4} />
 * <AppSkeleton show={loading}>{data}</AppSkeleton>
 */
export function AppSkeleton({
  preset,
  rows = 3,
  cols = 4,
  show = true,
  children,
  ...props
}: AppSkeletonProps) {
  if (!show && children) {
    return <>{children}</>;
  }

  const renderSkeleton = () => {
    switch (preset) {
      case 'text':
        return <Skeleton variant="text" width="100%" height={24} {...props} />;

      case 'paragraph':
        return (
          <Box sx={{ width: '100%', ...props.sx }}>
            <Skeleton variant="text" width="100%" height={20} />
            <Skeleton variant="text" width="95%" height={20} />
            <Skeleton variant="text" width="80%" height={20} />
          </Box>
        );

      case 'card':
        return (
          <Card sx={{ mb: 2, ...props.sx }}>
            <Box sx={{ pt: 2, pl: 2 }}>
              <Skeleton variant="rectangular" height={140} />
            </Box>
            <CardContent>
              <Skeleton variant="text" height={28} />
              <Skeleton variant="text" width="60%" height={20} />
            </CardContent>
          </Card>
        );

      case 'table':
        return (
          <Box sx={{ width: '100%', ...props.sx }}>
            {/* Header */}
            <Box sx={{ display: 'flex', gap: 2, mb: 2, px: 2 }}>
              {Array.from({ length: cols }).map((_, i) => (
                <Skeleton key={i} variant="text" sx={{ flex: 1 }} height={30} />
              ))}
            </Box>
            {/* Rows */}
            {Array.from({ length: rows }).map((_, rowIndex) => (
              <Box key={rowIndex} sx={{ display: 'flex', gap: 2, mb: 1.5, px: 2 }}>
                {Array.from({ length: cols }).map((_, colIndex) => (
                  <Skeleton key={colIndex} variant="text" sx={{ flex: 1 }} height={24} />
                ))}
              </Box>
            ))}
          </Box>
        );

      case 'avatar-text':
        return (
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, ...props.sx }}>
            <Skeleton variant="circular" width={40} height={40} />
            <Box sx={{ flex: 1 }}>
              <Skeleton variant="text" width="40%" height={20} />
              <Skeleton variant="text" width="60%" height={16} />
            </Box>
          </Box>
        );

      case 'list':
        return (
          <Stack spacing={2} sx={{ ...props.sx }}>
            {Array.from({ length: rows }).map((_, i) => (
              <Box key={i} sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                <Skeleton variant="circular" width={40} height={40} />
                <Box sx={{ flex: 1 }}>
                  <Skeleton variant="text" width="50%" height={20} />
                  <Skeleton variant="text" width="30%" height={16} />
                </Box>
              </Box>
            ))}
          </Stack>
        );

      default:
        return <Skeleton {...props} />;
    }
  };

  return renderSkeleton();
}