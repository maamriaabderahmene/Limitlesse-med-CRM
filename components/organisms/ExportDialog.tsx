'use client';

import { useState } from 'react';
import { DownloadOutlined } from '@mui/icons-material';
import { Box, Stack, Typography } from '@mui/material';
import { useModalStore } from '@/store/useModalStore';
import { useExport } from '@/hooks/useImportExport';
import {
  AppButton,
  AppCheckbox,
  AppDialog,
} from '@/app/src/components/ui';

const EXPORT_FIELDS = [
  { key: 'bizId', label: 'Business ID' },
  { key: 'businessName', label: 'Business Name' },
  { key: 'phoneNumber', label: 'Phone Number' },
  { key: 'wilayaCode', label: 'Wilaya Code' },
  { key: 'district', label: 'District' },
  { key: 'fullAddress', label: 'Full Address' },
  { key: 'status', label: 'Status' },
  { key: 'categories', label: 'Categories' },
  { key: 'googleRating', label: 'Google Rating' },
  { key: 'leadScore', label: 'Lead Score' },
  { key: 'assignedTo', label: 'Assigned To' },
  { key: 'createdAt', label: 'Created At' },
  { key: 'updatedAt', label: 'Updated At' },
];

export default function ExportDialog() {
  const { exportDialogOpen, closeExportDialog } = useModalStore();
  const exportMutation = useExport();

  const [selectedFields, setSelectedFields] = useState<Set<string>>(
    new Set(EXPORT_FIELDS.map(f => f.key))
  );

  const toggleField = (key: string) => {
    setSelectedFields(prev => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  const toggleAll = () => {
    if (selectedFields.size === EXPORT_FIELDS.length) {
      setSelectedFields(new Set());
    } else {
      setSelectedFields(new Set(EXPORT_FIELDS.map(f => f.key)));
    }
  };

  const handleExport = () => {
    exportMutation.mutate(
      { fields: Array.from(selectedFields) },
      { onSuccess: () => closeExportDialog() }
    );
  };

  return (
    <AppDialog
      open={exportDialogOpen}
      onClose={closeExportDialog}
      title="Export Businesses"
      icon={<DownloadOutlined fontSize="small" />}
      size="sm"
    >
      <Stack spacing={2.5} sx={{ pt: 1, minWidth: { sm: 480 } }}>
        <Typography variant="body2" color="text.secondary">
          Select fields to include in the export file.
        </Typography>

        <AppButton
          size="small"
          variant="text"
          onClick={toggleAll}
          sx={{ alignSelf: 'flex-start' }}
        >
          {selectedFields.size === EXPORT_FIELDS.length ? 'Deselect All' : 'Select All'}
        </AppButton>

        <Box
          sx={{
            display: 'grid',
            gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' },
            gap: 1,
            maxHeight: 280,
            overflowY: 'auto',
            pr: 0.5,
          }}
        >
          {EXPORT_FIELDS.map((field) => (
            <Box
              key={field.key}
              sx={{
                border: 1,
                borderColor: 'divider',
                borderRadius: 1.5,
                px: 1,
                py: 0.5,
                bgcolor: 'background.paper',
              }}
            >
              <AppCheckbox
                checked={selectedFields.has(field.key)}
                onChange={() => toggleField(field.key)}
                label={field.label}
              />
            </Box>
          ))}
        </Box>

        <Stack direction="row" spacing={1.5} justifyContent="flex-end">
          <AppButton variant="outlined" color="inherit" onClick={closeExportDialog}>
            Cancel
          </AppButton>
          <AppButton
            variant="contained"
            onClick={handleExport}
            loading={exportMutation.isPending}
            loadingText="Exporting..."
            disabled={selectedFields.size === 0}
          >
            Export ({selectedFields.size} fields)
          </AppButton>
        </Stack>
      </Stack>
    </AppDialog>
  );
}
