import { ContactService } from '@/lib/services/openwa.contacts';

export async function verifyNumbersBeforeCampaign(sessionId: string, phoneNumbers: string[]) {
  try {
    const results = await ContactService.checkWhatsAppBatch(sessionId, phoneNumbers);

    const valid: string[] = [];
    const invalid: string[] = [];

    for (const r of results) {
      if (r.registered) {
        valid.push(r.number);
      } else {
        invalid.push(r.number);
      }
    }

    return { valid, invalid };
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unknown error';
    console.error('[number-verification] Error:', err);
    throw new Error(`Number verification failed: ${message}`);
  }
}
