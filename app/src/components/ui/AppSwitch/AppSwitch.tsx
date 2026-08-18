'use client';

import { forwardRef } from 'react';
import {
  Switch,
  SwitchProps as MuiSwitchProps,
  FormControlLabel,
  FormControl,
  FormHelperText,
} from '@mui/material';

export interface AppSwitchProps extends MuiSwitchProps {
  /** Label for the switch */
  label?: string;
  /** Helper text shown below */
  helperText?: string;
  /** Error state */
  error?: boolean;
  /** Size variant */
  size?: 'small' | 'medium';
}

/**
 * Toggle switch wrapping MUI Switch.
 * @example
 * <AppSwitch
 *   label="Dark mode"
 *   checked={isDark}
 *   onChange={(e) => setIsDark(e.target.checked)}
 * />
 */
const AppSwitch = forwardRef<HTMLButtonElement, AppSwitchProps>(
  ({ label, helperText, error = false, size = 'medium', checked, onChange, ...props }, ref) => {
    const switchElement = <Switch checked={checked} onChange={onChange} size={size} ref={ref} {...props} />;

    if (!label && !helperText) {
      return switchElement;
    }

    return (
      <FormControl error={error}>
        <FormControlLabel control={switchElement} label={label} />
        {helperText && <FormHelperText>{helperText}</FormHelperText>}
      </FormControl>
    );
  }
);

AppSwitch.displayName = 'AppSwitch';

export { AppSwitch };