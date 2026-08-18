/* eslint-disable @typescript-eslint/no-explicit-any */
import { env } from './env';
import { retryWithBackoff } from './retry';
import { OpenWAError } from './errors';

export class OpenWAClient {
  private baseUrl: string;
  private apiKey: string;

  constructor() {
    this.baseUrl = env.openwaBaseUrl;
    this.apiKey = env.openwaApiKey;
  }

  private async request<T>(method: string, path: string, body?: any): Promise<T> {
    return retryWithBackoff<T>(async () => {
      const url = `${this.baseUrl}${path}`;
      const response = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json',
          'X-API-Key': this.apiKey,
        },
        body: body !== undefined ? JSON.stringify(body) : undefined,
      });

      if (!response.ok) {
        const errorText = await response.text();
        let message: string;
        try {
          const err = JSON.parse(errorText);
          message = err.message || err.error || errorText;
        } catch {
          message = errorText;
        }

        const retryable = [429, 500, 502, 503, 504].includes(response.status);
        throw new OpenWAError(response.status, message, retryable);
      }

      const text = await response.text();
      return text ? JSON.parse(text) : ({} as T);
    });
  }

  get<T>(path: string): Promise<T> { return this.request<T>('GET', path); }
  post<T>(path: string, body?: any): Promise<T> { return this.request<T>('POST', path, body); }
  put<T>(path: string, body?: any): Promise<T> { return this.request<T>('PUT', path, body); }
  delete<T>(path: string, body?: Record<string, unknown>): Promise<T> { return this.request<T>('DELETE', path, body); }

  // === SESSIONS ===
  createSession(body: any): Promise<any> { return this.post('/sessions', body); }
  listSessions(params?: any): Promise<any> {
    const qs = params ? '?' + new URLSearchParams(params).toString() : '';
    return this.get(`/sessions${qs}`);
  }
  getSession(id: string): Promise<any> { return this.get(`/sessions/${id}`); }
  deleteSession(id: string): Promise<any> { return this.delete(`/sessions/${id}`); }
  startSession(id: string): Promise<any> { return this.post(`/sessions/${id}/start`); }
  stopSession(id: string): Promise<any> { return this.post(`/sessions/${id}/stop`); }
  forceKillSession(id: string): Promise<any> { return this.post(`/sessions/${id}/force-kill`); }
  getSessionQR(id: string): Promise<any> { return this.get(`/sessions/${id}/qr`); }
  getPairingCode(id: string, phoneNumber: string): Promise<any> {
    return this.post(`/sessions/${id}/pairing-code`, { phoneNumber });
  }
  getSessionGroups(id: string, params?: any): Promise<any> {
    const qs = params ? '?' + new URLSearchParams(params).toString() : '';
    return this.get(`/sessions/${id}/groups${qs}`);
  }
  getSessionChats(id: string, params?: any): Promise<any> {
    const qs = params ? '?' + new URLSearchParams(params).toString() : '';
    return this.get(`/sessions/${id}/chats${qs}`);
  }
  markChatRead(id: string, chatId: string): Promise<any> {
    return this.post(`/sessions/${id}/chats/${chatId}/read`);
  }
  markChatUnread(id: string, chatId: string): Promise<any> {
    return this.post(`/sessions/${id}/chats/${chatId}/unread`);
  }
  deleteChat(id: string, chatId: string): Promise<any> {
    return this.delete(`/sessions/${id}/chats/${chatId}`);
  }
  sendTyping(id: string, chatId: string, state: string): Promise<any> {
    return this.post(`/sessions/${id}/typing`, { chatId, state });
  }
  getSessionStatsOverview(): Promise<any> { return this.get('/sessions/stats/overview'); }

  // === MESSAGES ===
  getMessages(sessionId: string, params?: any): Promise<any> {
    const qs = params ? '?' + new URLSearchParams(params).toString() : '';
    return this.get(`/sessions/${sessionId}/messages${qs}`);
  }
  sendText(sessionId: string, body: any): Promise<any> {
    return this.post(`/sessions/${sessionId}/messages/send-text`, body);
  }
  sendTemplate(sessionId: string, body: any): Promise<any> {
    return this.post(`/sessions/${sessionId}/messages/send-template`, body);
  }
  sendImage(sessionId: string, body: any): Promise<any> {
    return this.post(`/sessions/${sessionId}/messages/send-image`, body);
  }
  sendVideo(sessionId: string, body: any): Promise<any> {
    return this.post(`/sessions/${sessionId}/messages/send-video`, body);
  }
  sendAudio(sessionId: string, body: any): Promise<any> {
    return this.post(`/sessions/${sessionId}/messages/send-audio`, body);
  }
  sendDocument(sessionId: string, body: any): Promise<any> {
    return this.post(`/sessions/${sessionId}/messages/send-document`, body);
  }
  sendLocation(sessionId: string, body: any): Promise<any> {
    return this.post(`/sessions/${sessionId}/messages/send-location`, body);
  }
  sendContact(sessionId: string, body: any): Promise<any> {
    return this.post(`/sessions/${sessionId}/messages/send-contact`, body);
  }
  sendSticker(sessionId: string, body: any): Promise<any> {
    return this.post(`/sessions/${sessionId}/messages/send-sticker`, body);
  }
  sendProduct(sessionId: string, body: any): Promise<any> {
    return this.post(`/sessions/${sessionId}/messages/send-product`, body);
  }
  sendCatalog(sessionId: string, body: any): Promise<any> {
    return this.post(`/sessions/${sessionId}/messages/send-catalog`, body);
  }
  replyMessage(sessionId: string, body: any): Promise<any> {
    return this.post(`/sessions/${sessionId}/messages/reply`, body);
  }
  forwardMessage(sessionId: string, body: any): Promise<any> {
    return this.post(`/sessions/${sessionId}/messages/forward`, body);
  }
  reactToMessage(sessionId: string, body: any): Promise<any> {
    return this.post(`/sessions/${sessionId}/messages/react`, body);
  }
  getChatHistory(sessionId: string, chatId: string, params?: any): Promise<any> {
    const qs = params ? '?' + new URLSearchParams(params).toString() : '';
    return this.get(`/sessions/${sessionId}/messages/${chatId}/history${qs}`);
  }
  getMessageReactions(sessionId: string, chatId: string, msgId: string): Promise<any> {
    return this.get(`/sessions/${sessionId}/messages/${chatId}/${msgId}/reactions`);
  }
  deleteMessage(sessionId: string, body: any): Promise<any> {
    return this.post(`/sessions/${sessionId}/messages/delete`, body);
  }
  sendBulk(sessionId: string, body: any): Promise<any> {
    return this.post(`/sessions/${sessionId}/messages/send-bulk`, body);
  }
  getBatchStatus(sessionId: string, batchId: string): Promise<any> {
    return this.get(`/sessions/${sessionId}/messages/batch/${batchId}`);
  }
  cancelBatch(sessionId: string, batchId: string): Promise<any> {
    return this.post(`/sessions/${sessionId}/messages/batch/${batchId}/cancel`);
  }

  // === WEBHOOKS ===
  createWebhook(sessionId: string, body: any): Promise<any> {
    return this.post(`/sessions/${sessionId}/webhooks`, body);
  }
  listWebhooks(sessionId: string): Promise<any> {
    return this.get(`/sessions/${sessionId}/webhooks`);
  }
  getWebhook(sessionId: string, id: string): Promise<any> {
    return this.get(`/sessions/${sessionId}/webhooks/${id}`);
  }
  updateWebhook(sessionId: string, id: string, body: any): Promise<any> {
    return this.put(`/sessions/${sessionId}/webhooks/${id}`, body);
  }
  deleteWebhook(sessionId: string, id: string): Promise<any> {
    return this.delete(`/sessions/${sessionId}/webhooks/${id}`);
  }
  testWebhook(sessionId: string, id: string): Promise<any> {
    return this.post(`/sessions/${sessionId}/webhooks/${id}/test`);
  }
  getDeliveryFailures(params?: any): Promise<any> {
    const qs = params ? '?' + new URLSearchParams(params).toString() : '';
    return this.get(`/webhooks/delivery-failures${qs}`);
  }
  listAllWebhooks(params?: any): Promise<any> {
    const qs = params ? '?' + new URLSearchParams(params).toString() : '';
    return this.get(`/webhooks${qs}`);
  }

  // === CONTACTS ===
  listContacts(sessionId: string, params?: any): Promise<any> {
    const qs = params ? '?' + new URLSearchParams(params).toString() : '';
    return this.get(`/sessions/${sessionId}/contacts${qs}`);
  }
  getContact(sessionId: string, contactId: string): Promise<any> {
    return this.get(`/sessions/${sessionId}/contacts/${contactId}`);
  }
  checkNumber(sessionId: string, number: string): Promise<any> {
    return this.get(`/sessions/${sessionId}/contacts/check/${number}`);
  }
  getProfilePicture(sessionId: string, contactId: string): Promise<any> {
    return this.get(`/sessions/${sessionId}/contacts/${contactId}/profile-picture`);
  }
  resolvePhone(sessionId: string, contactId: string): Promise<any> {
    return this.get(`/sessions/${sessionId}/contacts/${contactId}/resolve`);
  }
  blockContact(sessionId: string, contactId: string): Promise<any> {
    return this.post(`/sessions/${sessionId}/contacts/${contactId}/block`);
  }
  unblockContact(sessionId: string, contactId: string): Promise<any> {
    return this.post(`/sessions/${sessionId}/contacts/${contactId}/unblock`);
  }

  // === GROUPS ===
  listGroups(sessionId: string, params?: any): Promise<any> {
    const qs = params ? '?' + new URLSearchParams(params).toString() : '';
    return this.get(`/sessions/${sessionId}/groups${qs}`);
  }
  createGroup(sessionId: string, body: any): Promise<any> {
    return this.post(`/sessions/${sessionId}/groups`, body);
  }
  getGroup(sessionId: string, groupId: string): Promise<any> {
    return this.get(`/sessions/${sessionId}/groups/${groupId}`);
  }
  addParticipants(sessionId: string, groupId: string, body: any): Promise<any> {
    return this.post(`/sessions/${sessionId}/groups/${groupId}/participants/add`, body);
  }
  removeParticipants(sessionId: string, groupId: string, body: any): Promise<any> {
    return this.post(`/sessions/${sessionId}/groups/${groupId}/participants/remove`, body);
  }
  promoteParticipant(sessionId: string, groupId: string, body: any): Promise<any> {
    return this.post(`/sessions/${sessionId}/groups/${groupId}/admin/promote`, body);
  }
  demoteParticipant(sessionId: string, groupId: string, body: any): Promise<any> {
    return this.post(`/sessions/${sessionId}/groups/${groupId}/admin/demote`, body);
  }
  changeGroupSubject(sessionId: string, groupId: string, body: any): Promise<any> {
    return this.put(`/sessions/${sessionId}/groups/${groupId}/subject`, body);
  }
  changeGroupDescription(sessionId: string, groupId: string, body: any): Promise<any> {
    return this.put(`/sessions/${sessionId}/groups/${groupId}/description`, body);
  }
  leaveGroup(sessionId: string, groupId: string): Promise<any> {
    return this.post(`/sessions/${sessionId}/groups/${groupId}/leave`);
  }
  getInviteCode(sessionId: string, groupId: string): Promise<any> {
    return this.get(`/sessions/${sessionId}/groups/${groupId}/invite-code`);
  }
  revokeInviteCode(sessionId: string, groupId: string): Promise<any> {
    return this.post(`/sessions/${sessionId}/groups/${groupId}/invite-code/revoke`);
  }

  // === LABELS ===
  listLabels(sessionId: string): Promise<any> {
    return this.get(`/sessions/${sessionId}/labels`);
  }
  getLabel(sessionId: string, labelId: string): Promise<any> {
    return this.get(`/sessions/${sessionId}/labels/${labelId}`);
  }
  getChatLabels(sessionId: string, chatId: string): Promise<any> {
    return this.get(`/sessions/${sessionId}/chats/${chatId}/labels`);
  }
  addLabelToChat(sessionId: string, chatId: string, body: any): Promise<any> {
    return this.post(`/sessions/${sessionId}/chats/${chatId}/labels`, body);
  }
  removeLabelFromChat(sessionId: string, chatId: string, labelId: string): Promise<any> {
    return this.delete(`/sessions/${sessionId}/chats/${chatId}/labels/${labelId}`);
  }

  // === CHANNELS ===
  listChannels(sessionId: string): Promise<any> {
    return this.get(`/sessions/${sessionId}/channels`);
  }
  getChannel(sessionId: string, channelId: string): Promise<any> {
    return this.get(`/sessions/${sessionId}/channels/${channelId}`);
  }
  unsubscribeChannel(sessionId: string, channelId: string): Promise<any> {
    return this.post(`/sessions/${sessionId}/channels/${channelId}/unsubscribe`);
  }
  getChannelMessages(sessionId: string, channelId: string, params?: any): Promise<any> {
    const qs = params ? '?' + new URLSearchParams(params).toString() : '';
    return this.get(`/sessions/${sessionId}/channels/${channelId}/messages${qs}`);
  }
  subscribeChannel(sessionId: string, body: any): Promise<any> {
    return this.post(`/sessions/${sessionId}/channels/subscribe`, body);
  }

  // === STATUS ===
  getAllStatus(sessionId: string): Promise<any> {
    return this.get(`/sessions/${sessionId}/status`);
  }
  getContactStatus(sessionId: string, contactId: string): Promise<any> {
    return this.get(`/sessions/${sessionId}/status/${contactId}`);
  }
  sendTextStatus(sessionId: string, body: any): Promise<any> {
    return this.post(`/sessions/${sessionId}/status/send-text`, body);
  }
  sendImageStatus(sessionId: string, body: any): Promise<any> {
    return this.post(`/sessions/${sessionId}/status/send-image`, body);
  }
  sendVideoStatus(sessionId: string, body: any): Promise<any> {
    return this.post(`/sessions/${sessionId}/status/send-video`, body);
  }
  deleteStatus(sessionId: string, statusId: string): Promise<any> {
    return this.delete(`/sessions/${sessionId}/status/${statusId}`);
  }

  // === CATALOG ===
  getCatalogInfo(sessionId: string): Promise<any> {
    return this.get(`/sessions/${sessionId}/catalog`);
  }
  listProducts(sessionId: string): Promise<any> {
    return this.get(`/sessions/${sessionId}/catalog/products`);
  }
  getProduct(sessionId: string, productId: string): Promise<any> {
    return this.get(`/sessions/${sessionId}/catalog/products/${productId}`);
  }

  // === TEMPLATES ===
  createTemplate(sessionId: string, body: any): Promise<any> {
    return this.post(`/sessions/${sessionId}/templates`, body);
  }
  listTemplates(sessionId: string): Promise<any> {
    return this.get(`/sessions/${sessionId}/templates`);
  }
  getTemplate(sessionId: string, id: string): Promise<any> {
    return this.get(`/sessions/${sessionId}/templates/${id}`);
  }
  updateTemplate(sessionId: string, id: string, body: any): Promise<any> {
    return this.put(`/sessions/${sessionId}/templates/${id}`, body);
  }
  deleteTemplate(sessionId: string, id: string): Promise<any> {
    return this.delete(`/sessions/${sessionId}/templates/${id}`);
  }

  // === PLUGINS ===
  listPlugins(): Promise<any> { return this.get('/plugins'); }
  installPlugin(body: any): Promise<any> { return this.post('/plugins', body); }
  installPluginFromUrl(body: any): Promise<any> { return this.post('/plugins/install-url', body); }
  getPluginCatalog(): Promise<any> { return this.get('/plugins/catalog'); }
  getPlugin(id: string): Promise<any> { return this.get(`/plugins/${id}`); }
  uninstallPlugin(id: string): Promise<any> { return this.delete(`/plugins/${id}`); }
  enablePlugin(id: string): Promise<any> { return this.post(`/plugins/${id}/enable`); }
  disablePlugin(id: string): Promise<any> { return this.post(`/plugins/${id}/disable`); }
  updatePluginConfig(id: string, body: any): Promise<any> {
    return this.put(`/plugins/${id}/config`, body);
  }
  getPluginConfigUI(id: string): Promise<any> { return this.get(`/plugins/${id}/config-ui`); }
  setPluginSessionConfig(id: string, sessionId: string, body: any): Promise<any> {
    return this.put(`/plugins/${id}/sessions/${sessionId}/config`, body);
  }
  setPluginSessions(id: string, body: any): Promise<any> {
    return this.put(`/plugins/${id}/sessions`, body);
  }
  updatePlugin(id: string): Promise<any> { return this.post(`/plugins/${id}/update`); }
  checkPluginHealth(id: string): Promise<any> { return this.get(`/plugins/${id}/health`); }

  // === INFRASTRUCTURE ===
  getInfraStatus(): Promise<any> { return this.get('/infra/status'); }
  getAvailableEngines(): Promise<any> { return this.get('/infra/engines'); }
  getCurrentEngine(): Promise<any> { return this.get('/infra/engines/current'); }
  getInfraConfig(): Promise<any> { return this.get('/infra/config'); }
  saveInfraConfig(body: any): Promise<any> { return this.put('/infra/config', body); }
  restartServer(): Promise<any> { return this.post('/infra/restart'); }
  getInfraHealth(): Promise<any> { return this.get('/infra/health'); }
  exportData(): Promise<any> { return this.get('/infra/export-data'); }
  importData(body: any): Promise<any> { return this.post('/infra/import-data', body); }
  getStorageFileCount(): Promise<any> { return this.get('/infra/storage/files/count'); }
  exportStorage(): Promise<any> { return this.get('/infra/storage/export'); }
  importStorage(body: any): Promise<any> { return this.post('/infra/storage/import', body); }

  // === STATISTICS ===
  getOverallStats(): Promise<any> { return this.get('/stats/overview'); }
  getMessageStats(): Promise<any> { return this.get('/stats/messages'); }
  getSessionStats(sessionId: string): Promise<any> { return this.get(`/stats/sessions/${sessionId}`); }

  // === AUTH & API KEYS ===
  createApiKey(body: any): Promise<any> { return this.post('/auth/api-keys', body); }
  listApiKeys(): Promise<any> { return this.get('/auth/api-keys'); }
  getApiKey(id: string): Promise<any> { return this.get(`/auth/api-keys/${id}`); }
  updateApiKey(id: string, body: any): Promise<any> { return this.put(`/auth/api-keys/${id}`, body); }
  deleteApiKey(id: string): Promise<any> { return this.delete(`/auth/api-keys/${id}`); }
  revokeApiKey(id: string): Promise<any> { return this.post(`/auth/api-keys/${id}/revoke`); }
  validateApiKey(key: string): Promise<any> { return this.post('/auth/validate', { key }); }

  // === AUDIT ===
  getAuditLogs(params?: any): Promise<any> {
    const qs = params ? '?' + new URLSearchParams(params).toString() : '';
    return this.get(`/audit/logs${qs}`);
  }

  // === HEALTH ===
  healthCheck(): Promise<any> { return this.get('/health'); }
  livenessProbe(): Promise<any> { return this.get('/health/live'); }
  readinessProbe(): Promise<any> { return this.get('/health/ready'); }

  // === SETTINGS ===
  getSettings(): Promise<any> { return this.get('/settings'); }
  updateSettings(body: any): Promise<any> { return this.put('/settings', body); }
}

export const openwa = new OpenWAClient();
