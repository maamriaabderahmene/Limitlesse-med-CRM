'use client';

import { ReactNode } from 'react';
import { Box, Typography, Breadcrumbs, Link, IconButton, Chip, ChipProps } from '@mui/material';
import { ArrowBack } from '@mui/icons-material';
import { useRouter } from 'next/navigation';

export interface BreadcrumbItem {
  label: string;
  href?: string;
}

export interface AppPageHeaderProps {
  /** Page title (renders as h1) */
  title: string;
  /** Subtitle description */
  subtitle?: string;
  /** Breadcrumb items */
  breadcrumbs?: BreadcrumbItem[];
  /** Right-aligned CTA area */
  actions?: ReactNode;
  /** Icon left of title */
  icon?: ReactNode;
  /** Status badge next to title */
  chip?: { label: string; color?: ChipProps['color'] };
  /** Sticks to top on scroll */
  sticky?: boolean;
  /** Bottom divider line */
  divider?: boolean;
  /** Shows back button */
  back?: boolean | string;
}

/**
 * Consistent page-level header with title, breadcrumbs, description, and action slot.
 * @example
 * <AppPageHeader
 *   title="Invoices"
 *   breadcrumbs={[{ label: 'Home', href: '/' }, { label: 'Finance' }, { label: 'Invoices' }]}
 *   chip={{ label: 'Beta', color: 'warning' }}
 *   actions={<AppButton leftIcon={<PlusIcon />}>New Invoice</AppButton>}
 * />
 */
export function AppPageHeader({
  title,
  subtitle,
  breadcrumbs,
  actions,
  icon,
  chip,
  sticky = false,
  divider = true,
  back = false,
  sx,
  ...props
}: AppPageHeaderProps & { sx?: object }) {
  const router = useRouter();

  const handleBack = () => {
    if (typeof back === 'string') {
      router.push(back);
    } else {
      router.back();
    }
  };

  return (
    <Box
      sx={{
        py: 2,
        px: 3,
        ...(divider && { borderBottom: '1px solid', borderColor: 'divider' }),
        ...(sticky && {
          position: 'sticky',
          top: 0,
          bgcolor: 'background.default',
          zIndex: 10,
        }),
        ...sx,
      }}
      {...props}
    >
      {breadcrumbs && breadcrumbs.length > 0 && (
        <Breadcrumbs sx={{ mb: 1 }}>
          {breadcrumbs.map((item, index) =>
            item.href ? (
              <Link
                key={`${item.label}-${index}`}
                href={item.href}
                color="text.secondary"
                underline="hover"
                sx={{ fontSize: '0.875rem' }}
              >
                {item.label}
              </Link>
            ) : (
              <Typography
                key={`${item.label}-${index}`}
                color="text.secondary"
                sx={{ fontSize: '0.875rem' }}
              >
                {item.label}
              </Typography>
            )
          )}
        </Breadcrumbs>
      )}

      <Box sx={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 2 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
          {back && (
            <IconButton onClick={handleBack} sx={{ color: 'text.secondary' }}>
              <ArrowBack />
            </IconButton>
          )}
          {icon && <Box sx={{ color: 'primary.main', mt: 0.5 }}>{icon}</Box>}
          <Box>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
              <Typography variant="h5" component="h1" sx={{ fontWeight: 700 }}>
                {title}
              </Typography>
              {chip && (
                <Chip
                  label={chip.label}
                  size="small"
                  color={chip.color || 'default'}
                  sx={{ fontWeight: 500 }}
                />
              )}
            </Box>
            {subtitle && (
              <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
                {subtitle}
              </Typography>
            )}
          </Box>
        </Box>

        {actions && <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>{actions}</Box>}
      </Box>
    </Box>
  );
}