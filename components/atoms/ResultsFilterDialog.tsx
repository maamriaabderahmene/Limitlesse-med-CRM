'use client';

import { useState, useEffect } from 'react';
import {
  Dialog, DialogTitle, DialogContent, DialogActions,
  Button, Stack, TextField, MenuItem,
} from '@mui/material';

interface FilterValues {
  surveyTypeId: string;
  workerId: string;
  dateFrom: string;
  dateTo: string;
  clientId: string;
}

interface ResultsFilterDialogProps {
  open: boolean;
  onClose: () => void;
  onApply: (filters: FilterValues) => void;
  surveyTypes: Array<{ _id: string; title: string }>;
}

export function ResultsFilterDialog({ open, onClose, onApply, surveyTypes }: ResultsFilterDialogProps) {
  const [filters, setFilters] = useState<FilterValues>({
    surveyTypeId: '',
    workerId: '',
    dateFrom: '',
    dateTo: '',
    clientId: '',
  });
  const [workers, setWorkers] = useState<Array<{ _id: string; fullName: string }>>([]);

  useEffect(() => {
    if (open) {
      fetch('/api/users?roles=CC,COMMERCIAL&limit=200')
        .then((res) => res.json())
        .then((json) => {
          if (json.success) setWorkers(json.data);
        })
        .catch(() => {});
    }
  }, [open]);

  const handleApply = () => {
    const cleaned: FilterValues = { ...filters };
    Object.keys(cleaned).forEach((k) => {
      const key = k as keyof FilterValues;
      if (!cleaned[key]) cleaned[key] = '';
    });
    onApply(cleaned);
    onClose();
  };

  return (
    <Dialog open={open} onClose={onClose} maxWidth="sm" fullWidth>
      <DialogTitle>Filter Results</DialogTitle>
      <DialogContent>
        <Stack spacing={2} pt={1}>
          <TextField
            select
            label="By Worker"
            value={filters.workerId}
            onChange={(e) => setFilters((f) => ({ ...f, workerId: e.target.value }))}
            fullWidth
          >
            <MenuItem value="">All Workers</MenuItem>
            {workers.map((w) => (
              <MenuItem key={w._id} value={w._id}>{w.fullName}</MenuItem>
            ))}
          </TextField>

          <TextField
            select
            label="By Survey Type"
            value={filters.surveyTypeId}
            onChange={(e) => setFilters((f) => ({ ...f, surveyTypeId: e.target.value }))}
            fullWidth
          >
            <MenuItem value="">All Types</MenuItem>
            {surveyTypes.map((t) => (
              <MenuItem key={t._id} value={t._id}>{t.title}</MenuItem>
            ))}
          </TextField>

          <TextField
            label="Date From"
            type="date"
            value={filters.dateFrom}
            onChange={(e) => setFilters((f) => ({ ...f, dateFrom: e.target.value }))}
            fullWidth
            InputLabelProps={{ shrink: true }}
          />

          <TextField
            label="Date To"
            type="date"
            value={filters.dateTo}
            onChange={(e) => setFilters((f) => ({ ...f, dateTo: e.target.value }))}
            fullWidth
            InputLabelProps={{ shrink: true }}
          />

          <TextField
            label="By Client"
            value={filters.clientId}
            onChange={(e) => setFilters((f) => ({ ...f, clientId: e.target.value }))}
            fullWidth
            placeholder="Enter client ID"
          />
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={() => { setFilters({ surveyTypeId: '', workerId: '', dateFrom: '', dateTo: '', clientId: '' }); onClose(); }}>
          Reset
        </Button>
        <Button variant="contained" onClick={handleApply}>Apply</Button>
      </DialogActions>
    </Dialog>
  );
}
