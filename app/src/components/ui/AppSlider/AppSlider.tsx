'use client';

import { forwardRef } from 'react';
import {
  Slider,
  SliderProps as MuiSliderProps,
  Typography,
  Box,
  FormControl,
  FormLabel,
  FormHelperText,
} from '@mui/material';

export interface AppSliderProps extends MuiSliderProps {
  /** Label for the slider */
  label?: string;
  /** Helper text below slider */
  helperText?: string;
  /** Show value display */
  showValue?: boolean;
  /** Format value display */
  valueFormat?: (value: number | number[]) => string;
}

/**
 * Slider wrapping MUI Slider.
 * @example
 * <AppSlider
 *   label="Volume"
 *   value={volume}
 *   onChange={(_, value) => setVolume(value)}
 *   showValue
 * />
 */
const AppSlider = forwardRef<HTMLSpanElement, AppSliderProps>(
  ({ label, helperText, showValue = false, valueFormat, value, ...props }, ref) => {
    const formatValue = (val: number | number[]): string => {
      if (valueFormat) return valueFormat(val);
      if (Array.isArray(val)) return val.join(' - ');
      return String(val);
    };

    const sliderElement = <Slider value={value} ref={ref} {...props} />;

    if (!label && !helperText && !showValue) {
      return sliderElement;
    }

    return (
      <FormControl fullWidth>
        {(label || showValue) && (
          <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 1 }}>
            {label && <FormLabel sx={{ color: 'text.primary' }}>{label}</FormLabel>}
            {showValue && (
              <Typography variant="body2" color="primary.main" sx={{ fontWeight: 600 }}>
                {formatValue(value as number | number[])}
              </Typography>
            )}
          </Box>
        )}
        {sliderElement}
        {helperText && <FormHelperText>{helperText}</FormHelperText>}
      </FormControl>
    );
  }
);

AppSlider.displayName = 'AppSlider';

export { AppSlider };