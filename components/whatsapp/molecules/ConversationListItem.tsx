'use client';

import { Box, Stack, Typography, Avatar, alpha } from '@mui/material';

interface ConvItem {
  chatId: string; name: string;
  lastMessage: { text: string; timestamp: string; fromMe: boolean } | null;
  unreadCount: number;
}

export interface ConversationListItemProps {
  conversation: ConvItem;
  isActive: boolean;
  onClick: (chatId: string) => void;
}

function formatTime(iso: string): string {
  if (!iso) return '';
  const d = new Date(iso);
  const now = new Date();
  const diff = now.getTime() - d.getTime();
  const days = Math.floor(diff / 86400000);
  if (days === 0) return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  if (days === 1) return 'Yesterday';
  if (days < 7) return d.toLocaleDateString([], { weekday: 'short' });
  return d.toLocaleDateString([], { day: 'numeric', month: 'short' });
}

function truncate(text: string, max: number): string {
  return text.length > max ? text.slice(0, max) + '...' : text;
}

export default function ConversationListItem({ conversation: conv, isActive, onClick }: ConversationListItemProps) {
  return (
    <Box
      onClick={() => onClick(conv.chatId)}
      sx={{
        display: 'flex', alignItems: 'center', gap: 1.5, px: 2, py: 1.25, cursor: 'pointer',
        bgcolor: isActive ? alpha('#2563eb', 0.12) : 'transparent',
        borderLeft: isActive ? 3 : 0,
        borderLeftColor: '#2563eb',
        '&:hover': { bgcolor: isActive ? alpha('#2563eb', 0.15) : alpha('#fff', 0.03) },
      }}
    >
      <Avatar sx={{ width: 42, height: 42, fontSize: 14, fontWeight: 700, bgcolor: '#2563eb', color: '#fff' }}>
        {(conv.name || conv.chatId || '?')[0].toUpperCase()}
      </Avatar>
      <Box sx={{ flex: 1, minWidth: 0 }}>
        <Stack direction="row" justifyContent="space-between" alignItems="center">
          <Typography noWrap sx={{ fontSize: 14, fontWeight: 600, color: '#e2e8f0', overflow: 'hidden', textOverflow: 'ellipsis' }}>
            {conv.name || conv.chatId.split('@')[0] || 'Unknown'}
          </Typography>
          <Typography sx={{ fontSize: 11, color: alpha('#94a3b8', 0.5), whiteSpace: 'nowrap', ml: 1 }}>
            {conv.lastMessage ? formatTime(conv.lastMessage.timestamp) : ''}
          </Typography>
        </Stack>
        <Stack direction="row" spacing={0.5} alignItems="center" mt={0.25}>
          {conv.lastMessage?.fromMe && <Typography sx={{ fontSize: 11, color: alpha('#94a3b8', 0.4) }}>✓✓</Typography>}
          <Typography noWrap sx={{
            fontSize: 13, color: conv.unreadCount > 0 ? '#e2e8f0' : alpha('#94a3b8', 0.6),
            fontWeight: conv.unreadCount > 0 ? 600 : 400, overflow: 'hidden', textOverflow: 'ellipsis', flex: 1,
          }}>
            {conv.lastMessage ? truncate(conv.lastMessage.text, 50) : ''}
          </Typography>
          {conv.unreadCount > 0 && (
            <Box sx={{
              minWidth: 18, height: 18, borderRadius: 9, bgcolor: '#2563eb',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              px: 0.5, fontSize: 10, fontWeight: 700, color: '#fff',
            }}>
              {conv.unreadCount > 99 ? '99+' : conv.unreadCount}
            </Box>
          )}
        </Stack>
      </Box>
    </Box>
  );
}
