'use client';

import { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import {
  Box, Typography, Paper, Stack, TextField, CircularProgress, Chip, IconButton,
  Table, TableBody, TableCell, TableContainer, TableHead, TableRow,
  TablePagination, Button, Tooltip, Dialog, DialogTitle, DialogContent,
  DialogActions, Alert, Avatar,
} from '@mui/material';
import { Users, Plus, Link2, Search, UserPlus } from 'lucide-react';
import { useAgentSession } from '@/hooks/useAgentSession';

interface Group {
  _id: string;
  openwaId: string;
  name: string;
  subject: string;
  description: string;
  participants: Array<{ contactId: string; isAdmin: boolean; joinedAt: string }>;
  inviteCode: string;
  createdAt: string;
}

export default function GroupsPage() {
  const router = useRouter();
  const session = useAgentSession();
  const [groups, setGroups] = useState<Group[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(20);
  const [total, setTotal] = useState(0);
  const [createOpen, setCreateOpen] = useState(false);
  const [createName, setCreateName] = useState('');
  const [createParticipants, setCreateParticipants] = useState('');
  const [createLoading, setCreateLoading] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({
        page: String(page + 1),
        limit: String(rowsPerPage),
      });
      if (search) params.set('search', search);
      const res = await fetch(`/api/whatsapp/groups?${params}`);
      const json = await res.json();
      if (json.success) {
        setGroups(json.data || []);
        setTotal(json.meta?.total || 0);
      }
    } catch {
      console.error('Failed to load groups');
    }
    setLoading(false);
  }, [page, rowsPerPage, search]);

  useEffect(() => { if (session.hasSession) load(); else setLoading(false); }, [session.hasSession, load]);

  const handleCreate = async () => {
    if (!createName || !createParticipants) {
      setError('Name and at least one participant required');
      return;
    }
    setCreateLoading(true);
    setError('');
    try {
      const participants = createParticipants.split(',').map((p) => p.trim()).filter(Boolean);
      const res = await fetch('/api/whatsapp/groups', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: createName, participants }),
      });
      const json = await res.json();
      if (json.success) {
        setCreateOpen(false);
        setCreateName('');
        setCreateParticipants('');
        await load();
      } else {
        setError(json.error?.message || 'Failed to create group');
      }
    } catch {
      setError('Failed to create group');
    }
    setCreateLoading(false);
  };

  const handleCopyInvite = (code: string) => {
    navigator.clipboard.writeText(code);
  };

  return (
    <Box sx={{ p: 3, maxWidth: 1000 }}>
      <Stack direction="row" alignItems="center" justifyContent="space-between" mb={3}>
        <Stack direction="row" alignItems="center" spacing={1.5}>
          <Users size={28} />
          <Typography variant="h5" fontWeight={700}>Groups</Typography>
          {session.status !== 'connected' && (
            <Chip label="Connect WhatsApp to manage groups" size="small" color="warning" variant="outlined" />
          )}
        </Stack>
        <Button
          variant="contained"
          startIcon={<Plus size={16} />}
          onClick={() => setCreateOpen(true)}
          disabled={!session.hasSession}
        >
          Create Group
        </Button>
      </Stack>

      {session.hasSession && (
        <TextField
          size="small"
          placeholder="Search groups..."
          value={search}
          onChange={(e) => { setSearch(e.target.value); setPage(0); }}
          slotProps={{ input: { startAdornment: <Search size={18} style={{ marginRight: 8, color: '#9ca3af' }} /> } }}
          sx={{ mb: 2, minWidth: 300 }}
        />
      )}

      {loading ? (
        <Box sx={{ display: 'flex', justifyContent: 'center', py: 8 }}>
          <CircularProgress />
        </Box>
      ) : !session.hasSession ? (
        <Paper sx={{ p: 4, textAlign: 'center' }} variant="outlined">
          <Users size={48} style={{ color: '#d1d5db', marginBottom: 8 }} />
          <Typography color="text.secondary">Connect WhatsApp to view groups</Typography>
        </Paper>
      ) : (
        <Paper variant="outlined">
          <TableContainer>
            <Table size="small">
              <TableHead>
                <TableRow>
                  <TableCell>Group Name</TableCell>
                  <TableCell>Members</TableCell>
                  <TableCell>Invite Code</TableCell>
                  <TableCell>Created</TableCell>
                  <TableCell align="right">Actions</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {groups.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={5} align="center" sx={{ py: 4 }}>
                      <Typography color="text.secondary">No groups found</Typography>
                    </TableCell>
                  </TableRow>
                ) : (
                  groups.map((group) => (
                    <TableRow
                      key={group._id}
                      hover
                      sx={{ cursor: 'pointer' }}
                      onClick={() => router.push(`/whatsapp/groups/${group._id}`)}
                    >
                      <TableCell>
                        <Stack direction="row" spacing={1.5} alignItems="center">
                          <Avatar sx={{ width: 32, height: 32, bgcolor: 'secondary.light', fontSize: 14, fontWeight: 700 }}>
                            {(group.name || group.subject || 'G')[0].toUpperCase()}
                          </Avatar>
                          <Typography variant="body2" fontWeight={600}>
                            {group.name || group.subject || 'Unnamed Group'}
                          </Typography>
                        </Stack>
                      </TableCell>
                      <TableCell>
                        <Chip label={`${group.participants?.length || 0} members`} size="small" variant="outlined" />
                      </TableCell>
                      <TableCell>
                        {group.inviteCode ? (
                          <Stack direction="row" spacing={0.5} alignItems="center">
                            <Typography variant="caption" fontFamily="monospace" sx={{ maxWidth: 120, overflow: 'hidden', textOverflow: 'ellipsis' }}>
                              {group.inviteCode}
                            </Typography>
                            <Tooltip title="Copy invite code">
                              <IconButton size="small" onClick={(e) => { e.stopPropagation(); handleCopyInvite(group.inviteCode); }}>
                                <Link2 size={12} />
                              </IconButton>
                            </Tooltip>
                          </Stack>
                        ) : (
                          <Typography variant="caption" color="text.disabled">No code</Typography>
                        )}
                      </TableCell>
                      <TableCell>
                        <Typography variant="caption" color="text.secondary">
                          {new Date(group.createdAt).toLocaleDateString()}
                        </Typography>
                      </TableCell>
                      <TableCell align="right">
                        <Tooltip title="View details">
                          <IconButton size="small" onClick={() => router.push(`/whatsapp/groups/${group._id}`)}>
                            <UserPlus size={14} />
                          </IconButton>
                        </Tooltip>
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

      <Dialog open={createOpen} onClose={() => setCreateOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle>Create WhatsApp Group</DialogTitle>
        <DialogContent>
          <Stack spacing={2} mt={1}>
            <TextField
              label="Group Name"
              fullWidth
              size="small"
              value={createName}
              onChange={(e) => setCreateName(e.target.value)}
            />
            <TextField
              label="Participants (comma-separated phone numbers)"
              fullWidth
              size="small"
              multiline
              rows={3}
              placeholder="+1234567890, +0987654321"
              value={createParticipants}
              onChange={(e) => setCreateParticipants(e.target.value)}
              helperText="Enter phone numbers with country codes, separated by commas"
            />
            {error && <Alert severity="error" sx={{ fontSize: 14 }}>{error}</Alert>}
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setCreateOpen(false)}>Cancel</Button>
          <Button variant="contained" onClick={handleCreate} disabled={createLoading}>
            {createLoading ? <CircularProgress size={16} /> : 'Create'}
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
