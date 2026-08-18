'use client';

import { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import { Box, Typography, Stack, IconButton, alpha } from '@mui/material';
import { MessageSquare, X } from 'lucide-react';
import { useAgentSession } from '@/hooks/useAgentSession';
import { useWhatsAppConversation } from '@/hooks/useWhatsAppConversation';
import { useWhatsAppEvents } from '@/hooks/useWhatsAppEvents';
import type { WhatsAppMessageData } from '@/hooks/useWhatsAppMessages';
import {
  ConversationListSidebar, ChatHeader, MessageList, ChatInput,
  ForwardModal, MediaLightbox, EmojiPicker,
} from '@/components/whatsapp';

interface Conversation {
  chatId: string; name: string; pushName: string | null;
  lastMessage: { text: string; timestamp: string; fromMe: boolean } | null;
  unreadCount: number; status: string; lastActivityAt: string; avatar: string | null;
}
interface MediaItem { url: string; caption: string; messageType: string; fileName: string | null; }

export default function ConversationsPage() {
  const session = useAgentSession();

  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [convLoading, setConvLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [activeChatId, setActiveChatId] = useState<string | null>(null);
  const [mobileView, setMobileView] = useState<'list' | 'chat'>('list');

  const [inputText, setInputText] = useState('');
  const [replyTarget, setReplyTarget] = useState<{ id: string; text: string } | null>(null);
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
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const {
    messages, loading: msgLoading, loadingMore, hasMore, error,
    sendText, sendMedia, loadMore, refresh, replyTo, forwardMessage, reactToMessage, deleteMessage,
  } = useWhatsAppConversation({ chatId: activeChatId || '', hasSession: session.hasSession });

  const loadConvs = useCallback(async () => {
    try {
      const res = await fetch('/api/whatsapp/conversations?limit=100');
      const json = await res.json();
      if (json.success) setConversations(json.data || []);
    } catch { console.warn('Failed to load conversations'); }
  }, []);

  useEffect(() => {
    if (!session.hasSession) { setConvLoading(false); return; }
    setConvLoading(true);
    loadConvs().finally(() => setConvLoading(false));
    pollRef.current = setInterval(loadConvs, 30000);
    return () => { if (pollRef.current) clearInterval(pollRef.current); };
  }, [session.hasSession, loadConvs]);

  const throttleRef = useRef(0);
  const throttledLoad = useCallback(() => {
    const now = Date.now();
    if (now - throttleRef.current < 5000) return;
    throttleRef.current = now;
    loadConvs();
  }, [loadConvs]);

  useWhatsAppEvents({
    onMessage: () => { throttledLoad(); refresh(); },
    onMessageAck: () => { throttledLoad(); },
    onSessionStatus: () => { throttledLoad(); },
    onTyping: useCallback((data: { chatId: string; state: string; isTyping: boolean }) => {
      if (data.chatId === activeChatId || data.chatId === `${activeChatId?.split('@')[0]}@c.us`) {
        setOtherTyping(data.isTyping);
      }
    }, [activeChatId]),
  }, session.hasSession);

  useEffect(() => {
    if (!activeChatId) return;
    fetch(`/api/whatsapp/conversations/${encodeURIComponent(activeChatId)}/read`, { method: 'POST' }).catch(() => {});
  }, [activeChatId]);

  useEffect(() => {
    if (isNearBottomRef.current) messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const filtered = useMemo(() => {
    if (!search) return conversations;
    const q = search.toLowerCase();
    return conversations.filter((c) => c.name.toLowerCase().includes(q) || c.chatId.toLowerCase().includes(q));
  }, [conversations, search]);

  const activeConv = useMemo(() => conversations.find((c) => c.chatId === activeChatId), [conversations, activeChatId]);
  const displayName = activeConv?.name || activeChatId?.split('@')[0] || '';

  const handleSend = async () => {
    const text = inputText.trim();
    if (!text) return;
    setInputText('');
    if (replyTarget) { await replyTo(replyTarget.id, text); setReplyTarget(null); }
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
    return await forwardMessage(
      activeChatId || '',
      toChatId,
      msg.openwaMessageId || msg._id,
      true,
      msg.body || '',
      msg.messageType || 'text'
    );
  };

  const handleReact = async (emoji: string) => {
    const msg = reactTarget;
    if (!msg) return;
    await reactToMessage(msg.openwaMessageId || msg._id, emoji);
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

  const handleConvClick = (chatId: string) => {
    setActiveChatId(chatId);
    setMobileView('chat');
  };

  return (
    <Box sx={{ display: 'flex', height: 'calc(100vh - var(--navbar-height, 64px))', bgcolor: '#111318' }}>
      <Box sx={{ display: { xs: mobileView === 'chat' ? 'none' : 'flex', md: 'flex' } }}>
        <ConversationListSidebar
          conversations={filtered}
          loading={convLoading}
          search={search}
          onSearchChange={setSearch}
          activeChatId={activeChatId}
          onSelectChat={handleConvClick}
          hasSession={session.hasSession}
        />
      </Box>

      <Box sx={{
        flex: 1, flexDirection: 'column', bgcolor: '#1a1d23',
        display: { xs: mobileView === 'list' && !!activeChatId ? 'none' : 'flex', md: 'flex' },
      }}>
        {!activeChatId ? (
          <Box sx={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
            <MessageSquare size={48} style={{ color: alpha('#fff', 0.08), marginBottom: 16 }} />
            <Typography sx={{ color: alpha('#fff', 0.25), fontSize: 15 }}>Select a conversation</Typography>
            <Typography sx={{ color: alpha('#fff', 0.15), fontSize: 12, mt: 0.5 }}>Choose from the left panel</Typography>
          </Box>
        ) : (
          <>
            <ChatHeader
              displayName={displayName}
              otherTyping={otherTyping}
              isConnected={session.status === 'connected'}
              onBack={() => { setActiveChatId(null); setMobileView('list'); }}
              onRefresh={refresh}
            />

            <MessageList
              ref={scrollRef}
              messages={messages}
              loading={msgLoading}
              loadingMore={loadingMore}
              hasMore={hasMore}
              error={error}
              otherTyping={otherTyping}
              showScrollBtn={showScrollBtn}
              onRefresh={refresh}
              onScroll={handleScroll}
              onReply={(m) => setReplyTarget({ id: m.openwaMessageId || m._id || '', text: m.body })}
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
                  <IconButton size="small" onClick={() => setReplyTarget(null)} sx={{ color: '#6b7280' }}><X size={14} /></IconButton>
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
          </>
        )}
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
