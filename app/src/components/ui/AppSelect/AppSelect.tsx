'use client';

import { forwardRef, ReactNode } from 'react';
import {
  FormControl,
  InputLabel,
  Select,
  SelectProps as MuiSelectProps,
  FormHelperText,
  MenuItem,
  CircularProgress,
  Box,
} from '@mui/material';

export interface SelectOption {
  value: string | number;
  label: string;
  disabled?: boolean;
  icon?: ReactNode;
}

export interface AppSelectProps extends Omit<MuiSelectProps, 'children'> {
  /** Label for the select field */
  label?: string;
  /** Helper text shown below the select */
  helperText?: string;
  /** Error state */
  error?: boolean;
  /** Options to display in the dropdown */
  options?: SelectOption[];
  /** Shows skeleton option list */
  loading?: boolean;
  /** Text shown when no options available */
  emptyText?: string;
  /** Full width (default true) */
  fullWidth?: boolean;
}

/**
 * Reusable select field wrapping MUI Select with FormControl boilerplate.
 * Supports async option loading.
 * @example
 * <AppSelect
 *   label="Status"
 *   options={[
 *     { value: 'active', label: 'Active' },
 *     { value: 'inactive', label: 'Inactive' }
 *   ]}
 * />
 */
const AppSelect = forwardRef<HTMLDivElement, AppSelectProps>(
  (
    {
      label,
      helperText,
      error = false,
      options = [],
      loading = false,
      emptyText = 'No options',
      fullWidth = true,
      value,
      onChange,
      ...props
    },
    ref
  ) => {
    const selectId = props.id || `select-${label?.toLowerCase().replace(/\s+/g, '-')}`;
    const labelId = `${selectId}-label`;

    return (
      <FormControl fullWidth={fullWidth} error={error} ref={ref}>
        {label && <InputLabel id={labelId}>{label}</InputLabel>}
        <Select
          labelId={labelId}
          value={value}
          onChange={onChange}
          label={label}
          disabled={loading || props.disabled}
          {...props}
        >
          {loading ? (
            <MenuItem disabled>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <CircularProgress size={16} />
                Loading...
              </Box>
            </MenuItem>
          ) : options.length === 0 ? (
            <MenuItem disabled value="">
              <em>{emptyText}</em>
            </MenuItem>
          ) : (
            options.map((option) => (
              <MenuItem
                key={option.value}
                value={option.value}
                disabled={option.disabled}
              >
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                  {option.icon}
                  {option.label}
                </Box>
              </MenuItem>
            ))
          )}
        </Select>
        {helperText && <FormHelperText>{helperText}</FormHelperText>}
      </FormControl>
    );
  }
);

AppSelect.displayName = 'AppSelect';

export { AppSelect };