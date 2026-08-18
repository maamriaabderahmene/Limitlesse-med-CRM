'use client';

import { useState } from 'react';
import {
  Dialog, DialogTitle, DialogContent, DialogActions, Button, Stack, TextField, MenuItem, Alert,
} from '@mui/material';
import { useForm, Controller } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { useCreateClient } from '@/hooks/useClients';
import { useUsers } from '@/hooks/useUsers';

const WILAYA_CODES = Array.from({ length: 58 }, (_, i) => {
  const num = i + 1;
  return num.toString().padStart(2, '0');
});

interface CreateClientDialogProps {
  open: boolean;
  onClose: () => void;
  onSuccess?: (clientId: string) => void;
}

export function CreateClientDialog({ open, onClose, onSuccess }: CreateClientDialogProps) {
  const { t } = useTranslation();
  const createClient = useCreateClient();
  const { data: workersData } = useUsers({ roles: 'CC,COMMERCIAL', isActive: true });
  const [error, setError] = useState('');

  const workers = workersData?.data ?? [];

  const { control, handleSubmit, reset } = useForm({
    defaultValues: {
      fullName: '',
      phoneNumber: '',
      email: '',
      companyName: '',
      wilayaCode: '',
      address: '',
      notes: '',
      assignedTo: '',
    },
  });

  const handleSave = async (data: Record<string, unknown>) => {
    setError('');
    try {
      const { phoneNumber, ...rest } = data as Record<string, string>;
      const payload: Record<string, unknown> = {
        ...rest,
        phoneNumbers: [phoneNumber],
      };
      if (!payload.assignedTo) delete payload.assignedTo;
      const result = await createClient.mutateAsync(payload);
      reset();
      const created = (result as Record<string, unknown>).data as Record<string, unknown>;
      onSuccess?.((created._id ?? created.clientId) as string);
      onClose();
    } catch (err) {
      setError((err as Error).message);
    }
  };

  return (
    <Dialog open={open} onClose={onClose} maxWidth="sm" fullWidth>
      <DialogTitle>{t('client.createClient')}</DialogTitle>
      <form onSubmit={handleSubmit(handleSave)}>
        <DialogContent>
          <Stack spacing={2} pt={1}>
            <Controller
              name="fullName"
              control={control}
              rules={{ required: true }}
              render={({ field, fieldState }) => (
                <TextField
                  {...field}
                  label="Full Name"
                  required
                  fullWidth
                  error={!!fieldState.error}
                />
              )}
            />
            <Controller
              name="phoneNumber"
              control={control}
              rules={{ required: true }}
              render={({ field, fieldState }) => (
                <TextField
                  {...field}
                  label={t('business.phone')}
                  required
                  fullWidth
                  error={!!fieldState.error}
                />
              )}
            />
            <Controller
              name="email"
              control={control}
              render={({ field }) => (
                <TextField {...field} label={t('auth.email')} type="email" fullWidth />
              )}
            />
            <Controller
              name="companyName"
              control={control}
              render={({ field }) => (
                <TextField {...field} label="Company Name" fullWidth />
              )}
            />
            <Controller
              name="wilayaCode"
              control={control}
              rules={{ required: true }}
              render={({ field, fieldState }) => (
                <TextField
                  {...field}
                  select
                  label={t('business.wilaya')}
                  required
                  fullWidth
                  error={!!fieldState.error}
                >
                  {WILAYA_CODES.map((code) => (
                    <MenuItem key={code} value={code}>
                      {code}
                    </MenuItem>
                  ))}
                </TextField>
              )}
            />
            <Controller
              name="address"
              control={control}
              render={({ field }) => (
                <TextField {...field} label={t('business.address')} multiline rows={2} fullWidth />
              )}
            />
            <Controller
              name="notes"
              control={control}
              render={({ field }) => (
                <TextField {...field} label="Notes" multiline rows={2} fullWidth />
              )}
            />
            <Controller
              name="assignedTo"
              control={control}
              render={({ field }) => (
                <TextField {...field} select label="Assign To (optional)" fullWidth>
                  <MenuItem value="">{t('common.none')}</MenuItem>
                  {workers.map((w: Record<string, unknown>) => (
                    <MenuItem key={w._id as string} value={w._id as string}>
                      {(w as Record<string, unknown>).fullName as string}
                    </MenuItem>
                  ))}
                </TextField>
              )}
            />
            {error && <Alert severity="error">{error}</Alert>}
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={onClose}>{t('common.cancel')}</Button>
          <Button variant="contained" type="submit" disabled={createClient.isPending}>
            {createClient.isPending ? t('common.loading') : t('client.createClient')}
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  );
}
