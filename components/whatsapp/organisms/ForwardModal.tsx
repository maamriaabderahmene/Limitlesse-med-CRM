'use client';

import { useState, useEffect, useRef, useCallback } from 'react';
import {
  Dialog, DialogTitle, DialogContent, DialogActions, Button, TextField,
  List, ListItem, ListItemAvatar, Avatar, ListItemText, Typography, CircularProgress,
  Box, Checkbox, Chip, alpha,
} from '@mui/material';
import { Search, Send } from 'lucide-react';

interface Chat {
  chatId: string;
  name: string;
  pushName?: string;
  lastMessage?: { text: string };
}

interface ForwardModalProps {
  open: boolean;
  messageId: string;
  onClose: () => void;
  onForward: (toChatId: string) => Promise<boolean>;
}

const PAGE_SIZE = 30;

export default function ForwardModal({ open, messageId: _messageId, onClose, onForward }: ForwardModalProps) {
  const [chats, setChats] = useState<Chat[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [page, setPage] = useState(0);
  const [hasMore, setHasMore] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const listRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const listInnerRef = useRef<HTMLUListElement>(null);

  useEffect(() => {
    if (open) {
      setError(null);
      setSending(false);
      setSelected(new Set());
      setChats([]);
      setPage(0);
      setHasMore(true);
      setSearch('');
      loadChats(0);
      setTimeout(() => searchRef.current?.focus(), 100);
    }
  }, [open]);

  const loadChats = async (pageNum: number, append = false) => {
    if (!append) setLoading(true);
    else setLoadingMore(true);
    setError(null);
    try {
      const res = await fetch(`/api/whatsapp/conversations?limit=${PAGE_SIZE}&offset=${pageNum * PAGE_SIZE}`);
      const json = await res.json();
      if (json.success) {
        const data = (json.data || []) as Chat[];
        setChats((prev) => append ? [...prev, ...data] : data);
        setHasMore(data.length >= PAGE_SIZE);
      } else {
        setError('Failed to load conversations');
      }
    } catch {
      setError('Network error loading conversations');
    }
    setLoading(false);
    setLoadingMore(false);
  };

  const handleScroll = useCallback(() => {
    const el = listRef.current;
    if (!el || !hasMore || loadingMore) return;
    if (el.scrollHeight - el.scrollTop - el.clientHeight < 200) {
      const nextPage = page + 1;
      setPage(nextPage);
      loadChats(nextPage, true);
    }
  }, [hasMore, loadingMore, page]);

  const filtered = search
    ? chats.filter((c) =>
        (c.name || '').toLowerCase().includes(search.toLowerCase()) ||
        c.chatId.includes(search)
      )
    : chats;

  const toggleSelect = (chatId: string) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(chatId)) next.delete(chatId);
      else next.add(chatId);
      return next;
    });
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && search && filtered.length > 0) {
      toggleSelect(filtered[0].chatId);
    }
    if (e.key === 'Escape') onClose();
  };

  const handleForward = async () => {
    if (selected.size === 0) return;
    setSending(true);
    setError(null);
    let lastError = '';
    for (const chatId of Array.from(selected)) {
      try {
        const ok = await onForward(chatId);
        if (!ok) lastError = `Failed to forward to ${chatId}`;
      } catch {
        lastError = `Failed to forward to ${chatId}`;
      }
    }
    if (lastError) {
      setError(lastError);
      setSending(false);
    } else {
      onClose();
    }
  };

  const displayChats = search
    ? filtered
    : filtered.slice(0, (page + 1) * PAGE_SIZE);

  return (
    <Dialog open={open} onClose={onClose} maxWidth="sm" fullWidth onKeyDown={handleKeyDown}>
      <DialogTitle sx={{ color: '#f1f5f9', display: 'flex', alignItems: 'center', gap: 1 }}>
        Forward message
        {selected.size > 0 && (
          <Chip
            label={`${selected.size} selected`}
            size="small"
            onDelete={() => setSelected(new Set())}
            sx={{ color: '#60a5fa', bgcolor: alpha('#2563eb', 0.15), ml: 'auto' }}
          />
        )}
      </DialogTitle>
      <DialogContent>
        <TextField
          fullWidth size="small" placeholder="Search chats..."
          value={search} onChange={(e) => setSearch(e.target.value)}
          inputRef={searchRef}
          InputProps={{ startAdornment: <Search size={16} style={{ marginRight: 8, opacity: 0.5 }} /> }}
          sx={{ mb: 1, '& .MuiOutlinedInput-root': { bgcolor: alpha('#fff', 0.04), color: '#e2e8f0', borderRadius: 2, '& fieldset': { borderColor: alpha('#fff', 0.08) } } }}
        />
        {error && (
          <Typography sx={{ color: '#ef4444', fontSize: 12, mb: 1, textAlign: 'center' }}>{error}</Typography>
        )}
        {loading ? (
          <Box sx={{ display: 'flex', justifyContent: 'center', py: 4 }}><CircularProgress size={24} /></Box>
        ) : displayChats.length === 0 ? (
          <Typography variant="body2" color="text.secondary" sx={{ textAlign: 'center', py: 4 }}>
            {search ? 'No chats match your search' : 'No conversations yet'}
          </Typography>
        ) : (
          <Box
            ref={listRef}
            onScroll={handleScroll}
            sx={{ maxHeight: 360, overflow: 'auto' }}
          >
            <List ref={listInnerRef} dense>
              {displayChats.map((chat) => {
                const isSelected = selected.has(chat.chatId);
                return (
                  <ListItem
                    key={chat.chatId}
                    onClick={() => toggleSelect(chat.chatId)}
                    secondaryAction={
                      <Checkbox
                        edge="end"
                        checked={isSelected}
                        onChange={() => toggleSelect(chat.chatId)}
                        sx={{ color: alpha('#fff', 0.3), '&.Mui-checked': { color: '#60a5fa' } }}
                      />
                    }
                    sx={{
                      borderRadius: 1, cursor: 'pointer',
                      bgcolor: isSelected ? alpha('#2563eb', 0.08) : 'transparent',
                      '&:hover': { bgcolor: isSelected ? alpha('#2563eb', 0.12) : alpha('#fff', 0.04) },
                    }}
                  >
                    <ListItemAvatar>
                      <Avatar sx={{ bgcolor: '#2563eb', width: 36, height: 36, fontSize: 14 }}>
                        {(chat.name || chat.chatId)[0].toUpperCase()}
                      </Avatar>
                    </ListItemAvatar>
                    <ListItemText
                      primary={chat.name || chat.chatId.split('@')[0]}
                      secondary={chat.lastMessage?.text || ''}
                      primaryTypographyProps={{ sx: { color: '#e2e8f0', fontSize: 14 } }}
                      secondaryTypographyProps={{ sx: { color: '#94a3b8', fontSize: 12 }, noWrap: true }}
                    />
                  </ListItem>
                );
              })}
            </List>
            {loadingMore && (
              <Box sx={{ display: 'flex', justifyContent: 'center', py: 2 }}>
                <CircularProgress size={20} />
              </Box>
            )}
            {!hasMore && chats.length > 0 && (
              <Typography sx={{ textAlign: 'center', color: alpha('#94a3b8', 0.4), fontSize: 11, py: 1 }}>
                All conversations loaded
              </Typography>
            )}
          </Box>
        )}
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2 }}>
        <Button onClick={onClose} disabled={sending} sx={{ color: '#94a3b8' }}>Cancel</Button>
        <Button
          onClick={handleForward}
          disabled={selected.size === 0 || sending}
          variant="contained"
          startIcon={sending ? <CircularProgress size={14} /> : <Send size={14} />}
          sx={{ bgcolor: '#2563eb', '&:hover': { bgcolor: '#1d4ed8' }, '&.Mui-disabled': { bgcolor: alpha('#2563eb', 0.3) } }}
        >
          {sending ? `Forwarding to ${selected.size}...` : `Forward (${selected.size})`}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
