import { openwa } from '@/lib/whatsapp/client';

export interface WebhookConfig {
  url: string;
  events: string[];
  secret?: string;
  retries?: number;
  customHeaders?: Record<string, string>;
  allowedIps?: string[];
}

export const WebhooksService = {
  async create(sessionId: string, config: WebhookConfig) {
    return openwa.createWebhook(sessionId, config);
  },
  async list(sessionId: string) {
    return openwa.listWebhooks(sessionId);
  },
  async get(sessionId: string, webhookId: string) {
    return openwa.getWebhook(sessionId, webhookId);
  },
  async update(sessionId: string, webhookId: string, config: Partial<WebhookConfig>) {
    return openwa.updateWebhook(sessionId, webhookId, config);
  },
  async delete(sessionId: string, webhookId: string) {
    return openwa.deleteWebhook(sessionId, webhookId);
  },
  async test(sessionId: string, webhookId: string) {
    return openwa.testWebhook(sessionId, webhookId);
  },
  async getDeliveryFailures(params?: Record<string, unknown>) {
    return openwa.getDeliveryFailures(params);
  },
  async listGlobal(params?: Record<string, unknown>) {
    return openwa.listAllWebhooks(params);
  },
};
