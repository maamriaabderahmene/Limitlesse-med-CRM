'use client';

import { Box, Stack, Typography, IconButton, Avatar, alpha } from '@mui/material';
import { ArrowLeft, ChevronDown } from 'lucide-react';

export interface ChatHeaderProps {
  displayName: string;
  otherTyping: boolean;
  isConnected: boolean;
  onBack: () => void;
  onRefresh: () => void;
}

export default function ChatHeader({ displayName, otherTyping, isConnected, onBack, onRefresh }: ChatHeaderProps) {
  return (
    <Box sx={{ px: 2.5, py: 1.25, borderBottom: '1px solid', borderColor: alpha('#fff', 0.06), bgcolor: '#1a1d23' }}>
      <Stack direction="row" alignItems="center" spacing={1.5}>
        <IconButton size="small" onClick={onBack}
          sx={{ display: { md: 'none' }, color: '#9ca3af' }}>
          <ArrowLeft size={20} />
        </IconButton>
        <Avatar sx={{ width: 36, height: 36, fontSize: 14, fontWeight: 700, bgcolor: '#2563eb', color: '#fff' }}>
          {displayName[0] || '?'}
        </Avatar>
        <Box sx={{ flex: 1 }}>
          <Typography sx={{ fontSize: 14, fontWeight: 600, color: '#f1f5f9' }}>{displayName || 'Unknown'}</Typography>
          <Typography sx={{ fontSize: 11, color: otherTyping ? '#60a5fa' : alpha('#94a3b8', 0.5) }}>
            {otherTyping ? 'Typing...' : isConnected ? 'Online' : 'Offline'}
          </Typography>
        </Box>
        <IconButton size="small" onClick={onRefresh} sx={{ color: '#94a3b8' }}>
          <ChevronDown size={16} style={{ transform: 'rotate(180deg)' }} />
        </IconButton>
      </Stack>
    </Box>
  );
}
