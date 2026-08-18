'use client';

import { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import { useParams, useRouter } from 'next/navigation';
import {
  Box, Typography, Stack, IconButton, CircularProgress, alpha, Alert,
} from '@mui/material';
import { ArrowLeft } from 'lucide-react';
import { useAgentSession } from '@/hooks/useAgentSession';
import { useWhatsAppConversation } from '@/hooks/useWhatsAppConversation';
import { useWhatsAppEvents } from '@/hooks/useWhatsAppEvents';
import type { WhatsAppMessageData } from '@/hooks/useWhatsAppMessages';
import {
  ChatHeader, MessageList, ChatInput,
  ForwardModal, MediaLightbox, EmojiPicker,
} from '@/components/whatsapp';

interface MediaItem { url: string; caption: string; messageType: string; fileName: string | null; }

export default function ChatDetailPage() {
  const params = useParams();
  const router = useRouter();
  const chatId = params.chatId as string;

  const session = useAgentSession();

  const [convName, setConvName] = useState('');
  const [convLoading, setConvLoading] = useState(true);
  const [convError, setConvError] = useState<string | null>(null);

  const [inputText, setInputText] = useState('');
  const [replyTarget, setReplyTarget] = useState<{ id: string; text: string; fromMe?: boolean } | null>(null);
  const [forwardMsg, setForwardMsg] = useState<WhatsAppMessageData | null>(null);
  const forwardMsgRef = useRef<WhatsAppMessageData | null>(null);
  const [reactTarget, setReactTarget] = useState<WhatsAppMessageData | null>(null);
  const [sendingMedia, setSendingMedia] = useState(false);
  const [otherTyping, setOtherTyping] = useState(false);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [lightboxIndex, setLightboxIndex] = useState(0);
  const [showScrollBtn, setShowScrollBtn] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const isNearBottomRef = useRef(true);

  const {
    messages, loading: msgLoading, loadingMore, hasMore, error,
    sendText, sendMedia, loadMore, refresh, replyTo, forwardMessage, reactToMessage, deleteMessage,
  } = useWhatsAppConversation({ chatId, hasSession: session.hasSession });

  const loadConvDetails = useCallback(async () => {
    if (!chatId) return;
    setConvLoading(true);
    setConvError(null);
    try {
      const res = await fetch(`/api/whatsapp/conversations?chatId=${encodeURIComponent(chatId)}`);
      const json = await res.json();
      if (json.success) {
        const conv = (json.data || []).find((c: { chatId: string }) => c.chatId === chatId);
        if (conv) {
          setConvName(conv.name || conv.pushName || chatId.split('@')[0]);
        } else {
          setConvName(chatId.split('@')[0]);
        }
      } else {
        setConvName(chatId.split('@')[0]);
      }
    } catch {
      setConvName(chatId.split('@')[0]);
    } finally {
      setConvLoading(false);
    }
  }, [chatId]);

  useEffect(() => { loadConvDetails(); }, [loadConvDetails]);

  useEffect(() => {
    if (!chatId) return;
    fetch(`/api/whatsapp/conversations/${encodeURIComponent(chatId)}/read`, { method: 'POST' }).catch(() => {});
  }, [chatId]);

  useEffect(() => {
    if (isNearBottomRef.current) messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  useWhatsAppEvents({
    onMessage: () => { refresh(); },
    onMessageAck: () => {},
    onSessionStatus: () => { loadConvDetails(); },
    onTyping: useCallback((data: { chatId: string; state: string; isTyping: boolean }) => {
      if (data.chatId === chatId || data.chatId === `${chatId?.split('@')[0]}@c.us`) {
        setOtherTyping(data.isTyping);
      }
    }, [chatId]),
  }, session.hasSession);

  const displayName = convName || chatId?.split('@')[0] || '';

  const handleSend = async () => {
    const text = inputText.trim();
    if (!text) return;
    setInputText('');
    if (replyTarget) { await replyTo(replyTarget.id, text, replyTarget.fromMe); setReplyTarget(null); }
    else { await sendText(text); }
    setTimeout(() => messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' }), 100);
  };

  const handleFileSend = async (file: File) => {
    setSendingMedia(true);
    await sendMedia(file, file.name);
    setSendingMedia(false);
    setTimeout(() => messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' }), 100);
  };

  const handleForwardAction = async (toChatId: string): Promise<boolean> => {
    const msg = forwardMsgRef.current;
    if (!msg) return false;
    return await forwardMessage(chatId || '', toChatId, msg.openwaMessageId || msg._id, msg.fromMe, msg.body, msg.messageType);
  };

  const handleReact = async (emoji: string) => {
    const msg = reactTarget;
    if (!msg) return;
    await reactToMessage(msg.openwaMessageId || msg._id, emoji, msg.fromMe);
    setReactTarget(null);
  };

  const handleScroll = useCallback(() => {
    const el = scrollRef.current;
    if (!el) return;
    const nearBottom = el.scrollHeight - el.scrollTop - el.clientHeight < 200;
    isNearBottomRef.current = nearBottom;
    setShowScrollBtn(!nearBottom);
    if (el.scrollTop < 100 && hasMore && !loadingMore) loadMore();
  }, [hasMore, loadingMore, loadMore]);

  const handleMediaOpen = useCallback((msg: WhatsAppMessageData) => {
    const idx = messages.findIndex(m => m._id === msg._id || m.openwaMessageId === msg.openwaMessageId);
    if (idx >= 0) { setLightboxIndex(idx); setLightboxOpen(true); }
  }, [messages]);

  const mediaItems = useMemo<MediaItem[]>(() =>
    messages.filter(m => m.mediaUrl && ['image', 'video', 'audio'].includes(m.messageType)).map(m => ({
      url: m.mediaUrl!, caption: m.mediaCaption || m.body, messageType: m.messageType, fileName: m.fileName,
    })),
  [messages]);

  if (!chatId) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', py: 8 }}>
        <Typography color="text.secondary">No chat ID provided</Typography>
      </Box>
    );
  }

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', height: 'calc(100vh - var(--navbar-height, 64px))', bgcolor: '#111318' }}>
      <Box sx={{ display: 'flex', alignItems: 'center', px: 2, py: 1, borderBottom: '1px solid', borderColor: alpha('#fff', 0.06), bgcolor: '#1a1d23', flexShrink: 0 }}>
        <IconButton onClick={() => router.push('/whatsapp/conversations')} size="small" sx={{ mr: 1, color: '#94a3b8' }}>
          <ArrowLeft size={20} />
        </IconButton>
        {convLoading ? (
          <CircularProgress size={16} sx={{ color: alpha('#fff', 0.3) }} />
        ) : (
          <Box sx={{ flex: 1 }}>
            <ChatHeader
              displayName={displayName}
              otherTyping={otherTyping}
              isConnected={session.status === 'connected'}
              onBack={() => router.push('/whatsapp/conversations')}
              onRefresh={refresh}
            />
          </Box>
        )}
      </Box>

      {convError && (
        <Alert severity="error" sx={{ m: 2 }}>{convError}</Alert>
      )}

      {error && (
        <Alert severity="error" sx={{ m: 2, mb: 0 }}>{error}</Alert>
      )}

      <Box sx={{ flex: 1, display: 'flex', flexDirection: 'column', minHeight: 0 }}>
        <MessageList
          ref={scrollRef}
          messages={messages}
          loading={msgLoading}
          loadingMore={loadingMore}
          hasMore={hasMore}
          error={null}
          otherTyping={otherTyping}
          showScrollBtn={showScrollBtn}
          onRefresh={refresh}
          onScroll={handleScroll}
          onReply={(m) => setReplyTarget({ id: m.openwaMessageId || m._id || '', text: m.body, fromMe: m.fromMe })}
          onForward={(m) => { forwardMsgRef.current = m; setForwardMsg(m); }}
          onDelete={(id) => deleteMessage(id || '')}
          onReact={(m) => setReactTarget(m)}
          onMediaOpen={handleMediaOpen}
          onScrollToBottom={() => messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })}
        />
        <div ref={messagesEndRef} />

        {replyTarget && (
          <Box sx={{ px: 2.5, py: 1, bgcolor: alpha('#fff', 0.03), borderTop: '1px solid', borderColor: alpha('#fff', 0.06) }}>
            <Stack direction="row" alignItems="center" spacing={1}>
              <Typography sx={{ flex: 1, fontSize: 12, color: alpha('#94a3b8', 0.7) }}>
                Replying to: {replyTarget.text || 'Media'}
              </Typography>
              <IconButton size="small" onClick={() => setReplyTarget(null)} sx={{ color: '#6b7280' }}><ArrowLeft size={14} /></IconButton>
            </Stack>
          </Box>
        )}

        <ChatInput
          value={inputText}
          onChange={setInputText}
          onSend={handleSend}
          onFileSend={handleFileSend}
          sendingMedia={sendingMedia}
        />
      </Box>

      <ForwardModal
        open={!!forwardMsg}
        messageId={(forwardMsg?.openwaMessageId || forwardMsg?._id || '')}
        onClose={() => { setForwardMsg(null); forwardMsgRef.current = null; }}
        onForward={handleForwardAction}
      />
      {reactTarget && (
        <Box sx={{ position: 'fixed', bottom: 120, right: 24, zIndex: 2000 }}>
          <EmojiPicker onSelect={handleReact} />
        </Box>
      )}
      {lightboxOpen && (
        <MediaLightbox items={mediaItems} initialIndex={lightboxIndex} onClose={() => setLightboxOpen(false)} />
      )}
    </Box>
  );
}
