import { openwa } from './openwa.client';

export type TextOptions = {
  quotedMessageId?: string;
  linkPreview?: boolean;
  mentions?: string[];
};

export type MediaOptions = {
  quotedMessageId?: string;
  mentions?: string[];
  sendAsSticker?: boolean;
  sendAsDocument?: boolean;
  mimeType?: string;
  width?: number;
  height?: number;
  parsePreview?: boolean;
};

function normalize(chatId: string): string {
  const clean = chatId.replace(/\s/g, '');
  if (clean.includes('@')) return clean;
  const digits = clean.replace(/\D/g, '');
  return digits ? `${digits}@c.us` : clean;
}

export const MessageService = {
  async list(sessionId: string, limit = 100, offset = 0) {
    const qs = `?limit=${limit}&offset=${offset}`;
    return openwa.get(`/sessions/${sessionId}/messages${qs}`);
  },

  async getChatHistory(sessionId: string, chatId: string, params?: { limit?: number; offset?: number }) {
    const qs = params ? '?' + new URLSearchParams(Object.entries(params).map(([k, v]) => [k, String(v)]).reduce((a, [k, v]) => ({ ...a, [k]: v }), {} as Record<string, string>)).toString() : '';
    return openwa.get(`/sessions/${sessionId}/messages/${encodeURIComponent(chatId)}${qs}`);
  },

  async getMessageReactions(sessionId: string, chatId: string, msgId: string) {
    return openwa.get(`/sessions/${sessionId}/messages/${encodeURIComponent(chatId)}/${msgId}/reactions`);
  },

  async sendText(sessionId: string, to: string, text: string, options?: TextOptions) {
    return openwa.post(`/sessions/${sessionId}/messages/send-text`, {
      chatId: normalize(to),
      text,
      ...(options?.mentions ? { mentions: options.mentions } : {}),
    });
  },

  async sendTemplate(sessionId: string, to: string, templateName: string, vars: Record<string, string>) {
    return openwa.post(`/sessions/${sessionId}/messages/send-template`, {
      chatId: normalize(to),
      templateName,
      ...(vars ? { vars } : {}),
    });
  },

  async sendImage(sessionId: string, to: string, mediaUrl: string, caption?: string, options?: MediaOptions) {
    return openwa.post(`/sessions/${sessionId}/messages/send-image`, {
      chatId: normalize(to),
      url: mediaUrl,
      ...(caption ? { caption } : {}),
      ...(options?.mimeType ? { mimetype: options.mimeType } : {}),
      ...(options?.mentions ? { mentions: options.mentions } : {}),
    });
  },

  async sendVideo(sessionId: string, to: string, mediaUrl: string, caption?: string, options?: MediaOptions) {
    return openwa.post(`/sessions/${sessionId}/messages/send-video`, {
      chatId: normalize(to),
      url: mediaUrl,
      ...(caption ? { caption } : {}),
      ...(options?.mimeType ? { mimetype: options.mimeType } : {}),
      ...(options?.mentions ? { mentions: options.mentions } : {}),
    });
  },

  async sendAudio(sessionId: string, to: string, mediaUrl: string, ptt = true, options?: MediaOptions) {
    return openwa.post(`/sessions/${sessionId}/messages/send-audio`, {
      chatId: normalize(to),
      url: mediaUrl,
      ptt,
      ...(options?.mentions ? { mentions: options.mentions } : {}),
    });
  },

  async sendDocument(sessionId: string, to: string, mediaUrl: string, filename: string, caption?: string, options?: MediaOptions) {
    return openwa.post(`/sessions/${sessionId}/messages/send-document`, {
      chatId: normalize(to),
      url: mediaUrl,
      filename,
      ...(caption ? { caption } : {}),
      ...(options?.mimeType ? { mimetype: options.mimeType } : {}),
      ...(options?.mentions ? { mentions: options.mentions } : {}),
    });
  },

  async sendLocation(sessionId: string, to: string, lat: number, lng: number, address?: string, options?: { description?: string }) {
    return openwa.post(`/sessions/${sessionId}/messages/send-location`, {
      chatId: normalize(to),
      latitude: lat,
      longitude: lng,
      ...(address ? { address } : {}),
      ...(options?.description ? { description: options.description } : {}),
    });
  },

  async sendContact(sessionId: string, to: string, contactId: string) {
    return openwa.post(`/sessions/${sessionId}/messages/send-contact`, {
      chatId: normalize(to),
      contactName: contactId,
      contactNumber: contactId.replace(/\D/g, ''),
    });
  },

  async sendSticker(sessionId: string, to: string, mediaUrl: string) {
    return openwa.post(`/sessions/${sessionId}/messages/send-sticker`, {
      chatId: normalize(to),
      url: mediaUrl,
    });
  },

  async sendProduct(sessionId: string, to: string, productId: string, catalogId?: string) {
    return openwa.post(`/sessions/${sessionId}/messages/send-product`, {
      chatId: normalize(to),
      productId,
      ...(catalogId ? { catalogId } : {}),
    });
  },

  async sendCatalog(sessionId: string, to: string, catalogId?: string, productSections?: Array<{ title: string; productIds: string[] }>) {
    return openwa.post(`/sessions/${sessionId}/messages/send-catalog`, {
      chatId: normalize(to),
      ...(catalogId ? { catalogId } : {}),
      ...(productSections ? { productSections } : {}),
    });
  },

  async reply(sessionId: string, to: string, messageId: string, text: string) {
    return openwa.post(`/sessions/${sessionId}/messages/reply`, {
      chatId: normalize(to),
      messageId,
      text,
    });
  },

  async forward(sessionId: string, fromChatId: string, toChatId: string, messageId: string) {
    return openwa.post(`/sessions/${sessionId}/messages/forward`, {
      fromChatId: normalize(fromChatId),
      toChatId: normalize(toChatId),
      messageId,
    });
  },

  async react(sessionId: string, chatId: string, messageId: string, emoji: string) {
    return openwa.post(`/sessions/${sessionId}/messages/react`, {
      chatId: normalize(chatId),
      messageId,
      emoji,
    });
  },

  async deleteMessage(sessionId: string, chatId: string, messageId: string, everyone = false) {
    return openwa.post(`/sessions/${sessionId}/messages/delete`, {
      chatId: normalize(chatId),
      messageId,
      forEveryone: everyone,
    });
  },

  async sendBulk(
    sessionId: string,
    messages: Array<{
      chatId: string;
      type: 'text' | 'image' | 'video' | 'audio' | 'document';
      content: Record<string, unknown>;
    }>,
    options?: {
      delayBetweenMessages?: number;
      randomizeDelay?: boolean;
      stopOnError?: boolean;
    }
  ) {
    return openwa.post(`/sessions/${sessionId}/messages/send-bulk`, {
      messages: messages.map((m) => ({
        ...m,
        chatId: normalize(m.chatId),
      })),
      options: {
        delayBetweenMessages: 2000,
        randomizeDelay: true,
        stopOnError: false,
        ...options,
      },
    });
  },

  async getBatchStatus(sessionId: string, batchId: string) {
    return openwa.get(`/sessions/${sessionId}/messages/batch/${batchId}`);
  },

  async cancelBatch(sessionId: string, batchId: string) {
    return openwa.post(`/sessions/${sessionId}/messages/batch/${batchId}/cancel`);
  },
};
