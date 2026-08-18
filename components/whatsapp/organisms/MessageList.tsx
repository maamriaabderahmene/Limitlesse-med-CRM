'use client';

import { forwardRef, useMemo } from 'react';
import { Box, Stack, Typography, CircularProgress, alpha } from '@mui/material';
import { MessageSquare, ChevronDown } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import MessageBubble from '../molecules/MessageBubble';
import DateSeparator from '../atoms/DateSeparator';
import TypingIndicator from '../atoms/TypingIndicator';
import type { WhatsAppMessageData } from '@/hooks/useWhatsAppMessages';

export interface MessageListProps {
  messages: WhatsAppMessageData[];
  loading: boolean;
  loadingMore: boolean;
  hasMore: boolean;
  error: string | null;
  otherTyping: boolean;
  showScrollBtn: boolean;
  onRefresh: () => void;
  onScroll: (e: React.UIEvent<HTMLDivElement>) => void;
  onReply: (msg: WhatsAppMessageData) => void;
  onForward: (msg: WhatsAppMessageData) => void;
  onDelete: (id: string) => void;
  onReact: (msg: WhatsAppMessageData) => void;
  onMediaOpen: (msg: WhatsAppMessageData) => void;
  onScrollToBottom: () => void;
  children?: React.ReactNode;
}

function groupByDate<T extends { timestamp: string }>(msgs: T[]): { date: string; msgs: T[] }[] {
  const groups: { date: string; msgs: T[] }[] = [];
  let curDate = '';
  for (const m of msgs) {
    const dk = new Date(m.timestamp).toLocaleDateString('en-CA');
    if (dk !== curDate) { groups.push({ date: dk, msgs: [] }); curDate = dk; }
    groups[groups.length - 1].msgs.push(m);
  }
  return groups;
}

const MessageList = forwardRef<HTMLDivElement, MessageListProps>(function MessageList({
  messages, loading, loadingMore, hasMore, error, otherTyping,
  showScrollBtn, onRefresh, onScroll, onReply, onForward, onDelete,
  onReact, onMediaOpen, onScrollToBottom,
}, ref) {
  const { t } = useTranslation();
  const grouped = useMemo(() => groupByDate(messages), [messages]);

  return (
    <Box
      ref={ref}
      onScroll={onScroll}
      sx={{
        flex: 1, overflowY: 'auto', p: 2.5,
        background: 'radial-gradient(ellipse at 20% 50%, #1e293b 0%, #0f1117 100%)',
        position: 'relative',
      }}
    >
      {loading ? (
        <Box sx={{ display: 'flex', justifyContent: 'center', py: 6 }}>
          <CircularProgress size={22} sx={{ color: alpha('#fff', 0.25) }} />
        </Box>
      ) : error ? (
        <Box sx={{ textAlign: 'center', py: 6 }}>
          <Typography sx={{ color: '#ef4444', fontSize: 13 }}>{error}</Typography>
          <Box
            onClick={onRefresh}
            sx={{
              mt: 1, display: 'inline-flex', alignItems: 'center', gap: 0.5,
              px: 2, py: 0.5, borderRadius: 1, bgcolor: alpha('#fff', 0.04),
              color: '#94a3b8', fontSize: 12, cursor: 'pointer',
            }}
          >
            <ChevronDown size={14} style={{ transform: 'rotate(180deg)' }} /> Retry
          </Box>
        </Box>
      ) : messages.length === 0 ? (
        <Box sx={{ textAlign: 'center', py: 8 }}>
          <MessageSquare size={36} style={{ color: alpha('#fff', 0.1), marginBottom: 8 }} />
          <Typography sx={{ color: alpha('#fff', 0.3), fontSize: 13 }}>
            {t('whatsapp.noMessages') || 'No messages'}
          </Typography>
        </Box>
      ) : (
        <>
          {!hasMore && messages.length > 0 && (
            <Typography sx={{ textAlign: 'center', color: alpha('#94a3b8', 0.3), fontSize: 11, mb: 1.5 }}>
              Beginning of conversation
            </Typography>
          )}
          {loadingMore && (
            <Box sx={{ textAlign: 'center', py: 1.5 }}>
              <CircularProgress size={18} sx={{ color: alpha('#fff', 0.2) }} />
            </Box>
          )}
          <Stack spacing={0}>
            {grouped.map((g) => (
              <Box key={g.date}>
                <DateSeparator date={g.msgs[0].timestamp} />
                {g.msgs.map((msg) => (
                  <MessageBubble
                    key={msg._id || msg.openwaMessageId}
                    message={msg}
                    onReply={(m) => onReply(m)}
                    onForward={(m) => onForward(m)}
                    onDelete={(id) => onDelete(id || '')}
                    onReact={(m) => onReact(m)}
                    onMediaOpen={(m) => onMediaOpen(m)}
                  />
                ))}
              </Box>
            ))}
          </Stack>
          <TypingIndicator visible={otherTyping} />
        </>
      )}
      {showScrollBtn && (
        <Box
          onClick={onScrollToBottom}
          sx={{ position: 'sticky', bottom: 16, display: 'flex', justifyContent: 'center', cursor: 'pointer' }}
        >
          <Box sx={{
            width: 34, height: 34, borderRadius: '50%', bgcolor: '#2563eb',
            display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: 2,
          }}>
            <ChevronDown size={18} style={{ color: '#fff' }} />
          </Box>
        </Box>
      )}
    </Box>
  );
});

export default MessageList;
