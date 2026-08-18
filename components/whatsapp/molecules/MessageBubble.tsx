'use client';

import { Box, Stack, Typography, alpha } from '@mui/material';
import { FileText, MapPin, User as UserIcon } from 'lucide-react';
import MessageStatusIcon from '../atoms/MessageStatusIcon';
import type { WhatsAppMessageData } from '@/hooks/useWhatsAppMessages';

function formatTime(iso: string): string {
  return new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

function extractQuotedText(q: unknown): string {
  if (!q) return '';
  if (typeof q === 'string') return q;
  const obj = q as Record<string, unknown>;
  return (obj.body as string) || (obj.mediaUrl ? `[${obj.messageType || 'Media'}]` : '');
}

export default function MessageBubble({ message: msg, onReply, onForward, onDelete, onReact, onMediaOpen }: {
  message: WhatsAppMessageData;
  onReply?: (msg: WhatsAppMessageData) => void;
  onForward?: (msg: WhatsAppMessageData) => void;
  onDelete?: (id: string) => void;
  onReact?: (msg: WhatsAppMessageData) => void;
  onMediaOpen?: (msg: WhatsAppMessageData) => void;
}) {
  return (
    <Box sx={{ display: 'flex', justifyContent: msg.fromMe ? 'flex-end' : 'flex-start', position: 'relative', '&:hover .msg-actions': { opacity: 1 } }}>
      <Box sx={{
        maxWidth: '72%', px: 1.75, py: 1.15, borderRadius: 2.5,
        bgcolor: msg.fromMe ? '#2563eb' : alpha('#fff', 0.07),
        borderBottomRightRadius: msg.fromMe ? 0.75 : 2.5,
        borderBottomLeftRadius: msg.fromMe ? 2.5 : 0.75,
        position: 'relative',
      }}>
        {msg.quotedMessageId && typeof msg.quotedMessageId === 'object' && (
          <Box sx={{ mb: 0.75, pl: 1.25, borderLeft: '3px solid', borderColor: msg.fromMe ? alpha('#fff', 0.5) : '#2563eb', py: 0.5 }}>
            <Typography sx={{ fontSize: 11, fontWeight: 600, color: msg.fromMe ? alpha('#fff', 0.7) : alpha('#94a3b8', 0.8), mb: 0.15 }}>Reply to:</Typography>
            <Typography sx={{ fontSize: 12, color: msg.fromMe ? alpha('#fff', 0.55) : alpha('#cbd5e1', 0.6) }}>{extractQuotedText(msg.quotedMessageId)}</Typography>
          </Box>
        )}
        {(() => {
          const mt = (msg.messageType || '').toLowerCase();
          const mu = msg.mediaUrl;
          if (mu && mt === 'image')
            return <Box component="img" src={mu} alt="" sx={{ maxWidth: '100%', maxHeight: 260, borderRadius: 1.5, mb: 0.5, display: 'block', cursor: 'pointer' }} onClick={() => onMediaOpen?.(msg)} />;
          if (mu && mt === 'video')
            return <Box component="video" src={mu} controls sx={{ maxWidth: '100%', maxHeight: 260, borderRadius: 1.5, mb: 0.5, display: 'block', cursor: 'pointer' }} onClick={() => onMediaOpen?.(msg)} />;
          if (mu && mt === 'audio')
            return <Box component="audio" src={mu} controls sx={{ maxWidth: '100%', mb: 0.5, display: 'block' }} />;
          if (mu && mt === 'sticker')
            return <Box component="img" src={mu} alt="sticker" sx={{ maxWidth: 160, maxHeight: 160, display: 'block' }} />;
          if (mt.includes('document') || (mu && msg.fileName))
            return (
              <Box onClick={() => window.open(mu ?? '', '_blank')} sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.75, px: 1.25, py: 0.75, mb: 0.5, borderRadius: 1.5, bgcolor: msg.fromMe ? alpha('#fff', 0.12) : alpha('#fff', 0.05), cursor: 'pointer', '&:hover': { bgcolor: msg.fromMe ? alpha('#fff', 0.18) : alpha('#fff', 0.1) } }}>
                <FileText size={14} color={msg.fromMe ? alpha('#fff', 0.7) : '#94a3b8'} />
                <Typography sx={{ fontSize: 12, color: msg.fromMe ? alpha('#fff', 0.85) : '#e2e8f0' }}>{msg.fileName || 'Document'}</Typography>
              </Box>
            );
          if (mt === 'location')
            return (
              <Box sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.75, px: 1.25, py: 0.75, mb: 0.5, borderRadius: 1.5, bgcolor: msg.fromMe ? alpha('#fff', 0.12) : alpha('#fff', 0.05) }}>
                <MapPin size={14} color={msg.fromMe ? alpha('#fff', 0.7) : '#94a3b8'} />
                <Typography sx={{ fontSize: 12, color: msg.fromMe ? alpha('#fff', 0.85) : '#e2e8f0' }}>{msg.body || 'Location'}</Typography>
              </Box>
            );
          if (mt === 'contact')
            return (
              <Box sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.75, px: 1.25, py: 0.75, mb: 0.5, borderRadius: 1.5, bgcolor: msg.fromMe ? alpha('#fff', 0.12) : alpha('#fff', 0.05) }}>
                <UserIcon size={14} color={msg.fromMe ? alpha('#fff', 0.7) : '#94a3b8'} />
                <Typography sx={{ fontSize: 12, color: msg.fromMe ? alpha('#fff', 0.85) : '#e2e8f0' }}>{msg.body || 'Contact'}</Typography>
              </Box>
            );
          if (mt === 'image') return <Typography sx={{ fontSize: 13, fontStyle: 'italic', color: alpha('#94a3b8', 0.7), py: 0.5 }}>[Image]</Typography>;
          if (mt === 'video') return <Typography sx={{ fontSize: 13, fontStyle: 'italic', color: alpha('#94a3b8', 0.7), py: 0.5 }}>[Video]</Typography>;
          if (mt === 'audio') return <Typography sx={{ fontSize: 13, fontStyle: 'italic', color: alpha('#94a3b8', 0.7), py: 0.5 }}>[Audio]</Typography>;
          if (mt === 'document') return <Typography sx={{ fontSize: 13, fontStyle: 'italic', color: alpha('#94a3b8', 0.7), py: 0.5 }}>[Document]</Typography>;
          if (mt === 'sticker') return <Typography sx={{ fontSize: 13, fontStyle: 'italic', color: alpha('#94a3b8', 0.7), py: 0.5 }}>[Sticker]</Typography>;
          if (mt === 'template')
            return (
              <Box sx={{ borderRadius: 1.5, px: 1.25, py: 0.75, mb: 0.5, bgcolor: msg.fromMe ? alpha('#fff', 0.12) : alpha('#fff', 0.05), borderLeft: '3px solid', borderColor: msg.fromMe ? alpha('#fff', 0.5) : '#2563eb' }}>
                <Typography sx={{ fontSize: 9, fontWeight: 700, letterSpacing: 0.6, textTransform: 'uppercase', color: msg.fromMe ? alpha('#fff', 0.7) : '#60a5fa', mb: 0.35 }}>Template</Typography>
                {msg.body ? (
                  <Typography sx={{ fontSize: 14, lineHeight: 1.5, whiteSpace: 'pre-wrap', wordBreak: 'break-word', color: msg.fromMe ? '#fff' : '#e2e8f0' }}>{msg.body}</Typography>
                ) : (
                  <Typography sx={{ fontSize: 13, fontStyle: 'italic', color: alpha('#94a3b8', 0.7) }}>[Template message]</Typography>
                )}
              </Box>
            );
          return msg.body ? (
            <Typography sx={{ fontSize: 14, lineHeight: 1.5, whiteSpace: 'pre-wrap', wordBreak: 'break-word', color: msg.fromMe ? '#fff' : '#e2e8f0' }}>{msg.body}</Typography>
          ) : null;
        })()}
        {msg.reaction ? (
          <Box sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.25, mt: 0.4, px: 0.6, py: 0.1, borderRadius: 1, bgcolor: msg.fromMe ? alpha('#fff', 0.18) : alpha('#fff', 0.06), fontSize: 13, lineHeight: 1 }}>
            {msg.reaction}
          </Box>
        ) : null}
        <Stack direction="row" spacing={0.5} justifyContent="flex-end" alignItems="center" sx={{ mt: 0.35, minHeight: 16 }}>
          <Typography sx={{ fontSize: 10, color: msg.fromMe ? alpha('#fff', 0.55) : alpha('#94a3b8', 0.6) }}>{formatTime(msg.timestamp)}</Typography>
          <MessageStatusIcon status={msg.status} fromMe={msg.fromMe} />
        </Stack>
        {(onReply || onForward || onReact || onDelete) && (
          <Stack direction="row" spacing={0.25} className="msg-actions" sx={{ position: 'absolute', top: -28, right: 0, opacity: 0, transition: 'opacity 0.15s', bgcolor: alpha('#1a1d23', 0.9), borderRadius: 1.5, px: 0.5, py: 0.25, border: '1px solid', borderColor: alpha('#fff', 0.06) }}>
            {onReply && <Box component="button" onClick={() => onReply(msg)} sx={{ border: 'none', bgcolor: 'transparent', color: '#94a3b8', cursor: 'pointer', p: 0.25, display: 'flex', '&:hover': { color: '#fff' } }} title="Reply"><svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg></Box>}
            {onForward && <Box component="button" onClick={() => onForward(msg)} sx={{ border: 'none', bgcolor: 'transparent', color: '#94a3b8', cursor: 'pointer', p: 0.25, display: 'flex', '&:hover': { color: '#fff' } }} title="Forward"><svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M22 2L11 13M22 2l-7 20-4-9-9-4 20-7z"/></svg></Box>}
            {onReact && <Box component="button" onClick={() => onReact(msg)} sx={{ border: 'none', bgcolor: 'transparent', color: '#94a3b8', cursor: 'pointer', p: 0.25, display: 'flex', '&:hover': { color: '#fff' } }} title="React"><svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="10"/><path d="M8 14s1.5 2 4 2 4-2 4-2"/><line x1="9" y1="9" x2="9.01" y2="9"/><line x1="15" y1="9" x2="15.01" y2="9"/></svg></Box>}
            {onDelete && <Box component="button" onClick={() => onDelete(msg.openwaMessageId || msg._id)} sx={{ border: 'none', bgcolor: 'transparent', color: '#94a3b8', cursor: 'pointer', p: 0.25, display: 'flex', '&:hover': { color: '#ef4444' } }} title="Delete"><svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg></Box>}
          </Stack>
        )}
      </Box>
    </Box>
  );
}
