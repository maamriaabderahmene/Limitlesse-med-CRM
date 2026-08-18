'use client';

import { forwardRef } from 'react';
import {
  Checkbox,
  CheckboxProps as MuiCheckboxProps,
  FormControlLabel,
  FormControl,
  FormHelperText,
} from '@mui/material';

export interface AppCheckboxProps extends MuiCheckboxProps {
  /** Label for the checkbox */
  label?: string;
  /** Helper text shown below */
  helperText?: string;
  /** Error state */
  error?: boolean;
}

/**
 * Checkbox wrapping MUI Checkbox.
 * @example
 * <AppCheckbox
 *   label="I agree to terms"
 *   checked={agreed}
 *   onChange={(e) => setAgreed(e.target.checked)}
 * />
 */
const AppCheckbox = forwardRef<HTMLButtonElement, AppCheckboxProps>(
  ({ label, helperText, error = false, checked, onChange, ...props }, ref) => {
    const checkboxElement = <Checkbox checked={checked} onChange={onChange} ref={ref} {...props} />;

    if (!label && !helperText) {
      return checkboxElement;
    }

    return (
      <FormControl error={error}>
        <FormControlLabel control={checkboxElement} label={label} />
        {helperText && <FormHelperText>{helperText}</FormHelperText>}
      </FormControl>
    );
  }
);

AppCheckbox.displayName = 'AppCheckbox';

export { AppCheckbox };