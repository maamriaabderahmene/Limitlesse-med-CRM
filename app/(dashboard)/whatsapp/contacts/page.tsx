'use client';

import { useState, useEffect, useCallback } from 'react';
import {
  Box, Typography, Paper, Stack, TextField, CircularProgress, Chip, IconButton,
  Table, TableBody, TableCell, TableContainer, TableHead, TableRow,
  TablePagination, Button, Tooltip, Avatar,
} from '@mui/material';
import { Users, Search, CheckCircle, XCircle, Ban, Check, Phone } from 'lucide-react';
import { useAgentSession } from '@/hooks/useAgentSession';

interface Contact {
  _id: string;
  openwaId: string;
  phone: string;
  pushName: string | null;
  profilePicUrl: string | null;
  isBlocked: boolean;
  isBusiness: boolean;
  lastSeen: string | null;
  sessionId: string;
}

interface CheckResult {
  number: string;
  registered: boolean;
  jid?: string;
}

export default function ContactsPage() {
  const session = useAgentSession();
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(20);
  const [total, setTotal] = useState(0);
  const [checkNumber, setCheckNumber] = useState('');
  const [checkResult, setCheckResult] = useState<CheckResult | null>(null);
  const [checking, setChecking] = useState(false);
  const [actionLoading, setActionLoading] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({
        page: String(page + 1),
        limit: String(rowsPerPage),
      });
      if (search) params.set('search', search);
      const res = await fetch(`/api/whatsapp/contacts?${params}`);
      const json = await res.json();
      if (json.success) {
        setContacts(json.data || []);
        setTotal(json.meta?.total || 0);
      }
    } catch {
      console.error('Failed to load contacts');
    }
    setLoading(false);
  }, [page, rowsPerPage, search]);

  useEffect(() => { if (session.hasSession) load(); else setLoading(false); }, [session.hasSession, load]);

  const handleCheckNumber = async () => {
    if (!checkNumber) return;
    setChecking(true);
    setCheckResult(null);
    try {
      const clean = checkNumber.replace(/\D/g, '');
      const res = await fetch(`/api/whatsapp/contacts/check/${clean}`);
      const json = await res.json();
      if (json.success) setCheckResult(json.data);
    } catch {
      setCheckResult({ number: checkNumber, registered: false });
    }
    setChecking(false);
  };

  const handleBlockToggle = async (contact: Contact) => {
    setActionLoading(contact._id);
    try {
      const method = contact.isBlocked ? 'DELETE' : 'POST';
      const res = await fetch(`/api/whatsapp/contacts/${contact._id}/block`, { method });
      const json = await res.json();
      if (json.success) await load();
    } catch {
      console.error('Failed to toggle block');
    }
    setActionLoading(null);
  };

  const handleCheckRegistered = async (contact: Contact) => {
    setCheckResult(null);
    const clean = contact.phone.replace(/\D/g, '');
    setCheckNumber(clean);
    try {
      const res = await fetch(`/api/whatsapp/contacts/check/${clean}`);
      const json = await res.json();
      if (json.success) setCheckResult(json.data);
    } catch {
      setCheckResult({ number: clean, registered: false });
    }
  };

  const filtered = contacts;

  return (
    <Box sx={{ p: 3, maxWidth: 1000 }}>
      <Stack direction="row" alignItems="center" spacing={1.5} mb={3}>
        <Users size={28} />
        <Typography variant="h5" fontWeight={700}>Contacts</Typography>
        {session.status !== 'connected' && (
          <Chip label="Connect WhatsApp to view contacts" size="small" color="warning" variant="outlined" />
        )}
      </Stack>

      <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} mb={3}>
        <TextField
          size="small"
          placeholder="Search contacts..."
          value={search}
          onChange={(e) => { setSearch(e.target.value); setPage(0); }}
          slotProps={{ input: { startAdornment: <Search size={18} style={{ marginRight: 8, color: '#9ca3af' }} /> } }}
          sx={{ minWidth: 300 }}
        />
        <Stack direction="row" spacing={1} alignItems="center">
          <TextField
            size="small"
            placeholder="Check number..."
            value={checkNumber}
            onChange={(e) => setCheckNumber(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleCheckNumber()}
            sx={{ minWidth: 200 }}
          />
          <Button size="small" variant="outlined" onClick={handleCheckNumber} disabled={checking}>
            {checking ? <CircularProgress size={16} /> : <Phone size={16} />}
          </Button>
          {checkResult && (
            <Chip
              icon={checkResult.registered ? <CheckCircle size={14} /> : <XCircle size={14} />}
              label={checkResult.registered ? 'Registered' : 'Not registered'}
              color={checkResult.registered ? 'success' : 'error'}
              size="small"
            />
          )}
        </Stack>
      </Stack>

      {loading ? (
        <Box sx={{ display: 'flex', justifyContent: 'center', py: 8 }}>
          <CircularProgress />
        </Box>
      ) : !session.hasSession ? (
        <Paper sx={{ p: 4, textAlign: 'center' }} variant="outlined">
          <Users size={48} style={{ color: '#d1d5db', marginBottom: 8 }} />
          <Typography color="text.secondary">Connect WhatsApp to view contacts</Typography>
        </Paper>
      ) : (
        <Paper variant="outlined">
          <TableContainer>
            <Table size="small">
              <TableHead>
                <TableRow>
                  <TableCell>Contact</TableCell>
                  <TableCell>Phone</TableCell>
                  <TableCell>Push Name</TableCell>
                  <TableCell>Status</TableCell>
                  <TableCell align="right">Actions</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {filtered.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={5} align="center" sx={{ py: 4 }}>
                      <Typography color="text.secondary">No contacts found</Typography>
                    </TableCell>
                  </TableRow>
                ) : (
                  filtered.map((contact) => (
                    <TableRow key={contact._id} hover>
                      <TableCell>
                        <Stack direction="row" spacing={1.5} alignItems="center">
                          <Avatar sx={{ width: 32, height: 32, bgcolor: 'primary.light', fontSize: 14, fontWeight: 700 }}>
                            {(contact.pushName || contact.phone || '?')[0].toUpperCase()}
                          </Avatar>
                          <Typography variant="body2" fontWeight={600}>
                            {contact.pushName || contact.phone.split('@')[0] || 'Unknown'}
                          </Typography>
                        </Stack>
                      </TableCell>
                      <TableCell>
                        <Typography variant="body2" fontFamily="monospace" fontSize={13}>
                          {contact.phone}
                        </Typography>
                      </TableCell>
                      <TableCell>
                        <Typography variant="body2" color="text.secondary">
                          {contact.pushName || '—'}
                        </Typography>
                      </TableCell>
                      <TableCell>
                        <Stack direction="row" spacing={0.5}>
                          {contact.isBlocked && <Chip label="Blocked" size="small" color="error" variant="outlined" />}
                          {contact.isBusiness && <Chip label="Business" size="small" color="info" variant="outlined" />}
                          {!contact.isBlocked && !contact.isBusiness && (
                            <Chip label="Active" size="small" color="success" variant="outlined" />
                          )}
                        </Stack>
                      </TableCell>
                      <TableCell align="right">
                        <Stack direction="row" spacing={0.5} justifyContent="flex-end">
                          <Tooltip title="Check WhatsApp registration">
                            <IconButton size="small" onClick={() => handleCheckRegistered(contact)}>
                              <Phone size={14} />
                            </IconButton>
                          </Tooltip>
                          <Tooltip title={contact.isBlocked ? 'Unblock' : 'Block'}>
                            <IconButton
                              size="small"
                              color={contact.isBlocked ? 'success' : 'error'}
                              onClick={() => handleBlockToggle(contact)}
                              disabled={actionLoading === contact._id}
                            >
                              {contact.isBlocked ? <Check size={14} /> : <Ban size={14} />}
                            </IconButton>
                          </Tooltip>
                        </Stack>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </TableContainer>
          <TablePagination
            component="div"
            count={total}
            page={page}
            onPageChange={(_, p) => setPage(p)}
            rowsPerPage={rowsPerPage}
            onRowsPerPageChange={(e) => { setRowsPerPage(parseInt(e.target.value, 10)); setPage(0); }}
          />
        </Paper>
      )}
    </Box>
  );
}
