import { create } from 'zustand';
import { immer } from 'zustand/middleware/immer';
import type { OWASession, OWAChatSummary, OWAMessage } from '@/lib/openwa';

interface MessageMap {
  [chatId: string]: OWAMessage[];
}

interface WhatsAppState {
  sessions: OWASession[];
  setSessions: (sessions: OWASession[]) => void;
  updateSessionStatus: (sessionId: string, status: OWASession['status']) => void;

  chats: OWAChatSummary[];
  setChats: (chats: OWAChatSummary[]) => void;
  updateChatLastMessage: (chatId: string, body: string, timestamp: number, type: string) => void;
  incrementUnread: (chatId: string) => void;
  clearUnread: (chatId: string) => void;

  messages: MessageMap;
  setMessages: (chatId: string, msgs: OWAMessage[]) => void;
  appendMessage: (msg: OWAMessage) => void;
  updateMessageStatus: (messageId: string, chatId: string, status: string) => void;
  updateMessageReactions: (messageId: string, chatId: string, reactions: Record<string, string>) => void;
  revokeMessage: (messageId: string, chatId: string) => void;

  activeChatId: string | null;
  setActiveChatId: (chatId: string | null) => void;

  activeSessionId: string;
  setActiveSessionId: (sessionId: string) => void;
}

export const useWhatsAppStore = create<WhatsAppState>()(
  immer((set) => ({
    sessions: [],
    setSessions: (sessions) =>
      set((s) => { s.sessions = sessions; }),
    updateSessionStatus: (sessionId, status) =>
      set((s) => {
        const idx = s.sessions.findIndex((se) => se.id === sessionId);
        if (idx >= 0) s.sessions[idx].status = status;
      }),

    chats: [],
    setChats: (chats) =>
      set((s) => {
        s.chats = [...chats].sort((a, b) => b.timestamp - a.timestamp);
      }),
    updateChatLastMessage: (chatId, body, timestamp, type) =>
      set((s) => {
        const idx = s.chats.findIndex((c) => c.id === chatId);
        if (idx >= 0) {
          s.chats[idx].lastMessage = body;
          s.chats[idx].timestamp = timestamp;
          s.chats.sort((a, b) => b.timestamp - a.timestamp);
        }
      }),
    incrementUnread: (chatId) =>
      set((s) => {
        const idx = s.chats.findIndex((c) => c.id === chatId);
        if (idx >= 0) s.chats[idx].unreadCount += 1;
      }),
    clearUnread: (chatId) =>
      set((s) => {
        const idx = s.chats.findIndex((c) => c.id === chatId);
        if (idx >= 0) s.chats[idx].unreadCount = 0;
      }),

    messages: {},
    setMessages: (chatId, msgs) =>
      set((s) => {
        s.messages[chatId] = [...msgs].sort((a, b) => a.timestamp - b.timestamp);
      }),
    appendMessage: (msg) =>
      set((s) => {
        const list = s.messages[msg.chatId] ?? [];
        if (!list.find((m) => m.id === msg.id)) {
          list.push(msg);
          list.sort((a, b) => a.timestamp - b.timestamp);
        }
        s.messages[msg.chatId] = list;
      }),
    updateMessageStatus: (messageId, chatId, status) =>
      set((s) => {
        const list = s.messages[chatId];
        if (!list) return;
        const idx = list.findIndex((m) => m.id === messageId);
        if (idx >= 0) (list[idx] as any).status = status;
      }),
    updateMessageReactions: (messageId, chatId, reactions) =>
      set((s) => {
        const list = s.messages[chatId];
        if (!list) return;
        const idx = list.findIndex((m) => m.id === messageId);
        if (idx >= 0) (list[idx] as any).reactions = reactions;
      }),
    revokeMessage: (messageId, chatId) =>
      set((s) => {
        const list = s.messages[chatId];
        if (!list) return;
        const idx = list.findIndex((m) => m.id === messageId);
        if (idx >= 0) {
          list[idx].type = 'revoked';
          list[idx].body = null;
        }
      }),

    activeChatId: null,
    setActiveChatId: (chatId) =>
      set((s) => { s.activeChatId = chatId; }),

    activeSessionId: process.env.NEXT_PUBLIC_OPENWA_SESSION_ID ?? '',
    setActiveSessionId: (sessionId) =>
      set((s) => { s.activeSessionId = sessionId; }),
  }))
);
