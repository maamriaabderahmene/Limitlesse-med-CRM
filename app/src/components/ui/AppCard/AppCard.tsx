'use client';

import { ReactNode } from 'react';
import {
  Card,
  CardProps as MuiCardProps,
  CardHeader,
  CardContent,
  CardActions,
  CardActionArea,
} from '@mui/material';
import Link from 'next/link';

export interface AppCardProps extends MuiCardProps {
  /** Card title */
  title?: string;
  /** Card subtitle */
  subtitle?: string;
  /** Avatar in header */
  avatar?: ReactNode;
  /** Action in header right */
  headerAction?: ReactNode;
  /** Footer actions */
  footer?: ReactNode;
  /** Wraps entire card in CardActionArea + Link */
  href?: string;
  /** Removes default padding */
  noPadding?: boolean;
  /** Border instead of shadow */
  outlined?: boolean;
  /** Elevation 0 */
  flat?: boolean;
}

/**
 * Composable card wrapping MUI Card with consistent padding, header slots, and hover state.
 * @example
 * <AppCard
 *   title="Analytics"
 *   subtitle="Last 30 days"
 *   headerAction={<IconButton><MoreVert /></IconButton>}
 * >
 *   Content here
 * </AppCard>
 */
export function AppCard({
  title,
  subtitle,
  avatar,
  headerAction,
  footer,
  href,
  noPadding = false,
  outlined = true,
  flat = true,
  children,
  sx,
  ...props
}: AppCardProps) {
  const cardContent = (
    <>
      {(title || subtitle || avatar || headerAction) && (
        <CardHeader
          avatar={avatar}
          action={headerAction}
          title={title}
          subheader={subtitle}
        />
      )}
      <CardContent sx={{ p: noPadding ? 0 : undefined, '&:last-child': { pb: noPadding ? 0 : undefined } }}>
        {children}
      </CardContent>
      {footer && (
        <CardActions>
          {footer}
        </CardActions>
      )}
    </>
  );

  return (
    <Card
      variant={outlined ? 'outlined' : 'elevation'}
      elevation={flat ? 0 : undefined}
      sx={{
        height: '100%',
        ...sx,
      }}
      {...props}
    >
      {href ? (
        <CardActionArea component={Link} href={href}>
          {cardContent}
        </CardActionArea>
      ) : (
        cardContent
      )}
    </Card>
  );
}