'use client';

import { Box } from '@mui/material';
import {
  GridToolbarColumnsButton,
  GridToolbarContainer,
  GridToolbarDensitySelector,
  GridToolbarExport,
  GridToolbarQuickFilter,
} from '@mui/x-data-grid';
import { UserPlus } from 'lucide-react';
import { Button } from '@mui/material';

export interface AppDataGridToolbarProps {
  toolbarSearch?: boolean;
  toolbarExport?: boolean;
  toolbarDensity?: boolean;
  toolbarColumnToggle?: boolean;
  toolbarAssign?: boolean;
  onAssign?: () => void;
  assignLabel?: string;
}

export function AppDataGridToolbar({
  toolbarSearch = true,
  toolbarExport = true,
  toolbarDensity = true,
  toolbarColumnToggle = true,
  toolbarAssign = false,
  onAssign,
  assignLabel,
}: AppDataGridToolbarProps) {
  return (
    <GridToolbarContainer sx={{ px: 2, py: 1.5 }}>
      {toolbarSearch ? <GridToolbarQuickFilter sx={{ flex: 1 }} /> : <Box sx={{ flex: 1 }} />}
      <Box sx={{ display: 'flex', gap: 1, ml: 'auto', alignItems: 'center' }}>
        {toolbarAssign && onAssign && (
          <Button
            variant="contained"
            size="small"
            startIcon={<UserPlus className="h-4 w-4" />}
            onClick={onAssign}
          >
            {assignLabel || 'Assign'}
          </Button>
        )}
        {toolbarColumnToggle && <GridToolbarColumnsButton />}
        {toolbarDensity && <GridToolbarDensitySelector />}
        {toolbarExport && <GridToolbarExport />}
      </Box>
    </GridToolbarContainer>
  );
}
