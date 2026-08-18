'use client';

import { useState } from 'react';
import {
  Dialog, DialogTitle, DialogContent, DialogActions, Button, Stack, Typography, Alert, MenuItem, TextField,
} from '@mui/material';
import { useTranslation } from 'react-i18next';
import { usePromoteToClient } from '@/hooks/useClients';
import { useUsers } from '@/hooks/useUsers';

interface PromoteToClientDialogProps {
  open: boolean;
  business: Record<string, unknown>;
  onClose: () => void;
  onSuccess: (clientId: string) => void;
}

export function PromoteToClientDialog({ open, business, onClose, onSuccess }: PromoteToClientDialogProps) {
  const { t } = useTranslation();
  const promote = usePromoteToClient();
  const { data: workersData } = useUsers({ roles: 'CC,COMMERCIAL', isActive: true });
  const [assignedTo, setAssignedTo] = useState('');
  const [error, setError] = useState('');

  const workers = workersData?.data ?? [];

  const handlePromote = async () => {
    setError('');
    try {
      const payload: { businessId: string; assignedTo?: string } = {
        businessId: business._id as string,
      };
      if (assignedTo) payload.assignedTo = assignedTo;
      const result = await promote.mutateAsync(payload);
      const client = (result as Record<string, unknown>).data as Record<string, unknown>;
      onSuccess(client._id as string);
      onClose();
    } catch (err) {
      setError((err as Error).message);
    }
  };

  return (
    <Dialog open={open} onClose={onClose} maxWidth="sm" fullWidth>
      <DialogTitle>{t('client.promoteToClient')}</DialogTitle>
      <DialogContent>
        <Stack spacing={2} pt={1}>
          <Typography variant="body2" color="text.secondary">
            This will create a client record from <strong>{business.businessName as string}</strong>
            {' '}and mark the business status as CLIENT.
          </Typography>

          <TextField
            select
            label="Assign To (optional)"
            value={assignedTo}
            onChange={(e) => setAssignedTo(e.target.value)}
            fullWidth
          >
            <MenuItem value="">None (keep existing assignment)</MenuItem>
            {workers.map((w: Record<string, unknown>) => (
              <MenuItem key={w._id as string} value={w._id as string}>
                {w.fullName as string}
              </MenuItem>
            ))}
          </TextField>

          {error && <Alert severity="error">{error}</Alert>}
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>{t('common.cancel')}</Button>
        <Button
          variant="contained"
          color="primary"
          onClick={handlePromote}
          disabled={promote.isPending}
        >
          {promote.isPending ? t('common.loading') : t('client.promoteToClient')}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
