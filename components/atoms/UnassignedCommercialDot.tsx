'use client';

import { Tooltip, Box } from '@mui/material';
import { useTranslation } from 'react-i18next';

interface UnassignedCommercialDotProps {
  assignedRole: string | null | undefined;
  assignedTo: string | null | undefined;
  size?: number;
}

export function UnassignedCommercialDot({
  assignedRole,
  assignedTo,
  size = 8,
}: UnassignedCommercialDotProps) {
  const { t } = useTranslation();
  const tooltipText = t('business.noCommercialAssigned');

  const isAssignedToCommercial =
    assignedRole === 'COMMERCIAL' && assignedTo != null;

  if (isAssignedToCommercial) return null;

  return (
    <Tooltip title={tooltipText} placement="top" arrow>
      <Box
        component="span"
        aria-label={tooltipText}
        sx={{
          display: 'inline-block',
          width: size,
          height: size,
          borderRadius: '50%',
          backgroundColor: 'error.main',
          flexShrink: 0,
          alignSelf: 'center',
          cursor: 'default',
          '@keyframes pulse': {
            '0%': { boxShadow: '0 0 0 0 rgba(211,47,47,0.5)' },
            '70%': { boxShadow: '0 0 0 5px rgba(211,47,47,0)' },
            '100%': { boxShadow: '0 0 0 0 rgba(211,47,47,0)' },
          },
          animation: 'pulse 2s infinite',
        }}
      />
    </Tooltip>
  );
}
