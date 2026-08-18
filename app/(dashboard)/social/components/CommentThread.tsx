'use client';

import { useState } from 'react';
import { format } from 'date-fns';
import {
  Avatar, Box, Stack, Typography, IconButton, CircularProgress, Button, TextField,
} from '@mui/material';
import { Trash2, PenLine } from 'lucide-react';
import type { SocialPostComment } from '@/types';

interface CommentThreadProps {
  comments?: SocialPostComment[];
  loading?: boolean;
  currentUserId?: string;
  isAdmin?: boolean;
  onAdd: (text: string) => Promise<void>;
  onDelete: (commentId: string) => Promise<void>;
}

export default function CommentThread({ comments = [], loading, currentUserId, isAdmin, onAdd, onDelete }: CommentThreadProps) {
  const [text, setText] = useState('');
  const [posting, setPosting] = useState(false);
  const [deleting, setDeleting] = useState<string | null>(null);

  const handleSend = async () => {
    const value = text.trim();
    if (!value || posting) return;
    setPosting(true);
    try {
      await onAdd(value);
      setText('');
    } finally {
      setPosting(false);
    }
  };

  return (
    <Box>
      <Stack direction="row" alignItems="center" spacing={1} mb={2}>
        <PenLine size={16} />
        <Typography variant="subtitle1" fontWeight={700}>Comments</Typography>
        <Typography variant="caption" color="text.secondary">({comments.length})</Typography>
      </Stack>

      <Box sx={{ maxHeight: 480, overflowY: 'auto', pr: 0.5, mb: 2 }}>
        {loading ? (
          <Box sx={{ display: 'flex', justifyContent: 'center', py: 4 }}><CircularProgress size={24} /></Box>
        ) : comments.length === 0 ? (
          <Typography variant="body2" color="text.secondary" sx={{ py: 3, textAlign: 'center' }}>
            No comments yet. Start the discussion.
          </Typography>
        ) : (
          <Stack spacing={2}>
            {comments.map((c) => {
              const isAuthor = c.authorId === currentUserId;
              return (
                <Stack key={c._id} direction="row" spacing={1.5}>
                  <Avatar sx={{ width: 32, height: 32, fontSize: 14, bgcolor: 'primary.main' }}>
                    {(c.author?.fullName || 'U').charAt(0).toUpperCase()}
                  </Avatar>
                  <Box sx={{ flex: 1, minWidth: 0 }}>
                    <Stack direction="row" spacing={1} alignItems="baseline">
                      <Typography variant="caption" fontWeight={700}>{c.author?.fullName || 'User'}</Typography>
                      <Typography variant="caption" color="text.secondary">
                        {format(new Date(c.createdAt), 'MMM d, yyyy h:mm a')}
                      </Typography>
                    </Stack>
                    <Typography variant="body2" whiteSpace="pre-wrap">{c.text}</Typography>
                  </Box>
                  {(isAuthor || isAdmin) && (
                    <IconButton size="small" disabled={deleting === c._id} onClick={async () => {
                      setDeleting(c._id);
                      try { await onDelete(c._id); } finally { setDeleting(null); }
                    }}>
                      {deleting === c._id ? <CircularProgress size={14} /> : <Trash2 size={14} />}
                    </IconButton>
                  )}
                </Stack>
              );
            })}
          </Stack>
        )}
      </Box>

      <Stack direction="row" spacing={1}>
        <TextField
          size="small"
          fullWidth
          multiline
          maxRows={3}
          placeholder="Write a comment..."
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); handleSend(); } }}
        />
        <Button variant="contained" onClick={handleSend} disabled={posting || !text.trim()}>
          {posting ? <CircularProgress size={16} /> : 'Comment'}
        </Button>
      </Stack>
    </Box>
  );
}