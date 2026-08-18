import { openwa } from './openwa.client';

export const ChannelsService = {
  async list(sessionId: string) {
    return openwa.get(`/sessions/${sessionId}/channels`);
  },
  async get(sessionId: string, channelId: string) {
    return openwa.get(`/sessions/${sessionId}/channels/${channelId}`);
  },
  async remove(sessionId: string, channelId: string) {
    return openwa.post(`/sessions/${sessionId}/channels/${channelId}/unsubscribe`);
  },
  async getMessages(sessionId: string, channelId: string, limit = 50) {
    return openwa.get(`/sessions/${sessionId}/channels/${channelId}/messages?limit=${limit}`);
  },
  async subscribe(sessionId: string, channelIds: string[]) {
    return openwa.post(`/sessions/${sessionId}/channels/subscribe`, { channelIds });
  },
};
