'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { DataGrid, GridColDef } from '@mui/x-data-grid';
import { Box, Typography, Button, Stack, TextField, Chip, Select, MenuItem, FormControl, InputLabel } from '@mui/material';
import { Building2, Send, Eye, Download, RefreshCw } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { WhatsAppStatusCell, SendTemplateModal } from '@/components/whatsapp';
import { useAgentSession } from '@/hooks/useAgentSession';

interface Business {
  _id: string;
  bizId: string;
  businessName: string;
  phoneNumbers: string[];
  wilayaCode: string;
  businessType?: string;
  lastMessageAt?: string;
}

type StatusFilter = 'all' | 'yes' | 'no' | 'unknown';

export default function WhatsAppBusinessesPage() {
  const { t } = useTranslation();
  const router = useRouter();
  const session = useAgentSession();
  const [businesses, setBusinesses] = useState<Business[]>([]);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [search, setSearch] = useState('');
  const [showSendModal, setShowSendModal] = useState(false);
  const [singleRecipient, setSingleRecipient] = useState<{ id: string; name: string; phone: string } | null>(null);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [statuses, setStatuses] = useState<Record<string, boolean>>({});
  const [recheckNonce, setRecheckNonce] = useState(0);
  const [page, setPage] = useState(0);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);

  const sessionReady: string | undefined = session.status === 'connected' && session.openwaSessionId ? session.openwaSessionId : undefined;
  const sessionDbId: string = session.id || '';

  useEffect(() => {
    const loadBusinesses = async () => {
      setLoading(true);
      try {
        const params = new URLSearchParams({ page: String(page + 1), limit: '20' });
        if (search) params.set('search', search);
        const res = await fetch(`/api/businesses?${params}`);
        const json = await res.json();
        if (json.success) {
          setBusinesses(json.data || []);
          setTotal(json.meta?.total || 0);
        }
      } catch {
        console.error('Failed to load businesses');
      }
      setLoading(false);
    };

    loadBusinesses();
  }, [page, search]);

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleSelectAll = () => {
    if (selectedIds.size === businesses.length) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(businesses.map((b) => b._id)));
    }
  };

  const selectedBusinesses = businesses.filter((b) => selectedIds.has(b._id));

  const handleStatusChange = (id: string, isOnWhatsApp: boolean) => {
    setStatuses((prev) => (prev[id] === isOnWhatsApp ? prev : { ...prev, [id]: isOnWhatsApp }));
  };

  const filteredBusinesses = businesses.filter((b) => {
    if (statusFilter === 'all') return true;
    const known = statuses[b._id];
    if (statusFilter === 'unknown') return known === undefined;
    return statusFilter === 'yes' ? known === true : known === false;
  });

  const exportCsv = () => {
    const rows = businesses.filter((b) => statuses[b._id] === true);
    const header = 'Name,Phone\n';
    const body = rows
      .map((b) => `"${b.businessName}","${(b.phoneNumbers?.[0]) || ''}"`)
      .join('\n');
    const blob = new Blob([header + body], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'whatsapp-businesses.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  const columns: GridColDef[] = [
    {
      field: '__checkbox__',
      headerName: '',
      width: 48,
      sortable: false,
      filterable: false,
      renderHeader: () => (
        <input
          type="checkbox"
          checked={businesses.length > 0 && selectedIds.size === businesses.length}
          onChange={toggleSelectAll}
        />
      ),
      renderCell: (params) => (
        <input
          type="checkbox"
          checked={selectedIds.has(params.row._id)}
          onChange={() => toggleSelect(params.row._id)}
        />
      ),
    },
    { field: 'businessName', headerName: t('business.name'), flex: 1, minWidth: 200 },
    {
      field: 'whatsapp',
      headerName: t('whatsapp.whatsappStatus'),
      width: 100,
      sortable: false,
      filterable: false,
      renderCell: (params) => {
        const phones = params.row.phoneNumbers as unknown;
        const phone: string | undefined = Array.isArray(phones) ? phones[0] : undefined;
        return (
          <WhatsAppStatusCell
            key={recheckNonce}
            sessionId={sessionReady}
            phoneNumber={phone}
            showLabel
            collection="business"
            documentId={params.row._id as string}
            onStatusChange={(v) => handleStatusChange(params.row._id as string, v)}
          />
        );
      },
    },
    {
      field: 'businessType',
      headerName: t('business.type'),
      width: 130,
      valueGetter: (_value: unknown, row: Record<string, unknown>) =>
        (row.businessType as string) || '-',
    },
    {
      field: 'phoneNumbers',
      headerName: t('business.phone'),
      width: 160,
      valueGetter: (_value: unknown, row: Record<string, unknown>) =>
        ((row.phoneNumbers as string[]) ?? []).join(', ') || '-',
    },
    {
      field: 'secondaryPhones',
      headerName: t('whatsapp.secondaryPhones'),
      width: 160,
      valueGetter: (_value: unknown, row: Record<string, unknown>) =>
        (((row.phoneNumbers as string[]) ?? []).slice(1).join(', ')) || '-',
    },
    {
      field: 'lastMessageAt',
      headerName: t('whatsapp.lastMessage'),
      width: 130,
      sortable: false,
      filterable: false,
      valueGetter: (_value: unknown, row: Record<string, unknown>) =>
        (row.lastMessageAt as string) ? new Date(row.lastMessageAt as string).toLocaleDateString() : '-',
    },
    { field: 'wilayaCode', headerName: t('business.wilaya'), width: 80 },
    {
      field: 'actions',
      headerName: '',
      width: 110,
      sortable: false,
      filterable: false,
      renderCell: (params) => {
        const phones = params.row.phoneNumbers as unknown;
        const phone: string | undefined = Array.isArray(phones) ? phones[0] : undefined;
        return (
          <Stack direction="row" spacing={0.5}>
            <Button
              size="small"
              variant="text"
              color="success"
              disabled={!sessionReady || !phone}
              onClick={() => setSingleRecipient({ id: params.row._id as string, name: params.row.businessName as string, phone: phone ?? '' })}
            >
              <Send size={16} />
            </Button>
            <Button
              size="small"
              variant="text"
              onClick={() => router.push(`/businesses/${params.row._id}`)}
            >
              <Eye size={16} />
            </Button>
          </Stack>
        );
      },
    },
  ];

  return (
    <Box sx={{ p: 3 }}>
      <Stack direction="row" alignItems="center" spacing={1.5} mb={3}>
        <Building2 size={28} />
        <Typography variant="h5" fontWeight={700}>{t('whatsapp.businesses')}</Typography>
        {session.status !== 'connected' && (
          <Chip label="Connect WhatsApp to send" size="small" color="warning" variant="outlined" sx={{ ml: 2 }} />
        )}
      </Stack>

      <Stack direction="row" spacing={1.5} alignItems="center" sx={{ mb: 2 }} flexWrap="wrap" useFlexGap>
        <TextField
          size="small"
          placeholder={t('common.search')}
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          sx={{ minWidth: 280 }}
        />
        <FormControl size="small" sx={{ minWidth: 180 }}>
          <InputLabel id="wa-biz-status-filter-label">{t('whatsapp.whatsappStatus')}</InputLabel>
          <Select
            labelId="wa-biz-status-filter-label"
            label={t('whatsapp.whatsappStatus')}
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as StatusFilter)}
          >
            <MenuItem value="all">{t('common.all')}</MenuItem>
            <MenuItem value="yes">{t('whatsapp.onWhatsApp')}</MenuItem>
            <MenuItem value="no">{t('whatsapp.notOnWhatsApp')}</MenuItem>
            <MenuItem value="unknown">{t('whatsapp.unknown')}</MenuItem>
          </Select>
        </FormControl>
        <Button
          size="small"
          variant="outlined"
          startIcon={<RefreshCw size={16} />}
          disabled={!sessionReady}
          onClick={() => {
            setStatuses({});
            setRecheckNonce((n) => n + 1);
          }}
        >
          {t('whatsapp.checkAll')}
        </Button>
        <Button
          size="small"
          variant="outlined"
          startIcon={<Download size={16} />}
          disabled={!businesses.some((b) => statuses[b._id] === true)}
          onClick={exportCsv}
        >
          {t('whatsapp.exportCsv')}
        </Button>
      </Stack>

      <Box sx={{ height: 600 }}>
        <DataGrid
          rows={filteredBusinesses}
          columns={columns}
          loading={loading}
          getRowId={(row) => row._id}
          rowCount={total}
          paginationMode="server"
          pageSizeOptions={[20]}
          paginationModel={{ page, pageSize: 20 }}
          onPaginationModelChange={(m) => setPage(m.page)}
          getRowHeight={() => 52}
          disableRowSelectionOnClick
          sx={{
            border: 'none',
            '& .MuiDataGrid-cell:focus': { outline: 'none' },
          }}
        />
      </Box>

      {selectedIds.size > 0 && (
        <Box
          sx={{
            position: 'fixed',
            bottom: 24,
            left: '50%',
            transform: 'translateX(-50%)',
            display: 'flex',
            alignItems: 'center',
            gap: 2,
            px: 3,
            py: 1.5,
            bgcolor: 'background.paper',
            border: '1px solid',
            borderColor: 'divider',
            borderRadius: 3,
            boxShadow: 4,
            zIndex: 1000,
          }}
        >
          <Typography variant="body2">{selectedIds.size} selected</Typography>
          <Button
            variant="contained"
            color="success"
            startIcon={<Send size={16} />}
            onClick={() => setShowSendModal(true)}
            disabled={!sessionReady}
          >
            {t('whatsapp.send')}
          </Button>
        </Box>
      )}

      <SendTemplateModal
        open={showSendModal || !!singleRecipient}
        sessionId={sessionReady || ''}
        whatsappSessionDbId={sessionDbId}
        contactType="BUSINESS"
        recipients={
          singleRecipient
            ? [singleRecipient]
            : selectedBusinesses.map((b) => ({
                id: b._id,
                name: b.businessName,
                phone: (b.phoneNumbers?.[0]) || '',
              }))
        }
        onClose={() => {
          setShowSendModal(false);
          setSingleRecipient(null);
        }}
        onSent={() => {
          setShowSendModal(false);
          setSingleRecipient(null);
          setSelectedIds(new Set());
        }}
      />
    </Box>
  );
}
