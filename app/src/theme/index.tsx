'use client';

import { createTheme, ThemeOptions } from '@mui/material/styles';
import { CssBaseline } from '@mui/material';
import type {} from '@mui/x-data-grid/themeAugmentation';

// Dark theme palette
const darkPalette = {
  mode: 'dark' as const,
  primary: {
    main: '#29a8df',
    light: '#3bbef0',
    dark: '#1a8bc7',
    contrastText: '#0b0e14',
  },
  secondary: {
    main: '#10b981',
    light: '#34d399',
    dark: '#059669',
    contrastText: '#0b0e14',
  },
  error: {
    main: '#ef4444',
    light: '#f87171',
    dark: '#dc2626',
    contrastText: '#ffffff',
  },
  warning: {
    main: '#f59e0b',
    light: '#fbbf24',
    dark: '#d97706',
    contrastText: '#0b0e14',
  },
  info: {
    main: '#3b82f6',
    light: '#60a5fa',
    dark: '#2563eb',
    contrastText: '#ffffff',
  },
  success: {
    main: '#10b981',
    light: '#34d399',
    dark: '#059669',
    contrastText: '#0b0e14',
  },
  background: {
    default: '#0b0e14',
    paper: '#111520',
  },
  text: {
    primary: '#e8ecf4',
    secondary: '#8b95a8',
    disabled: '#4a5568',
  },
  divider: '#1e2433',
  action: {
    active: '#e8ecf4',
    hover: 'rgba(41, 168, 223, 0.08)',
    selected: 'rgba(41, 168, 223, 0.12)',
    disabled: 'rgba(139, 149, 168, 0.26)',
    disabledBackground: 'rgba(17, 21, 32, 0.12)',
  },
};

// Light theme palette
const lightPalette = {
  mode: 'light' as const,
  primary: {
    main: '#0284c7',
    light: '#0369a1',
    dark: '#075985',
    contrastText: '#ffffff',
  },
  secondary: {
    main: '#059669',
    light: '#10b981',
    dark: '#047857',
    contrastText: '#ffffff',
  },
  error: {
    main: '#dc2626',
    light: '#ef4444',
    dark: '#b91c1c',
    contrastText: '#ffffff',
  },
  warning: {
    main: '#d97706',
    light: '#f59e0b',
    dark: '#b45309',
    contrastText: '#ffffff',
  },
  info: {
    main: '#2563eb',
    light: '#3b82f6',
    dark: '#1d4ed8',
    contrastText: '#ffffff',
  },
  success: {
    main: '#059669',
    light: '#10b981',
    dark: '#047857',
    contrastText: '#ffffff',
  },
  background: {
    default: '#f8fafc',
    paper: '#ffffff',
  },
  text: {
    primary: '#0f172a',
    secondary: '#475569',
    disabled: '#94a3b8',
  },
  divider: '#e2e8f0',
  action: {
    active: '#0f172a',
    hover: 'rgba(2, 132, 199, 0.08)',
    selected: 'rgba(2, 132, 199, 0.12)',
    disabled: 'rgba(71, 85, 105, 0.26)',
    disabledBackground: 'rgba(226, 228, 240, 0.12)',
  },
};

const typography = {
  fontFamily: 'var(--font-geist-sans), "Inter Variable", "Roboto", sans-serif',
  h1: { fontSize: '2.5rem', fontWeight: 700, letterSpacing: '-0.02em' },
  h2: { fontSize: '2rem', fontWeight: 700 },
  h3: { fontSize: '1.75rem', fontWeight: 600 },
  h4: { fontSize: '1.5rem', fontWeight: 600 },
  h5: { fontSize: '1.25rem', fontWeight: 600 },
  h6: { fontSize: '1rem', fontWeight: 600 },
  body1: { fontSize: '1rem', lineHeight: 1.6 },
  body2: { fontSize: '0.875rem', lineHeight: 1.57 },
  caption: { fontSize: '0.75rem' },
  overline: { fontSize: '0.75rem', letterSpacing: '0.1em', textTransform: 'uppercase' as const },
  button: { textTransform: 'none' as const, fontWeight: 600 },
};

const shape = { borderRadius: 10 };
const spacing = 8;

// Get component overrides based on theme mode
const getComponentOverrides = (mode: 'light' | 'dark') => {
  const isDark = mode === 'dark';
  const colors = {
    bg: isDark ? '#111520' : '#ffffff',
    bgSunken: isDark ? '#070a0f' : '#f1f5f9',
    bgHover: isDark ? 'rgba(41, 168, 223, 0.08)' : 'rgba(2, 132, 199, 0.08)',
    bgSelected: isDark ? 'rgba(41, 168, 223, 0.12)' : 'rgba(2, 132, 199, 0.12)',
    border: isDark ? '#1e2433' : '#e2e8f0',
    text: isDark ? '#e8ecf4' : '#0f172a',
    textMuted: isDark ? '#8b95a8' : '#475569',
    accent: isDark ? '#29a8df' : '#0284c7',
    accentHover: isDark ? '#3bbef0' : '#0369a1',
    shadow: isDark ? 'rgba(0,0,0,0.4)' : 'rgba(0,0,0,0.1)',
  };

  return {
    MuiButton: {
      defaultProps: { disableElevation: true, variant: 'contained' as const, size: 'medium' as const },
      styleOverrides: {
        root: { textTransform: 'none', fontWeight: 600, borderRadius: 10, transition: 'all 200ms ease' },
        containedPrimary: {
          background: colors.accent,
          color: isDark ? '#0b0e14' : '#ffffff',
          '&:hover': { background: colors.accentHover, boxShadow: `0 0 20px ${colors.accent}40` },
        },
        containedSecondary: {
          background: isDark ? '#10b981' : '#059669',
          color: isDark ? '#0b0e14' : '#ffffff',
          '&:hover': { background: isDark ? '#34d399' : '#10b981' },
        },
        outlinedPrimary: {
          borderWidth: 1.5,
          borderColor: colors.accent,
          color: colors.accent,
          '&:hover': { background: colors.bgSelected, borderColor: colors.accentHover },
        },
        sizeLarge: { padding: '12px 28px', fontSize: '1rem' },
        sizeSmall: { padding: '4px 14px', fontSize: '0.8125rem' },
      },
    },
    MuiIconButton: {
      defaultProps: { size: 'medium' as const },
      styleOverrides: {
        root: {
          borderRadius: 8,
          transition: 'background 150ms ease',
          color: colors.textMuted,
          '&:hover': { background: colors.bgHover, color: colors.text },
        },
      },
    },
    MuiButtonGroup: { defaultProps: { disableElevation: true } },
    MuiTextField: {
      defaultProps: { variant: 'outlined' as const, size: 'medium' as const, fullWidth: true },
      styleOverrides: {
        root: {
          '& .MuiOutlinedInput-root': {
            background: colors.bgSunken,
            borderRadius: 10,
            '&:hover .MuiOutlinedInput-notchedOutline': { borderColor: colors.accent },
            '&.Mui-focused .MuiOutlinedInput-notchedOutline': { borderWidth: 2, borderColor: colors.accent },
          },
        },
      },
    },
    MuiOutlinedInput: {
      styleOverrides: {
        root: {
          borderRadius: 10,
          background: colors.bgSunken,
          '&:hover .MuiOutlinedInput-notchedOutline': { borderColor: colors.accent },
          '&.Mui-focused .MuiOutlinedInput-notchedOutline': { borderWidth: 2, borderColor: colors.accent },
        },
        notchedOutline: { borderColor: colors.border, transition: 'border-color 200ms ease' },
        input: { color: colors.text, '&::placeholder': { color: isDark ? '#4a5568' : '#94a3b8', opacity: 1 } },
      },
    },
    MuiInputLabel: {
      styleOverrides: {
        root: { fontWeight: 500, color: colors.textMuted, '&.Mui-focused': { color: colors.accent } },
      },
    },
    MuiFormHelperText: { styleOverrides: { root: { marginLeft: 2, fontSize: '0.75rem', color: colors.textMuted } } },
    MuiAutocomplete: {
      defaultProps: { openOnFocus: true, autoHighlight: true, clearOnEscape: true },
      styleOverrides: {
        paper: {
          borderRadius: 12,
          background: colors.bg,
          border: `1px solid ${colors.border}`,
          boxShadow: `0 8px 32px ${colors.shadow}`,
        },
        option: {
          '&.Mui-focused': { background: colors.bgSelected },
          '&[aria-selected="true"]': { background: colors.bgSelected, fontWeight: 600 },
        },
        listbox: { padding: 6 },
      },
    },
    MuiDataGrid: {
      defaultProps: { autoHeight: false, disableRowSelectionOnClick: true, pageSizeOptions: [10, 25, 50, 100], density: 'standard' as const },
      styleOverrides: {
        root: { border: 'none', borderRadius: 12, overflow: 'hidden', fontFamily: 'inherit', background: colors.bg },
        columnHeader: { fontWeight: 600, background: colors.bgSelected, color: colors.textMuted },
        row: { '&:hover': { background: colors.bgHover } },
        cell: { borderColor: colors.border, alignItems: 'center', color: colors.text },
        footerContainer: { borderTop: `1px solid ${colors.border}`, padding: '4px 8px', background: colors.bg },
        toolbarContainer: { padding: '12px 16px', gap: 8, borderBottom: `1px solid ${colors.border}` },
      },
    },
    MuiDialog: {
      defaultProps: { maxWidth: 'sm' as const, fullWidth: true },
      styleOverrides: {
        paper: {
          borderRadius: 16,
          background: colors.bg,
          border: `1px solid ${colors.border}`,
          boxShadow: `0 24px 80px ${colors.shadow}`,
        },
      },
    },
    MuiDialogTitle: { styleOverrides: { root: { fontSize: '1.125rem', fontWeight: 700, padding: '20px 24px 0', color: colors.text } } },
    MuiDialogContent: { styleOverrides: { root: { padding: '16px 24px', color: colors.textMuted } } },
    MuiDialogActions: { styleOverrides: { root: { padding: '12px 24px 20px', gap: 8 } } },
    MuiSnackbar: {
      defaultProps: {
        anchorOrigin: { vertical: 'bottom' as const, horizontal: 'right' as const },
      },
    },
    MuiAlert: {
      defaultProps: { variant: 'filled' as const },
      styleOverrides: { root: { borderRadius: 10, fontWeight: 500 } },
    },
    MuiSelect: {
      defaultProps: { variant: 'outlined' as const, size: 'medium' as const },
      styleOverrides: { select: { borderRadius: 10, background: colors.bgSunken, color: colors.text }, icon: { color: colors.textMuted } },
    },
    MuiMenu: {
      styleOverrides: {
        paper: { borderRadius: 12, background: colors.bg, border: `1px solid ${colors.border}`, boxShadow: `0 8px 32px ${colors.shadow}` },
      },
    },
    MuiMenuItem: {
      styleOverrides: {
        root: {
          borderRadius: 6,
          margin: '2px 6px',
          padding: '8px 12px',
          gap: 10,
          fontSize: '0.875rem',
          fontWeight: 500,
          color: colors.text,
          '&:hover': { background: colors.bgHover },
          '&.Mui-selected': { background: colors.bgSelected, fontWeight: 600 },
          '&.Mui-disabled': { opacity: 0.45 },
        },
      },
    },
    MuiChip: {
      defaultProps: { size: 'small' as const },
      styleOverrides: {
        root: { fontWeight: 500, borderRadius: 6, height: 26 },
        colorPrimary: { background: colors.bgSelected, color: colors.accent },
      },
    },
    MuiAvatar: {
      styleOverrides: { root: { fontWeight: 700, fontSize: '0.875rem', letterSpacing: '0.02em', background: colors.border, color: colors.text } },
    },
    MuiCard: {
      defaultProps: { elevation: 0, variant: 'outlined' as const },
      styleOverrides: {
        root: {
          borderRadius: 14,
          border: `1px solid ${colors.border}`,
          background: colors.bg,
          overflow: 'visible',
          transition: 'box-shadow 200ms ease',
          '&:hover': { boxShadow: `0 4px 20px ${colors.shadow}` },
        },
      },
    },
    MuiCardHeader: { styleOverrides: { root: { padding: '16px 20px 0' }, title: { fontWeight: 600, fontSize: '1rem', color: colors.text }, subheader: { color: colors.textMuted } } },
    MuiCardContent: { styleOverrides: { root: { padding: '12px 20px', '&:last-child': { paddingBottom: 16 } } } },
    MuiCardActions: { styleOverrides: { root: { padding: '8px 20px 16px', gap: 8 } } },
    MuiTabs: {
      styleOverrides: {
        indicator: { height: 3, borderRadius: '2px 2px 0 0', background: colors.accent },
        root: { minHeight: 44, borderBottom: `1px solid ${colors.border}` },
      },
    },
    MuiTab: {
      defaultProps: { disableRipple: false },
      styleOverrides: {
        root: {
          textTransform: 'none',
          fontWeight: 500,
          minHeight: 44,
          padding: '0 16px',
          color: colors.textMuted,
          '&.Mui-selected': { fontWeight: 700, color: colors.text },
        },
      },
    },
    MuiPagination: { defaultProps: { shape: 'rounded' as const, color: 'primary' as const, size: 'medium' as const } },
    MuiPaginationItem: {
      styleOverrides: {
        root: {
          borderRadius: 8,
          fontWeight: 500,
          color: colors.textMuted,
          '&.Mui-selected': { fontWeight: 700, background: colors.accent, color: isDark ? '#0b0e14' : '#ffffff' },
        },
      },
    },
    MuiDrawer: {
      styleOverrides: {
        paper: { background: colors.bg, border: `1px solid ${colors.border}`, borderRadius: '16px 0 0 16px', boxShadow: `-8px 0 48px ${colors.shadow}` },
      },
    },
    MuiTooltip: {
      defaultProps: { arrow: true, enterDelay: 300, placement: 'top' as const },
      styleOverrides: {
        tooltip: {
          background: isDark ? 'rgba(17, 21, 32, 0.95)' : 'rgba(255, 255, 255, 0.95)',
          backdropFilter: 'blur(8px)',
          borderRadius: 8,
          fontSize: '0.8125rem',
          fontWeight: 500,
          padding: '6px 10px',
          border: `1px solid ${colors.border}`,
          color: colors.text,
        },
        arrow: { color: colors.bg },
      },
    },
    MuiSwitch: {
      styleOverrides: {
        root: { width: 44, height: 24, padding: 0, '& .MuiSwitch-switchBase.Mui-checked + .MuiSwitch-track': { background: colors.accent } },
        switchBase: { padding: 2, '&.Mui-checked': { transform: 'translateX(20px)' } },
        thumb: { width: 20, height: 20, background: colors.text },
        track: { background: colors.border, borderRadius: 12, opacity: 1 },
      },
    },
    MuiCheckbox: {
      styleOverrides: {
        root: {
          color: colors.textMuted,
          '&.Mui-checked': { color: colors.accent },
          '&:hover': { background: colors.bgHover },
        },
      },
    },
    MuiRadio: {
      styleOverrides: {
        root: {
          color: colors.textMuted,
          '&.Mui-checked': { color: colors.accent },
          '&:hover': { background: colors.bgHover },
        },
      },
    },
    MuiSlider: { styleOverrides: { root: { color: colors.accent }, thumb: { background: colors.accent, border: `2px solid ${isDark ? '#0b0e14' : '#ffffff'}` }, track: { background: colors.accent }, rail: { background: colors.border } } },
    MuiDivider: { styleOverrides: { root: { borderColor: colors.border } } },
    MuiPaper: { styleOverrides: { root: { background: colors.bg, borderColor: colors.border } } },
    MuiBackdrop: { styleOverrides: { root: { background: 'rgba(0, 0, 0, 0.6)', backdropFilter: 'blur(4px)' } } },
    MuiSkeleton: { styleOverrides: { root: { background: `linear-gradient(90deg, ${colors.bg} 25%, ${colors.border} 37%, ${colors.bg} 63%)`, backgroundSize: '200% 100%', animation: 'shimmer 1.5s ease-in-out infinite' } } },
    MuiLinearProgress: { styleOverrides: { root: { background: colors.border, borderRadius: 4 }, bar: { background: colors.accent } } },
    MuiCircularProgress: { defaultProps: { size: 20 }, styleOverrides: { root: { color: colors.accent } } },
    MuiAccordion: {
      styleOverrides: {
        root: { background: colors.bg, border: `1px solid ${colors.border}`, borderRadius: '10px !important', '&:before': { display: 'none' }, '&.Mui-expanded': { margin: 0 } },
      },
    },
    MuiAccordionSummary: { styleOverrides: { root: { background: 'transparent', '&.Mui-expanded': { minHeight: 48 } } } },
    MuiAccordionDetails: { styleOverrides: { root: { padding: '0 16px 16px' } } },
    MuiList: { styleOverrides: { root: { padding: 0 } } },
    MuiListItem: { styleOverrides: { root: { '&:hover': { background: colors.bgHover } } } },
    MuiListItemButton: {
      styleOverrides: {
        root: {
          borderRadius: 8,
          margin: '2px 8px',
          color: colors.textMuted,
          '&:hover': { background: colors.bgHover, color: colors.text },
          '&.Mui-selected': { background: colors.bgSelected, color: colors.accent },
        },
      },
    },
    MuiListItemText: { styleOverrides: { primary: { fontWeight: 500, color: colors.text }, secondary: { color: colors.textMuted } } },
    MuiTableHead: { styleOverrides: { root: { background: colors.bgSelected } } },
    MuiTableCell: { styleOverrides: { root: { borderColor: colors.border, color: colors.text }, head: { fontWeight: 600, color: colors.textMuted } } },
    MuiTableRow: { styleOverrides: { root: { '&:hover': { background: colors.bgHover } } } },
    MuiFormControl: { styleOverrides: { root: { fullWidth: true } } },
    MuiFormLabel: { styleOverrides: { root: { color: colors.textMuted, '&.Mui-focused': { color: colors.accent } } } },
    MuiFab: {
      styleOverrides: {
        root: {
          background: colors.accent,
          color: isDark ? '#0b0e14' : '#ffffff',
          '&:hover': { background: colors.accentHover, boxShadow: `0 0 20px ${colors.accent}40` },
        },
      },
    },
    MuiBadge: {
      defaultProps: { color: 'primary' as const },
      styleOverrides: { root: { '& .MuiBadge-badge': { fontWeight: 600, fontSize: '0.75rem' } } },
    },
    MuiRating: {
      defaultProps: { precision: 0.5 },
      styleOverrides: { root: { color: isDark ? '#f59e0b' : '#d97706' }, iconFilled: { color: isDark ? '#f59e0b' : '#d97706' }, iconHover: { color: isDark ? '#fbbf24' : '#f59e0b' }, iconEmpty: { color: isDark ? '#4a5568' : '#94a3b8' } },
    },
    MuiStepLabel: {
      styleOverrides: {
        root: { color: colors.textMuted, '&.Mui-active': { color: colors.accent }, '&.Mui-completed': { color: isDark ? '#10b981' : '#059669' } },
        label: { fontWeight: 500, '&.Mui-active': { fontWeight: 600 }, '&.Mui-completed': { fontWeight: 600 } },
        iconContainer: { color: isDark ? '#4a5568' : '#94a3b8', '&.Mui-active': { color: colors.accent }, '&.Mui-completed': { color: isDark ? '#10b981' : '#059669' } },
      },
    },
    MuiStepConnector: { styleOverrides: { line: { borderColor: colors.border } } },
    MuiFormControlLabel: { styleOverrides: { root: { color: colors.textMuted, '& .Mui-disabled': { color: isDark ? '#4a5568' : '#94a3b8' } }, label: { fontWeight: 500 } } },
    MuiLink: { defaultProps: { underline: 'hover' as const }, styleOverrides: { root: { color: colors.accent, '&:hover': { color: colors.accentHover } } } },
    MuiButtonBase: { styleOverrides: { root: { '&:focus-visible': { outline: `2px solid ${colors.accent}`, outlineOffset: 2 } } } },
  };
};

// Create themes
const getThemeOptions = (mode: 'light' | 'dark'): ThemeOptions => ({
  palette: mode === 'dark' ? darkPalette : lightPalette,
  typography,
  shape,
  spacing,
  components: getComponentOverrides(mode),
});

export const darkTheme = createTheme(getThemeOptions('dark'));
export const lightTheme = createTheme(getThemeOptions('light'));

// Color mode context for theme toggle
import { createContext, useContext, useState, useMemo, ReactNode, useEffect } from 'react';
import { ThemeProvider as MuiThemeProvider } from '@mui/material/styles';

type ColorModeContextType = {
  mode: 'light' | 'dark';
  toggleColorMode: () => void;
};

const ColorModeContext = createContext<ColorModeContextType>({
  mode: 'dark',
  toggleColorMode: () => {},
});

export const useColorMode = () => useContext(ColorModeContext);

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [mode, setMode] = useState<'light' | 'dark'>('light');
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    // Check localStorage for saved theme preference
    const savedMode = localStorage.getItem('theme-mode') as 'light' | 'dark' | null;
    if (savedMode) {
      setMode(savedMode);
    } else if (typeof window !== 'undefined' && window.matchMedia) {
      // Use system preference as fallback
      const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
      setMode(prefersDark ? 'dark' : 'light');
    }
    setMounted(true);
  }, []);

  useEffect(() => {
    if (mounted) {
      // Update HTML class for Tailwind dark mode
      const html = document.documentElement;
      if (mode === 'dark') {
        html.classList.add('dark');
      } else {
        html.classList.remove('dark');
      }
      // Save preference
      localStorage.setItem('theme-mode', mode);
    }
  }, [mode, mounted]);

  const toggleColorMode = () => {
    setMode((prev) => (prev === 'light' ? 'dark' : 'light'));
  };

  const theme = useMemo(() => (mode === 'dark' ? darkTheme : lightTheme), [mode]);

  const value = useMemo(() => ({ mode, toggleColorMode }), [mode]);

  // Prevent hydration mismatch
  if (!mounted) {
    return (
      <ColorModeContext.Provider value={value}>
        <MuiThemeProvider theme={lightTheme}>
          <CssBaseline />
          {children}
        </MuiThemeProvider>
      </ColorModeContext.Provider>
    );
  }

  return (
    <ColorModeContext.Provider value={value}>
      <MuiThemeProvider theme={theme}>
        <CssBaseline />
        {children}
      </MuiThemeProvider>
    </ColorModeContext.Provider>
  );
}

export default darkTheme;