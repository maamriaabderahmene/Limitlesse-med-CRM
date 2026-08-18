import { openwa } from './openwa.client';

export const StatusService = {
  async list(sessionId: string) {
    return openwa.get(`/sessions/${sessionId}/status`);
  },
  async getForContact(sessionId: string, contactId: string) {
    return openwa.get(`/sessions/${sessionId}/status/${contactId}`);
  },
  async sendText(sessionId: string, text: string) {
    return openwa.post(`/sessions/${sessionId}/status/send-text`, { text });
  },
  async sendImage(sessionId: string, mediaUrl: string, caption?: string) {
    return openwa.post(`/sessions/${sessionId}/status/send-image`, { media: mediaUrl, caption });
  },
  async sendVideo(sessionId: string, mediaUrl: string, caption?: string) {
    return openwa.post(`/sessions/${sessionId}/status/send-video`, { media: mediaUrl, caption });
  },
  async delete(sessionId: string, statusId: string) {
    return openwa.delete(`/sessions/${sessionId}/status/${statusId}`);
  },
};
