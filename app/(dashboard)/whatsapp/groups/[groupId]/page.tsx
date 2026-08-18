'use client';

import { useState, useEffect, useCallback } from 'react';
import { useParams, useRouter } from 'next/navigation';
import {
  Box, Typography, Paper, Stack, Chip, CircularProgress, Button, IconButton,
  TextField, Dialog, DialogTitle, DialogContent, DialogActions, Alert,
  Table, TableBody, TableCell, TableContainer, TableHead, TableRow,
  Tooltip, Avatar,
} from '@mui/material';
import {
  ArrowLeft, Copy, Ban, Crown, UserMinus,
  UserPlus, LogOut, Edit3, Shield, ShieldOff, RefreshCw,
} from 'lucide-react';
interface Participant {
  contactId: string;
  isAdmin: boolean;
  joinedAt: string;
}

interface GroupDetail {
  _id: string;
  openwaId: string;
  name: string;
  subject: string;
  description: string;
  participants: Participant[];
  inviteCode: string;
  createdAt: string;
}

export default function GroupDetailPage() {
  const params = useParams();
  const router = useRouter();
  const groupId = params.groupId as string;

  const [group, setGroup] = useState<GroupDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [error, setError] = useState('');
  const [editSubject, setEditSubject] = useState(false);
  const [editDesc, setEditDesc] = useState(false);
  const [subjectVal, setSubjectVal] = useState('');
  const [descVal, setDescVal] = useState('');
  const [addPartOpen, setAddPartOpen] = useState(false);
  const [addPartInput, setAddPartInput] = useState('');
  const [copied, setCopied] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/whatsapp/groups/${groupId}`);
      const json = await res.json();
      if (json.success) setGroup(json.data);
    } catch {
      console.error('Failed to load group');
    }
    setLoading(false);
  }, [groupId]);

  useEffect(() => { load(); }, [load]);

  const handleCopyInvite = () => {
    if (group?.inviteCode) {
      navigator.clipboard.writeText(group.inviteCode);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const handleSaveSubject = async () => {
    if (!subjectVal) return;
    setActionLoading(true);
    setError('');
    try {
      const res = await fetch(`/api/whatsapp/groups/${groupId}/subject`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ subject: subjectVal }),
      });
      const json = await res.json();
      if (json.success) {
        setEditSubject(false);
        await load();
      } else {
        setError(json.error?.message || 'Failed to update subject');
      }
    } catch {
      setError('Failed to update subject');
    }
    setActionLoading(false);
  };

  const handleSaveDescription = async () => {
    setActionLoading(true);
    setError('');
    try {
      const res = await fetch(`/api/whatsapp/groups/${groupId}/description`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ description: descVal }),
      });
      const json = await res.json();
      if (json.success) {
        setEditDesc(false);
        await load();
      } else {
        setError(json.error?.message || 'Failed to update description');
      }
    } catch {
      setError('Failed to update description');
    }
    setActionLoading(false);
  };

  const handleAddParticipants = async () => {
    if (!addPartInput) return;
    setActionLoading(true);
    setError('');
    try {
      const participants = addPartInput.split(',').map((p) => p.trim()).filter(Boolean);
      const res = await fetch(`/api/whatsapp/groups/${groupId}/participants`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ participants }),
      });
      const json = await res.json();
      if (json.success) {
        setAddPartOpen(false);
        setAddPartInput('');
        await load();
      } else {
        setError(json.error?.message || 'Failed to add participants');
      }
    } catch {
      setError('Failed to add participants');
    }
    setActionLoading(false);
  };

  const handleRemoveParticipant = async (contactId: string) => {
    setActionLoading(true);
    setError('');
    try {
      const res = await fetch(`/api/whatsapp/groups/${groupId}/participants`, {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ participants: [contactId] }),
      });
      const json = await res.json();
      if (json.success) {
        await load();
      } else {
        setError(json.error?.message || 'Failed to remove participant');
      }
    } catch {
      setError('Failed to remove participant');
    }
    setActionLoading(false);
  };

  const handleToggleAdmin = async (participant: Participant, promote: boolean) => {
    setActionLoading(true);
    setError('');
    try {
      const endpoint = promote ? 'promote' : 'demote';
      const res = await fetch(`/api/whatsapp/groups/${groupId}/participants/${endpoint}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ participantId: participant.contactId }),
      });
      const json = await res.json();
      if (json.success) {
        await load();
      } else {
        setError(json.error?.message || `Failed to ${promote ? 'promote' : 'demote'} participant`);
      }
    } catch {
      setError(`Failed to ${promote ? 'promote' : 'demote'} participant`);
    }
    setActionLoading(false);
  };

  const handleLeaveGroup = async () => {
    if (!confirm('Are you sure you want to leave this group?')) return;
    setActionLoading(true);
    setError('');
    try {
      const res = await fetch(`/api/whatsapp/groups/${groupId}/leave`, { method: 'POST' });
      const json = await res.json();
      if (json.success) {
        router.push('/whatsapp/groups');
      } else {
        setError(json.error?.message || 'Failed to leave group');
      }
    } catch {
      setError('Failed to leave group');
    }
    setActionLoading(false);
  };

  const handleRevokeInvite = async () => {
    setActionLoading(true);
    setError('');
    try {
      const res = await fetch(`/api/whatsapp/groups/${groupId}/invite-code/revoke`, { method: 'POST' });
      const json = await res.json();
      if (json.success) {
        await load();
      } else {
        setError(json.error?.message || 'Failed to revoke invite code');
      }
    } catch {
      setError('Failed to revoke invite code');
    }
    setActionLoading(false);
  };

  const handleGetInviteCode = async () => {
    setActionLoading(true);
    try {
      const res = await fetch(`/api/whatsapp/groups/${groupId}/invite-code`);
      const json = await res.json();
      if (json.success) await load();
    } catch {
      console.error('Failed to get invite code');
    }
    setActionLoading(false);
  };

  if (loading) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', py: 8 }}>
        <CircularProgress />
      </Box>
    );
  }

  if (!group) {
    return (
      <Box sx={{ p: 3 }}>
        <Typography color="error">Group not found</Typography>
        <Button startIcon={<ArrowLeft size={16} />} onClick={() => router.push('/whatsapp/groups')} sx={{ mt: 2 }}>
          Back to Groups
        </Button>
      </Box>
    );
  }

  return (
    <Box sx={{ p: 3, maxWidth: 900 }}>
      <Stack direction="row" alignItems="center" spacing={1.5} mb={3}>
        <IconButton onClick={() => router.push('/whatsapp/groups')} size="small">
          <ArrowLeft size={20} />
        </IconButton>
        <Avatar sx={{ width: 40, height: 40, bgcolor: 'secondary.light', fontWeight: 700 }}>
          {(group.name || group.subject || 'G')[0].toUpperCase()}
        </Avatar>
        <Box sx={{ flex: 1 }}>
          <Typography variant="h5" fontWeight={700}>{group.name || group.subject || 'Unnamed Group'}</Typography>
          <Typography variant="caption" color="text.secondary">{group.participants?.length || 0} members</Typography>
        </Box>
      </Stack>

      {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}

      <Stack spacing={2}>
        <Paper sx={{ p: 3 }} variant="outlined">
          <Typography variant="subtitle1" fontWeight={600} mb={2}>Group Information</Typography>
          <Stack spacing={2}>
            <Stack direction="row" spacing={1} alignItems="flex-start">
              <Typography variant="body2" color="text.secondary" sx={{ minWidth: 100 }}>Subject:</Typography>
              {editSubject ? (
                <Stack direction="row" spacing={1} alignItems="center" sx={{ flex: 1 }}>
                  <TextField size="small" value={subjectVal} onChange={(e) => setSubjectVal(e.target.value)} fullWidth />
                  <Button size="small" variant="contained" onClick={handleSaveSubject} disabled={actionLoading}>Save</Button>
                  <Button size="small" onClick={() => setEditSubject(false)}>Cancel</Button>
                </Stack>
              ) : (
                <Stack direction="row" spacing={1} alignItems="center" sx={{ flex: 1 }}>
                  <Typography variant="body2">{group.subject || 'No subject'}</Typography>
                  <IconButton size="small" onClick={() => { setSubjectVal(group.subject); setEditSubject(true); }}>
                    <Edit3 size={14} />
                  </IconButton>
                </Stack>
              )}
            </Stack>
            <Stack direction="row" spacing={1} alignItems="flex-start">
              <Typography variant="body2" color="text.secondary" sx={{ minWidth: 100 }}>Description:</Typography>
              {editDesc ? (
                <Stack direction="row" spacing={1} alignItems="flex-start" sx={{ flex: 1 }}>
                  <TextField size="small" value={descVal} onChange={(e) => setDescVal(e.target.value)} multiline rows={2} fullWidth />
                  <Button size="small" variant="contained" onClick={handleSaveDescription} disabled={actionLoading}>Save</Button>
                  <Button size="small" onClick={() => setEditDesc(false)}>Cancel</Button>
                </Stack>
              ) : (
                <Stack direction="row" spacing={1} alignItems="flex-start" sx={{ flex: 1 }}>
                  <Typography variant="body2" color="text.secondary">{group.description || 'No description'}</Typography>
                  <IconButton size="small" onClick={() => { setDescVal(group.description); setEditDesc(true); }}>
                    <Edit3 size={14} />
                  </IconButton>
                </Stack>
              )}
            </Stack>
          </Stack>
        </Paper>

        <Paper sx={{ p: 3 }} variant="outlined">
          <Stack direction="row" justifyContent="space-between" alignItems="center" mb={2}>
            <Typography variant="subtitle1" fontWeight={600}>Invite Code</Typography>
            <Stack direction="row" spacing={1}>
              <Button size="small" variant="outlined" startIcon={<RefreshCw size={14} />} onClick={handleGetInviteCode} disabled={actionLoading}>
                Get Code
              </Button>
              <Button size="small" variant="outlined" color="error" startIcon={<Ban size={14} />} onClick={handleRevokeInvite} disabled={actionLoading}>
                Revoke
              </Button>
            </Stack>
          </Stack>
          {group.inviteCode ? (
            <Stack direction="row" spacing={1} alignItems="center">
              <Typography variant="body2" fontFamily="monospace" sx={{ flex: 1, p: 1.5, bgcolor: 'grey.50', borderRadius: 1, border: '1px solid', borderColor: 'divider' }}>
                {group.inviteCode}
              </Typography>
              <Tooltip title={copied ? 'Copied!' : 'Copy invite code'}>
                <IconButton onClick={handleCopyInvite} color={copied ? 'success' : 'default'}>
                  <Copy size={18} />
                </IconButton>
              </Tooltip>
            </Stack>
          ) : (
            <Typography variant="body2" color="text.disabled">No invite code. Click "Get Code" to generate one.</Typography>
          )}
        </Paper>

        <Paper sx={{ p: 3 }} variant="outlined">
          <Stack direction="row" justifyContent="space-between" alignItems="center" mb={2}>
            <Typography variant="subtitle1" fontWeight={600}>Participants ({group.participants?.length || 0})</Typography>
            <Button size="small" variant="contained" startIcon={<UserPlus size={14} />} onClick={() => setAddPartOpen(true)}>
              Add
            </Button>
          </Stack>
          <TableContainer>
            <Table size="small">
              <TableHead>
                <TableRow>
                  <TableCell>Contact</TableCell>
                  <TableCell>Role</TableCell>
                  <TableCell>Joined</TableCell>
                  <TableCell align="right">Actions</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {group.participants?.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={4} align="center" sx={{ py: 3 }}>
                      <Typography color="text.secondary">No participants</Typography>
                    </TableCell>
                  </TableRow>
                ) : (
                  group.participants?.map((p) => (
                    <TableRow key={p.contactId}>
                      <TableCell>
                        <Stack direction="row" spacing={1} alignItems="center">
                          <Avatar sx={{ width: 28, height: 28, bgcolor: 'grey.300', fontSize: 12, fontWeight: 700 }}>
                            {p.contactId[0]?.toUpperCase() || '?'}
                          </Avatar>
                          <Typography variant="body2" fontFamily="monospace" fontSize={13}>
                            {p.contactId.split('@')[0]}
                          </Typography>
                        </Stack>
                      </TableCell>
                      <TableCell>
                        {p.isAdmin ? (
                          <Chip icon={<Crown size={12} />} label="Admin" size="small" color="warning" variant="outlined" />
                        ) : (
                          <Chip label="Member" size="small" variant="outlined" />
                        )}
                      </TableCell>
                      <TableCell>
                        <Typography variant="caption" color="text.secondary">
                          {new Date(p.joinedAt).toLocaleDateString()}
                        </Typography>
                      </TableCell>
                      <TableCell align="right">
                        <Stack direction="row" spacing={0.5} justifyContent="flex-end">
                          <Tooltip title={p.isAdmin ? 'Demote from admin' : 'Promote to admin'}>
                            <IconButton
                              size="small"
                              onClick={() => handleToggleAdmin(p, !p.isAdmin)}
                              disabled={actionLoading}
                            >
                              {p.isAdmin ? <ShieldOff size={14} /> : <Shield size={14} />}
                            </IconButton>
                          </Tooltip>
                          <Tooltip title="Remove from group">
                            <IconButton
                              size="small"
                              color="error"
                              onClick={() => handleRemoveParticipant(p.contactId)}
                              disabled={actionLoading}
                            >
                              <UserMinus size={14} />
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
        </Paper>

        <Paper sx={{ p: 3 }} variant="outlined">
          <Button
            variant="outlined"
            color="error"
            startIcon={<LogOut size={16} />}
            onClick={handleLeaveGroup}
            disabled={actionLoading}
          >
            Leave Group
          </Button>
        </Paper>
      </Stack>

      <Dialog open={addPartOpen} onClose={() => setAddPartOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle>Add Participants</DialogTitle>
        <DialogContent>
          <TextField
            label="Phone numbers (comma-separated)"
            fullWidth
            size="small"
            multiline
            rows={3}
            placeholder="+1234567890, +0987654321"
            value={addPartInput}
            onChange={(e) => setAddPartInput(e.target.value)}
            sx={{ mt: 1 }}
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setAddPartOpen(false)}>Cancel</Button>
          <Button variant="contained" onClick={handleAddParticipants} disabled={actionLoading}>
            {actionLoading ? <CircularProgress size={16} /> : 'Add'}
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
