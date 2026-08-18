'use client';

import { format } from 'date-fns';
import {
  Avatar, Box, Paper, Stack, Typography, IconButton,
} from '@mui/material';
import { Heart, MessageCircle, Share2, MoreHorizontal } from 'lucide-react';
import StatusBadge from './StatusBadge';
import { SocialPostStatus } from '@/types';

export interface LivePostData {
  caption: string;
  images: string[];
  authorName?: string;
  title?: string | null;
  status?: SocialPostStatus;
  createdAt?: string;
}

interface LivePostPreviewProps {
  data: LivePostData;
  onOpen?: () => void;
  actions?: React.ReactNode;
}

export default function LivePostPreview({ data, onOpen, actions }: LivePostPreviewProps) {
  const firstLetter = (data.authorName || 'U').charAt(0).toUpperCase();
  const timestamp = data.createdAt ? format(new Date(data.createdAt), 'MMM d, yyyy h:mm a') : 'Just now';

  return (
    <Paper variant="outlined" sx={{ borderRadius: 2, overflow: 'hidden', bgcolor: 'background.paper', cursor: onOpen ? 'pointer' : 'default' }} onClick={onOpen}>
      <Box sx={{ px: 2, pt: 1.5, pb: 1.5 }}>
        <Stack direction="row" alignItems="center" spacing={1}>
          <Avatar sx={{ width: 36, height: 36, bgcolor: 'primary.main' }}>{firstLetter}</Avatar>
          <Box sx={{ flex: 1, minWidth: 0 }}>
            <Typography variant="subtitle2" fontWeight={700} noWrap>
              {data.authorName || 'Current user'}
            </Typography>
            <Stack direction="row" alignItems="center" spacing={1}>
              <Typography variant="caption" color="text.secondary">{timestamp}</Typography>
              {data.status && <StatusBadge status={data.status} />}
            </Stack>
          </Box>
          <IconButton size="small"><MoreHorizontal size={18} /></IconButton>
        </Stack>
      </Box>

      {data.title && (
        <Box sx={{ px: 2, pb: 0.5 }}>
          <Typography variant="subtitle1" fontWeight={700}>{data.title}</Typography>
        </Box>
      )}

      {data.caption && (
        <Box sx={{ px: 2, pb: data.images.length ? 0.5 : 1.5 }}>
          <Typography variant="body2" sx={{ whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}>{data.caption}</Typography>
        </Box>
      )}

      {data.images.length > 0 && (
        <Box sx={{ bgcolor: 'action.hover' }}>
          <Stack spacing={0.5}>
            {data.images.map((url, i) => (
              <Box key={i} component="img" src={url} alt={`post image ${i + 1}`} sx={{ width: '100%', height: 'auto', display: 'block' }} />
            ))}
          </Stack>
        </Box>
      )}

      <Box sx={{ px: 2, py: 1 }}>
        <Stack direction="row" spacing={2} alignItems="center" justifyContent="space-between">
          <Stack direction="row" spacing={2} alignItems="center">
            <Stack direction="row" spacing={0.5} alignItems="center">
              <IconButton size="small" color="primary"><Heart size={16} /></IconButton>
              <Typography variant="caption" color="text.secondary">Like</Typography>
            </Stack>
            <Stack direction="row" spacing={0.5} alignItems="center">
              <IconButton size="small" color="primary"><MessageCircle size={16} /></IconButton>
              <Typography variant="caption" color="text.secondary">Comment</Typography>
            </Stack>
            <Stack direction="row" spacing={0.5} alignItems="center">
              <IconButton size="small" color="primary"><Share2 size={16} /></IconButton>
              <Typography variant="caption" color="text.secondary">Share</Typography>
            </Stack>
          </Stack>
          {actions}
        </Stack>
      </Box>
    </Paper>
  );
}