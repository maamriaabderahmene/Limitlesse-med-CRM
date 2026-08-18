'use client';

import { useState, useEffect, ReactNode } from 'react';
import {
  Autocomplete,
  AutocompleteProps as MuiAutocompleteProps,
  TextField,
  CircularProgress,
  Chip,
  Box,
} from '@mui/material';

export interface AppAutocompleteProps<T>
  extends Omit<MuiAutocompleteProps<T, boolean, false, false>, 'renderInput' | 'options'> {
  /** Label for the text field */
  label?: string;
  /** Async options loader */
  fetchOptions?: (inputValue: string) => Promise<T[]>;
  /** Debounce for fetchOptions */
  debounceMs?: number;
  /** Custom chip render per selection */
  renderTag?: (option: T) => ReactNode;
  /** Message when no options found */
  emptyText?: string;
  /** Static options (alternative to fetchOptions) */
  options?: T[];
  /** Get option label */
  getOptionLabel?: (option: T) => string;
  /** Caps multi-select count */
  maxSelections?: number;
  /** Adds 'Select All' option in multi mode */
  showSelectAll?: boolean;
  /** Helper text */
  helperText?: string;
  /** Error state */
  error?: boolean;
}

/**
 * Async-capable, multi-select, groupable autocomplete.
 * @example
 * <AppAutocomplete<UserOption>
 *   fetchOptions={searchUsers}
 *   multiple
 *   renderTag={(u) => <AppChip label={u.name} />}
 *   label="Assign to"
 * />
 */
export function AppAutocomplete<T extends { id?: string | number; label?: string }>({
  label,
  fetchOptions,
  debounceMs = 300,
  renderTag,
  emptyText = 'No options',
  options: staticOptions = [],
  getOptionLabel,
  maxSelections,
  showSelectAll = false,
  multiple,
  helperText,
  error = false,
  loading: externalLoading,
  ...props
}: AppAutocompleteProps<T>) {
  const [options, setOptions] = useState<T[]>(staticOptions);
  const [loading, setLoading] = useState(false);
  const [inputValue, setInputValue] = useState('');

  useEffect(() => {
    if (!fetchOptions) {
      setOptions(staticOptions);
      return;
    }

    const timeoutId = setTimeout(async () => {
      setLoading(true);
      try {
        const results = await fetchOptions(inputValue);
        setOptions(results);
      } catch {
        setOptions([]);
      } finally {
        setLoading(false);
      }
    }, debounceMs);

    return () => clearTimeout(timeoutId);
  }, [inputValue, fetchOptions, debounceMs, staticOptions]);

  const defaultGetOptionLabel = (option: T): string => {
    if (typeof option === 'string') return option;
    return (option as { label?: string }).label || String(option);
  };

  const listboxDataAttributes = {
    ...(showSelectAll ? { 'data-show-select-all': 'true' } : {}),
    ...(typeof maxSelections === 'number'
      ? { 'data-max-selections': String(maxSelections) }
      : {}),
  };

  const isOptionEqualToValue = (option: T, value: T): boolean => {
    const optionId = (option as { id?: string | number }).id;
    const valueId = (value as { id?: string | number }).id;
    if (optionId && valueId) return optionId === valueId;
    return option === value;
  };

  return (
    <Autocomplete<T, boolean, false, false>
      options={options}
      getOptionLabel={getOptionLabel || defaultGetOptionLabel}
      isOptionEqualToValue={isOptionEqualToValue}
      loading={loading || externalLoading}
      multiple={multiple}
      inputValue={inputValue}
      onInputChange={(_, newInputValue) => setInputValue(newInputValue)}
      renderTags={
        multiple
          ? (tagValue, getTagProps) => {
              if (renderTag) {
                return tagValue.map((option, index) => (
                  <Box key={index} sx={{ mr: 0.5 }}>
                    {renderTag(option)}
                  </Box>
                ));
              }

              return tagValue.map((option, index) => (
                (() => {
                  const tagProps = getTagProps({ index });
                  const { key, ...chipProps } = tagProps;

                  return (
                    <Chip
                      key={key}
                      {...chipProps}
                      label={getOptionLabel ? getOptionLabel(option) : defaultGetOptionLabel(option)}
                      size="small"
                    />
                  );
                })()
              ));
            }
          : undefined
      }
      noOptionsText={emptyText}
      disableCloseOnSelect={Boolean(multiple || showSelectAll)}
      ListboxProps={{
        ...listboxDataAttributes,
        ...(props.ListboxProps || {}),
      }}
      renderInput={(params) => (
        <TextField
          {...params}
          label={label}
          error={error}
          helperText={helperText}
          InputProps={{
            ...params.InputProps,
            endAdornment: (
              <>
                {(loading || externalLoading) ? <CircularProgress size={16} /> : null}
                {params.InputProps.endAdornment}
              </>
            ),
          }}
        />
      )}
      {...props}
    />
  );
}