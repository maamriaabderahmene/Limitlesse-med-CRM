'use client';

import { ReactElement, ReactNode, SyntheticEvent, useState, useEffect } from 'react';
import {
  Tabs,
  TabsProps as MuiTabsProps,
  Box,
} from '@mui/material';
import type { SxProps, Theme } from '@mui/material/styles';
import { useSearchParams, usePathname, useRouter } from 'next/navigation';
import { AppTab } from './AppTab';

export interface TabItem {
  label: string;
  value: string;
  icon?: ReactElement;
  badge?: number | string;
  disabled?: boolean;
  panel?: ReactNode;
}

export interface AppTabsProps extends Omit<MuiTabsProps, 'value' | 'onChange' | 'children' | 'variant'> {
  /** Array of tab items */
  tabs: TabItem[];
  /** Syncs active tab with URL query param `?tab=` */
  syncUrl?: boolean;
  /** URL query param name (default 'tab') */
  urlParam?: string;
  /** Tab variant */
  variant?: 'line' | 'pill' | 'contained';
  /** Currently active tab (controlled) */
  value?: string;
  /** Tab change callback */
  onChange?: (value: string) => void;
}

export interface AppTabPanelProps {
  /** Tab value to match */
  value: string;
  /** Currently active tab */
  activeTab: string;
  /** Panel content */
  children: ReactNode;
  /** Additional sx styles */
  sx?: SxProps<Theme>;
}

/**
 * Tab panel component for use with AppTabs.
 */
export function AppTabPanel({ value, activeTab, children, sx }: AppTabPanelProps) {
  const panelSx = sx
    ? Array.isArray(sx)
      ? [{ pt: 2 }, ...sx]
      : [{ pt: 2 }, sx]
    : { pt: 2 };

  return (
    <Box
      hidden={value !== activeTab}
      sx={panelSx}
      role="tabpanel"
    >
      {value === activeTab && children}
    </Box>
  );
}

/**
 * Fully managed tab system with panel rendering, URL sync, badge counts.
 * @example
 * <AppTabs
 *   tabs={[
 *     { label: 'Overview', value: 'overview', panel: <OverviewPanel /> },
 *     { label: 'Details', value: 'details', panel: <DetailsPanel /> }
 *   ]}
 * />
 */
export function AppTabs({
  tabs,
  syncUrl = false,
  urlParam = 'tab',
  variant = 'line',
  value: controlledValue,
  onChange,
  sx,
  ...props
}: AppTabsProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const urlTab = searchParams.get(urlParam);
  const defaultTab = tabs[0]?.value || '';

  const [internalValue, setInternalValue] = useState(() => {
    if (syncUrl && urlTab && tabs.some(t => t.value === urlTab)) {
      return urlTab;
    }
    return defaultTab;
  });

  const activeValue = controlledValue ?? internalValue;

  useEffect(() => {
    if (syncUrl && urlTab && tabs.some(t => t.value === urlTab)) {
      setInternalValue(urlTab);
    }
  }, [syncUrl, urlTab, tabs]);

  const handleChange = (_event: SyntheticEvent, newValue: string) => {
    if (!controlledValue) {
      setInternalValue(newValue);
    }
    onChange?.(newValue);

    if (syncUrl) {
      const params = new URLSearchParams(searchParams.toString());
      params.set(urlParam, newValue);
      router.push(`${pathname}?${params.toString()}`, { scroll: false });
    }
  };

  const getVariantStyles = (): SxProps<Theme> => {
    switch (variant) {
      case 'pill':
        return {
          bgcolor: 'background.default',
          borderRadius: 2,
          p: 0.5,
          '& .MuiTabs-indicator': { display: 'none' },
        };
      case 'contained':
        return {
          '& .MuiTabs-indicator': { display: 'none' },
        };
      default:
        return {};
    }
  };

  const getTabStyles = (isActive: boolean): SxProps<Theme> => {
    switch (variant) {
      case 'pill':
        return {
          bgcolor: isActive ? 'primary.main' : 'transparent',
          color: isActive ? 'primary.contrastText' : 'text.secondary',
          borderRadius: 1.5,
          '&:hover': {
            bgcolor: isActive ? 'primary.main' : 'action.hover',
          },
        };
      case 'contained':
        return {
          bgcolor: isActive ? 'background.paper' : 'transparent',
          color: isActive ? 'primary.main' : 'text.secondary',
          borderRadius: 1,
          '&:hover': {
            bgcolor: 'action.hover',
          },
        };
      default:
        return {
          color: isActive ? 'text.primary' : 'text.secondary',
        };
    }
  };

  const tabsSx = sx
    ? Array.isArray(sx)
      ? [getVariantStyles(), ...sx]
      : [getVariantStyles(), sx]
    : [getVariantStyles()];

  return (
    <Box sx={{ width: '100%' }}>
      <Tabs
        value={activeValue}
        onChange={handleChange}
        sx={tabsSx}
        {...props}
      >
        {tabs.map((tab) => (
          <AppTab
            key={tab.value}
            value={tab.value}
            disabled={tab.disabled}
            icon={tab.icon}
            iconPosition="start"
            label={tab.label}
            badge={tab.badge}
            active={activeValue === tab.value}
            tabSx={getTabStyles(activeValue === tab.value)}
          />
        ))}
      </Tabs>
      {/* Render panels if provided */}
      {tabs.map((tab) =>
        tab.panel ? (
          <AppTabPanel key={tab.value} value={tab.value} activeTab={activeValue}>
            {tab.panel}
          </AppTabPanel>
        ) : null
      )}
    </Box>
  );
}