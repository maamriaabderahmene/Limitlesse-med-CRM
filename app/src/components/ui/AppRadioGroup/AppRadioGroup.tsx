'use client';

import { forwardRef, ReactNode } from 'react';
import {
  RadioGroup,
  RadioGroupProps as MuiRadioGroupProps,
  Radio,
  FormControl,
  FormControlLabel,
  FormLabel,
  FormHelperText,
} from '@mui/material';

export interface RadioOption {
  value: string;
  label: string;
  disabled?: boolean;
  description?: string;
}

export interface AppRadioGroupProps extends MuiRadioGroupProps {
  /** Label for the group */
  label?: string;
  /** Helper text */
  helperText?: string;
  /** Error state */
  error?: boolean;
  /** Radio options */
  options: RadioOption[];
  /** Render custom option */
  renderOption?: (option: RadioOption) => ReactNode;
  /** Row layout */
  row?: boolean;
}

/**
 * Radio group wrapping MUI RadioGroup.
 * @example
 * <AppRadioGroup
 *   label="Status"
 *   value={status}
 *   onChange={(e) => setStatus(e.target.value)}
 *   options={[
 *     { value: 'active', label: 'Active' },
 *     { value: 'inactive', label: 'Inactive' }
 *   ]}
 * />
 */
const AppRadioGroup = forwardRef<HTMLDivElement, AppRadioGroupProps>(
  (
    { label, helperText, error = false, options, renderOption, row = false, value, onChange, ...props },
    ref
  ) => {
    return (
      <FormControl error={error} ref={ref}>
        {label && <FormLabel sx={{ mb: 1, color: 'text.primary' }}>{label}</FormLabel>}
        <RadioGroup value={value} onChange={onChange} row={row} {...props}>
          {options.map((option) => (
            <FormControlLabel
              key={option.value}
              value={option.value}
              control={<Radio />}
              label={
                renderOption ? (
                  renderOption(option)
                ) : (
                  <span>
                    {option.label}
                    {option.description && (
                      <span style={{ display: 'block', fontSize: '0.75rem', color: 'text.secondary' }}>
                        {option.description}
                      </span>
                    )}
                  </span>
                )
              }
              disabled={option.disabled}
            />
          ))}
        </RadioGroup>
        {helperText && <FormHelperText>{helperText}</FormHelperText>}
      </FormControl>
    );
  }
);

AppRadioGroup.displayName = 'AppRadioGroup';

export { AppRadioGroup };