import { openwa } from './openwa.client';

export const LabelsService = {
  async list(sessionId: string) {
    return openwa.get(`/sessions/${sessionId}/labels`);
  },
  async get(sessionId: string, labelId: string) {
    return openwa.get(`/sessions/${sessionId}/labels/${labelId}`);
  },
  async getForChat(sessionId: string, chatId: string) {
    return openwa.get(`/sessions/${sessionId}/chats/${chatId}/labels`);
  },
  async assign(sessionId: string, chatId: string, labelIds: string[]) {
    return openwa.post(`/sessions/${sessionId}/chats/${chatId}/labels`, { labelIds });
  },
  async remove(sessionId: string, chatId: string, labelId: string) {
    return openwa.delete(`/sessions/${sessionId}/chats/${chatId}/labels/${labelId}`);
  },
};
