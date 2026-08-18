'use client';

import { Box, Stack, Typography, TextField, IconButton, CircularProgress, alpha, InputAdornment } from '@mui/material';
import { MessageSquare, Search, X, Smartphone } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import ConversationListItem from '../molecules/ConversationListItem';

interface ConvItem {
  chatId: string; name: string;
  lastMessage: { text: string; timestamp: string; fromMe: boolean } | null;
  unreadCount: number;
}

export interface ConversationListSidebarProps {
  conversations: ConvItem[];
  loading: boolean;
  search: string;
  onSearchChange: (value: string) => void;
  activeChatId: string | null;
  onSelectChat: (chatId: string) => void;
  hasSession: boolean;
}

export default function ConversationListSidebar({
  conversations, loading, search, onSearchChange,
  activeChatId, onSelectChat, hasSession,
}: ConversationListSidebarProps) {
  const { t } = useTranslation();

  return (
    <Box sx={{
      width: { xs: '100%', md: 340 },
      minWidth: { xs: 0, md: 340 },
      borderRight: '1px solid', borderColor: alpha('#fff', 0.06),
      display: 'flex',
      flexDirection: 'column', bgcolor: '#16181d',
    }}>
      <Box sx={{ px: 2, py: 1.75, borderBottom: '1px solid', borderColor: alpha('#fff', 0.06) }}>
        <Stack direction="row" alignItems="center" spacing={1.5} mb={1.5}>
          <MessageSquare size={20} style={{ color: alpha('#fff', 0.6) }} />
          <Typography sx={{ fontSize: 16, fontWeight: 700, color: '#f1f5f9', flex: 1 }}>
            {t('whatsapp.conversationsList') || 'Chats'}
          </Typography>
          {!hasSession && (
            <Smartphone size={16} style={{ color: alpha('#f59e0b', 0.7) }} />
          )}
        </Stack>
        <TextField
          fullWidth size="small" placeholder="Search or start new chat"
          value={search}
          onChange={(e) => onSearchChange(e.target.value)}
          InputProps={{
            startAdornment: <InputAdornment position="start"><Search size={14} style={{ color: alpha('#fff', 0.3) }} /></InputAdornment>,
            endAdornment: search ? (
              <IconButton size="small" onClick={() => onSearchChange('')} sx={{ color: '#6b7280' }}>
                <X size={14} />
              </IconButton>
            ) : null,
          }}
          sx={{ '& .MuiOutlinedInput-root': { borderRadius: 2, bgcolor: alpha('#fff', 0.04), color: '#e2e8f0', fontSize: 13, '& fieldset': { border: 'none' } } }}
        />
      </Box>

      <Box sx={{ flex: 1, overflowY: 'auto' }}>
        {loading ? (
          <Box sx={{ display: 'flex', justifyContent: 'center', py: 6 }}>
            <CircularProgress size={20} sx={{ color: alpha('#fff', 0.2) }} />
          </Box>
        ) : !hasSession ? (
          <Box sx={{ p: 3, textAlign: 'center' }}>
            <Smartphone size={32} style={{ color: alpha('#fff', 0.15), marginBottom: 8 }} />
            <Typography sx={{ color: alpha('#fff', 0.4), fontSize: 13 }}>No session connected</Typography>
          </Box>
        ) : conversations.length === 0 ? (
          <Box sx={{ p: 3, textAlign: 'center' }}>
            <Typography sx={{ color: alpha('#fff', 0.3), fontSize: 13 }}>
              {search ? 'No results' : 'No conversations'}
            </Typography>
          </Box>
        ) : (
          conversations.map((conv) => (
            <ConversationListItem
              key={conv.chatId}
              conversation={conv}
              isActive={conv.chatId === activeChatId}
              onClick={onSelectChat}
            />
          ))
        )}
      </Box>
    </Box>
  );
}
