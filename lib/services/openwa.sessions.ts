import { openwa } from './openwa.client';

export interface Session {
  id: string;
  name: string;
  status: 'stopped' | 'starting' | 'connected' | 'disconnected' | 'error';
  phone?: string;
  pushName?: string;
  connectedAt?: string;
  lastActive?: string;
  lastError?: string;
  createdAt: string;
  updatedAt: string;
}

export const SessionService = {
  async create(name: string, phoneNumber?: string): Promise<Session> {
    return openwa.post<Session>('/sessions', {
      name,
      config: phoneNumber ? { phoneNumber } : undefined,
    });
  },

  async list(limit = 100, offset = 0): Promise<Session[]> {
    return openwa.get<Session[]>(`/sessions?limit=${limit}&offset=${offset}`);
  },

  async get(id: string): Promise<Session> {
    return openwa.get<Session>(`/sessions/${id}`);
  },

  async start(id: string): Promise<{ id: string; status: string; message: string }> {
    return openwa.post(`/sessions/${id}/start`);
  },

  async stop(id: string): Promise<{ id: string; status: string; message: string }> {
    return openwa.post(`/sessions/${id}/stop`);
  },

  async forceKill(id: string): Promise<{ message: string; id: string }> {
    return openwa.post(`/sessions/${id}/force-kill`);
  },

  async delete(id: string): Promise<void> {
    return openwa.delete(`/sessions/${id}`);
  },

  async getQR(id: string): Promise<{ qrCode: string; status: string }> {
    return openwa.get(`/sessions/${id}/qr`);
  },

  async getPairingCode(id: string, phoneNumber: string): Promise<{ pairingCode: string; status: string }> {
    return openwa.post(`/sessions/${id}/pairing-code`, { phoneNumber });
  },

  async getGroups(id: string, limit = 100, offset = 0): Promise<any[]> {
    return openwa.get(`/sessions/${id}/groups?limit=${limit}&offset=${offset}`);
  },

  async getChats(id: string, limit = 100, offset = 0): Promise<any[]> {
    return openwa.get(`/sessions/${id}/chats?limit=${limit}&offset=${offset}`);
  },

  async markChatRead(id: string, chatId: string): Promise<void> {
    return openwa.post(`/sessions/${id}/chats/read`, { chatId });
  },

  async markChatUnread(id: string, chatId: string): Promise<void> {
    return openwa.post(`/sessions/${id}/chats/unread`, { chatId });
  },

  async deleteChat(id: string, chatId: string): Promise<void> {
    return openwa.post(`/sessions/${id}/chats/delete`, { chatId });
  },

  async sendTyping(id: string, chatId: string, state: 'typing' | 'recording' | 'paused'): Promise<void> {
    return openwa.post(`/sessions/${id}/chats/typing`, { chatId, state });
  },

  async getStatsOverview(): Promise<any> {
    return openwa.get('/sessions/stats/overview');
  },
};
