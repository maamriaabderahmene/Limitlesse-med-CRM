'use client';

import { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { Box, Stack, IconButton, Typography, Avatar, alpha } from '@mui/material';
import { X } from 'lucide-react';
import { useAgentSession } from '@/hooks/useAgentSession';
import { useWhatsAppConversation } from '@/hooks/useWhatsAppConversation';
import { useWhatsAppEvents } from '@/hooks/useWhatsAppEvents';
import type { WhatsAppMessageData } from '@/hooks/useWhatsAppMessages';

import {
  MessageList,
  ChatInput,
  ForwardModal,
  MediaLightbox,
  EmojiPicker
} from '@/components/whatsapp';

export default function InlineWhatsAppChat({
  phone,
  contactName,
  hasSession: _hasSession,
  height = '36rem',
  onClose,
}: {
  phone: string;
  contactName: string;
  hasSession?: boolean;
  height?: number | string;
  onClose?: () => void;
}) {
  const chatId = phone ? `${phone.replace(/\D/g, '')}@c.us` : '';
  const session = useAgentSession();

  const [inputText, setInputText] = useState('');
  const [replyTarget, setReplyTarget] = useState<WhatsAppMessageData | null>(null);
  const [forwardMsg, setForwardMsg] = useState<WhatsAppMessageData | null>(null);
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
    messages,
    loading,
    loadingMore,
    hasMore,
    error,
    sendText,
    sendMedia,
    loadMore,
    refresh,
    replyTo,
    forwardMessage,
    reactToMessage,
    deleteMessage,
  } = useWhatsAppConversation({
    chatId,
    hasSession: session.hasSession,
  });

  const throttleRef = useRef(0);
  const throttledLoad = useCallback(() => {
    const now = Date.now();
    if (now - throttleRef.current < 5000) return;
    throttleRef.current = now;
    refresh();
  }, [refresh]);

  useWhatsAppEvents({
    onMessage: () => { throttledLoad(); },
    onMessageAck: () => { throttledLoad(); },
    onSessionStatus: () => { throttledLoad(); },
    onTyping: useCallback((data: { chatId: string; state: string; isTyping: boolean }) => {
      if (data.chatId === chatId || data.chatId === `${chatId.split('@')[0]}@c.us`) {
        setOtherTyping(data.isTyping);
      }
    }, [chatId]),
  }, session.hasSession);

  useEffect(() => {
    if (isNearBottomRef.current) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages]);

  const handleScroll = (e: React.UIEvent<HTMLDivElement>) => {
    const el = e.currentTarget;
    const isNear = el.scrollHeight - el.scrollTop - el.clientHeight < 150;
    isNearBottomRef.current = isNear;
    setShowScrollBtn(!isNear);

    if (el.scrollTop === 0 && hasMore && !loadingMore && !loading) {
      const prevHeight = el.scrollHeight;
      loadMore().then(() => {
        if (el) el.scrollTop = el.scrollHeight - prevHeight;
      });
    }
  };

  const handleSend = async () => {
    if (!inputText.trim()) return;
    const txt = inputText;
    setInputText('');
    let ok = false;
    if (replyTarget) {
      ok = await replyTo(replyTarget.openwaMessageId || replyTarget._id, txt);
      setReplyTarget(null);
    } else {
      ok = await sendText(txt);
    }
    if (ok) {
      isNearBottomRef.current = true;
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  };

  const handleFileSend = async (file: File) => {
    setSendingMedia(true);
    try {
      const ok = await sendMedia(file);
      if (ok) {
        isNearBottomRef.current = true;
        messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
      }
    } finally {
      setSendingMedia(false);
    }
  };

  const handleReact = async (emoji: string) => {
    if (!reactTarget) return;
    await reactToMessage(reactTarget.openwaMessageId || reactTarget._id, emoji);
    setReactTarget(null);
  };

  const handleForward = async (toChatId: string): Promise<boolean> => {
    if (!forwardMsg) return false;
    const targetId = forwardMsg.openwaMessageId || forwardMsg._id;
    return await forwardMessage(
      chatId,
      toChatId,
      targetId,
      true,
      forwardMsg.body || '',
      forwardMsg.messageType || 'text'
    );
  };

  const mediaItems = useMemo(() => {
    return messages
      .filter((m) => ['image', 'video', 'audio', 'document'].includes(m.messageType) && m.mediaUrl)
      .map((m) => ({
        url: m.mediaUrl!,
        caption: m.mediaCaption || m.body,
        messageType: m.messageType,
        fileName: m.fileName,
      }));
  }, [messages]);

  const handleMediaOpen = (msg: WhatsAppMessageData) => {
    const idx = mediaItems.findIndex((x) => x.url === msg.mediaUrl);
    if (idx !== -1) {
      setLightboxIndex(idx);
      setLightboxOpen(true);
    }
  };

  if (!chatId) {
    return (
      <Box sx={{ p: 3, textAlign: 'center' }}>
        <Typography color="text.secondary" fontSize={13}>
          No phone number
        </Typography>
      </Box>
    );
  }

  return (
    <Box
      sx={{
        display: 'flex',
        flexDirection: 'column',
        height,
        borderRadius: 2,
        overflow: 'hidden',
        border: '1px solid',
        borderColor: alpha('#fff', 0.08),
        bgcolor: '#1a1d23',
      }}
    >
      {/* Header */}
      <Box
        sx={{
          px: 2,
          py: 1.25,
          borderBottom: '1px solid',
          borderColor: alpha('#fff', 0.06),
          display: 'flex',
          alignItems: 'center',
          gap: 1.5,
        }}
      >
        <Avatar
          sx={{
            width: 32,
            height: 32,
            fontSize: 13,
            fontWeight: 700,
            bgcolor: '#2563eb',
            color: '#fff',
          }}
        >
          {(contactName || phone)[0]}
        </Avatar>
        <Typography sx={{ flex: 1, fontSize: 14, fontWeight: 600, color: '#f1f5f9' }}>
          {contactName || phone}
        </Typography>
        {onClose && (
          <IconButton size="small" onClick={onClose} sx={{ color: '#6b7280' }}>
            <X size={16} />
          </IconButton>
        )}
      </Box>

      {/* Messages */}
      <Box sx={{ flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden', position: 'relative' }}>
        <MessageList
          ref={scrollRef}
          messages={messages}
          loading={loading}
          loadingMore={loadingMore}
          hasMore={hasMore}
          error={error}
          otherTyping={otherTyping}
          showScrollBtn={showScrollBtn}
          onRefresh={refresh}
          onScroll={handleScroll}
          onReply={(m) => setReplyTarget(m)}
          onForward={(m) => setForwardMsg(m)}
          onDelete={(id) => deleteMessage(id)}
          onReact={(m) => setReactTarget(m)}
          onMediaOpen={handleMediaOpen}
          onScrollToBottom={() => {
            isNearBottomRef.current = true;
            messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
          }}
        />
        <div ref={messagesEndRef} />

        {/* Emoji picker overlays */}
        {reactTarget && (
          <Box
            onClick={() => setReactTarget(null)}
            sx={{
              position: 'absolute',
              inset: 0,
              zIndex: 99,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              bgcolor: 'rgba(0,0,0,0.4)',
            }}
          >
            <Box onClick={(e) => e.stopPropagation()}>
              <EmojiPicker onSelect={handleReact} />
            </Box>
          </Box>
        )}
      </Box>

      {/* Reply Target bar */}
      {replyTarget && (
        <Box
          sx={{
            px: 2,
            py: 0.75,
            bgcolor: alpha('#fff', 0.03),
            borderTop: '1px solid',
            borderColor: alpha('#fff', 0.06),
          }}
        >
          <Stack direction="row" alignItems="center" spacing={1}>
            <Typography sx={{ flex: 1, fontSize: 12, color: alpha('#94a3b8', 0.8) }}>
              Replying to: {replyTarget.body || 'Media'}
            </Typography>
            <IconButton size="small" onClick={() => setReplyTarget(null)} sx={{ color: '#6b7280' }}>
              <X size={14} />
            </IconButton>
          </Stack>
        </Box>
      )}

      {/* Input */}
      <ChatInput
        value={inputText}
        onChange={setInputText}
        onSend={handleSend}
        onFileSend={handleFileSend}
        sendingMedia={sendingMedia}
        disabled={!session.hasSession}
      />

      {/* Lightbox / Modals */}
      {lightboxOpen && (
        <MediaLightbox
          items={mediaItems}
          initialIndex={lightboxIndex}
          onClose={() => setLightboxOpen(false)}
        />
      )}

      {forwardMsg && (
        <ForwardModal
          open={true}
          messageId={forwardMsg.openwaMessageId || forwardMsg._id}
          onClose={() => setForwardMsg(null)}
          onForward={handleForward}
        />
      )}
    </Box>
  );
}
