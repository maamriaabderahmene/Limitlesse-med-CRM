'use client';

import {
  Chip,
  ChipProps as MuiChipProps,
  Box,
  useTheme,
} from '@mui/material';

export interface AppChipProps extends MuiChipProps {
  /** Shows colored dot indicator before label (status chip mode) */
  dot?: boolean;
  /** Hex/CSS color applied to background with auto contrast text */
  customColor?: string;
  /** Applies hover/focus ring for clickable context */
  interactive?: boolean;
}

/**
 * Universal chip/tag component extending MUI Chip.
 * Supports dot indicator variant and custom color prop.
 * @example
 * <AppChip label="Active" color="success" dot />
 * <AppChip label="Custom" customColor="#ff6b6b" />
 */
export function AppChip({
  dot = false,
  customColor,
  interactive = false,
  label,
  color = 'default',
  ...props
}: AppChipProps) {
  const theme = useTheme();

  const getCustomColorStyles = () => {
    if (!customColor) return {};
    return {
      backgroundColor: customColor,
      color: theme.palette.getContrastText(customColor),
    };
  };

  const getDotColor = () => {
    if (color === 'primary') return theme.palette.primary.main;
    if (color === 'secondary') return theme.palette.secondary.main;
    if (color === 'success') return theme.palette.success.main;
    if (color === 'error') return theme.palette.error.main;
    if (color === 'warning') return theme.palette.warning.main;
    if (color === 'info') return theme.palette.info.main;
    return theme.palette.text.secondary;
  };

  return (
    <Chip
      label={
        dot ? (
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
            <Box
              sx={{
                width: 8,
                height: 8,
                borderRadius: '50%',
                bgcolor: getDotColor(),
              }}
            />
            {label}
          </Box>
        ) : (
          label
        )
      }
      color={color}
      sx={{
        ...getCustomColorStyles(),
        cursor: interactive ? 'pointer' : undefined,
        transition: interactive ? 'all 150ms ease' : undefined,
        ...(interactive && {
          '&:hover': {
            boxShadow: 2,
          },
        }),
      }}
      {...props}
    />
  );
}