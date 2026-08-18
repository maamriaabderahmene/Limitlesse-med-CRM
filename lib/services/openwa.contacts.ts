import { openwa } from './openwa.client';

function normalizeForWA(phone: string): string {
  return phone.replace(/\D/g, '');
}

export const ContactService = {
  async checkWhatsApp(sessionId: string, number: string): Promise<{
    number: string;
    registered: boolean;
    jid?: string;
  }> {
    const cleanNumber = normalizeForWA(number);
    return openwa.get(`/sessions/${sessionId}/contacts/check/${cleanNumber}`);
  },

  async checkWhatsAppBatch(
    sessionId: string,
    numbers: string[]
  ): Promise<Array<{ number: string; registered: boolean; jid?: string }>> {
    const results = await Promise.allSettled(
      numbers.map((n) => this.checkWhatsApp(sessionId, n))
    );
    return results.map((result, i) =>
      result.status === 'fulfilled'
        ? result.value
        : { number: numbers[i], registered: false }
    );
  },

  async getProfilePicture(sessionId: string, contactId: string) {
    return openwa.get(`/sessions/${sessionId}/contacts/${contactId}/profile-picture`);
  },
};

export const ContactsService = {
  async list(sessionId: string, limit = 100, offset = 0) {
    return openwa.get(`/sessions/${sessionId}/contacts?limit=${limit}&offset=${offset}`);
  },
  async get(sessionId: string, contactId: string) {
    return openwa.get(`/sessions/${sessionId}/contacts/${contactId}`);
  },
  async check(sessionId: string, phoneNumber: string) {
    const sanitized = normalizeForWA(phoneNumber);
    return openwa.get(`/sessions/${sessionId}/contacts/check/${sanitized}`);
  },
  async getProfilePicture(sessionId: string, contactId: string, size: 'high' | 'low' = 'high') {
    return openwa.get(`/sessions/${sessionId}/contacts/${contactId}/profile-picture?size=${size}`);
  },
  async getPhoneNumber(sessionId: string, contactId: string) {
    return openwa.get(`/sessions/${sessionId}/contacts/${contactId}/phone`);
  },
  async block(sessionId: string, contactId: string) {
    return openwa.post(`/sessions/${sessionId}/contacts/${contactId}/block`);
  },
  async unblock(sessionId: string, contactId: string) {
    return openwa.delete(`/sessions/${sessionId}/contacts/${contactId}/block`);
  },
};
