'use client';

import { forwardRef, ReactNode, useState } from 'react';
import {
  TextField,
  TextFieldProps as MuiTextFieldProps,
  InputAdornment,
  IconButton,
  Box,
} from '@mui/material';
import { Visibility, VisibilityOff, Close } from '@mui/icons-material';

export type AppTextFieldProps = MuiTextFieldProps & {
  /** Shows character count helper */
  maxLength?: number;
  /** Shows X button when field has value */
  showClear?: boolean;
  /** Adds visibility toggle for type='password' */
  passwordToggle?: boolean;
  /** Left adornment */
  prefix?: ReactNode;
  /** Right adornment */
  suffix?: ReactNode;
  /** Shows skeleton or spinner in the field */
  loading?: boolean;
};

/**
 * Universal text input wrapping MUI TextField.
 * Handles helperText, character count, clear button, password toggle, prefix/suffix adornments.
 * @example
 * <AppTextField
 *   label="Email"
 *   type="email"
 *   showClear
 *   maxLength={120}
 *   prefix={<EmailIcon fontSize="small" />}
 * />
 */
const AppTextField = forwardRef<HTMLDivElement, AppTextFieldProps>(
  (
    {
      maxLength,
      showClear = false,
      passwordToggle = false,
      prefix,
      suffix,
      loading = false,
      value,
      onChange,
      type,
      helperText,
      InputProps,
      ...props
    },
    ref
  ) => {
    const [showPassword, setShowPassword] = useState(false);
    const internalValue = value as string | undefined;

    const handleClear = () => {
      if (onChange) {
        const event = {
          target: { value: '' },
        } as React.ChangeEvent<HTMLInputElement>;
        onChange(event);
      }
    };

    const getEndAdornment = () => {
      const adornments: ReactNode[] = [];

      // Password toggle
      if (passwordToggle && type === 'password') {
        adornments.push(
          <IconButton
            key="password-toggle"
            onClick={() => setShowPassword(!showPassword)}
            edge="end"
            size="small"
            sx={{ color: 'text.secondary' }}
          >
            {showPassword ? <VisibilityOff fontSize="small" /> : <Visibility fontSize="small" />}
          </IconButton>
        );
      }

      // Clear button
      if (showClear && internalValue && !loading) {
        adornments.push(
          <IconButton
            key="clear"
            onClick={handleClear}
            edge="end"
            size="small"
            sx={{ color: 'text.secondary' }}
          >
            <Close fontSize="small" />
          </IconButton>
        );
      }

      // Suffix
      if (suffix) {
        adornments.push(<InputAdornment key="suffix" position="end">{suffix}</InputAdornment>);
      }

      if (adornments.length > 0) {
        return <>{adornments}</>;
      }

      return undefined;
    };

    const getHelperText = () => {
      if (maxLength && internalValue) {
        return (
          <Box sx={{ display: 'flex', justifyContent: 'space-between', width: '100%' }}>
            <span>{helperText}</span>
            <span>{(internalValue as string).length}/{maxLength}</span>
          </Box>
        );
      }
      return helperText;
    };

    return (
      <TextField
        ref={ref}
        value={loading && !internalValue ? 'Loading...' : value}
        onChange={onChange}
        type={passwordToggle && type === 'password' ? (showPassword ? 'text' : 'password') : type}
        helperText={getHelperText()}
        disabled={loading || props.disabled}
        InputProps={{
          startAdornment: prefix ? (
            <InputAdornment position="start">{prefix}</InputAdornment>
          ) : undefined,
          endAdornment: getEndAdornment(),
          ...InputProps,
        }}
        inputProps={{
          maxLength,
          ...props.inputProps,
        }}
        {...props}
      />
    );
  }
);

AppTextField.displayName = 'AppTextField';

export { AppTextField };