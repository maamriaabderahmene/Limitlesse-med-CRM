'use client';

import { useMemo, useState } from 'react';
import { useSession } from 'next-auth/react';
import { PersonAddAlt1Outlined } from '@mui/icons-material';
import { Chip, Stack, Typography } from '@mui/material';
import { useModalStore } from '@/store/useModalStore';
import { useGridStore } from '@/store/useGridStore';
import { useWorkersForAssignment } from '@/hooks/useUsers';
import { useBulkAssign } from '@/hooks/useAssignments';
import { Role } from '@/types';
import {
  AppAlert,
  AppButton,
  AppDialog,
  AppSelect,
} from '@/app/src/components/ui';

export default function AssignModal() {
  const { data: session } = useSession();
  const role = (session?.user as Record<string, unknown>)?.role as string;
  const isAdmin = role === Role.ADMIN;
  const { assignModalOpen, closeAssignModal } = useModalStore();
  const { selectedBusinessIds, clearSelection } = useGridStore();
  const { data: usersData } = useWorkersForAssignment(isAdmin);
  const bulkAssign = useBulkAssign();

  const [selectedUserId, setSelectedUserId] = useState('');
  const [error, setError] = useState('');

  const workerOptions = useMemo(
    () => {
      const workers = (usersData?.data ?? []) as Record<string, unknown>[];

      return workers
        .map((worker) => {
          const role = String(worker.role ?? '');
          const isKnownRole = role === Role.CC || role === Role.COMMERCIAL;
          return {
            value: String(worker._id ?? ''),
            label: `${String(worker.fullName ?? 'Unknown')} (${String(worker.userId ?? 'N/A')})`,
            icon: isKnownRole ? (
              <Chip
                label={role}
                size="small"
                color={role === Role.CC ? 'primary' : 'secondary'}
              />
            ) : undefined,
          };
        })
        .filter((option) => option.value.length > 0);
    },
    [usersData?.data]
  );

  if (!isAdmin) return null;

  const handleClose = () => {
    setError('');
    setSelectedUserId('');
    closeAssignModal();
  };

  const handleAssign = () => {
    if (!selectedUserId) return;

    setError('');
    bulkAssign.mutate(
      { assignedTo: selectedUserId, businessIds: Array.from(selectedBusinessIds) },
      {
        onSuccess: () => {
          clearSelection();
          handleClose();
        },
        onError: (err) => setError((err as Error).message),
      }
    );
  };

  return (
    <AppDialog
      open={assignModalOpen}
      onClose={handleClose}
      title="Assign Businesses"
      icon={<PersonAddAlt1Outlined fontSize="small" />}
      size="sm"
    >
      <Stack spacing={2.5} sx={{ pt: 1, minWidth: { sm: 420 } }}>
        {selectedBusinessIds.size === 0 ? (
          <AppAlert severity="warning">
            Please select at least one business from the table before assigning.
          </AppAlert>
        ) : (
          <Typography variant="body2" color="text.secondary">
            Assigning{' '}
            <Typography component="span" color="text.primary" fontWeight={700}>
              {selectedBusinessIds.size}
            </Typography>{' '}
            {selectedBusinessIds.size === 1 ? 'business' : 'businesses'} to a worker.
          </Typography>
        )}

        <AppSelect
          label="Select Worker"
          value={selectedUserId}
          onChange={(event) => setSelectedUserId(event.target.value as string)}
          options={workerOptions}
          emptyText="No workers available"
        />

        {error && <AppAlert severity="error">{error}</AppAlert>}

        <Stack direction="row" spacing={1.5} justifyContent="flex-end">
          <AppButton variant="outlined" color="inherit" onClick={handleClose}>
            Cancel
          </AppButton>
          <AppButton
            variant="contained"
            onClick={handleAssign}
            disabled={!selectedUserId || selectedBusinessIds.size === 0}
            loading={bulkAssign.isPending}
            loadingText="Assigning..."
          >
            Assign
          </AppButton>
        </Stack>
      </Stack>
    </AppDialog>
  );
}
