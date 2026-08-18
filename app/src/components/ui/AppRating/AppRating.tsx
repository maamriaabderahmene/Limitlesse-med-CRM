'use client';

import { forwardRef } from 'react';
import { Rating, RatingProps as MuiRatingProps } from '@mui/material';
import { Star, StarBorder } from '@mui/icons-material';

export interface AppRatingProps extends MuiRatingProps {
  /** Size variant */
  size?: 'small' | 'medium' | 'large';
  /** Read-only mode */
  readOnly?: boolean;
  /** Show average rating text */
  showValue?: boolean;
}

/**
 * Rating component wrapping MUI Rating.
 * @example
 * <AppRating
 *   value={4.5}
 *   precision={0.5}
 *   readOnly
 *   showValue
 * />
 */
const AppRating = forwardRef<HTMLSpanElement, AppRatingProps>(
  ({ size = 'medium', readOnly = false, showValue = false, value, ...props }, ref) => {
    return (
      <span ref={ref}>
        <Rating
          value={value}
          size={size}
          readOnly={readOnly}
          icon={<Star fontSize="inherit" />}
          emptyIcon={<StarBorder fontSize="inherit" />}
          {...props}
        />
        {showValue && typeof value === 'number' && (
          <span style={{ marginLeft: 8, fontWeight: 500 }}>{value.toFixed(1)}</span>
        )}
      </span>
    );
  }
);

AppRating.displayName = 'AppRating';

export { AppRating };