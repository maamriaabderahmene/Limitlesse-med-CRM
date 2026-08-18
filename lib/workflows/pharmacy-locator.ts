import { openwa } from '@/lib/services/openwa.client';

export async function handlePharmacyLocator(
  sessionId: string,
  chatId: string,
  branch: { name: string; lat: number; lng: number; address: string }
) {
  try {
    const locationResult = await openwa.post(`/sessions/${sessionId}/messages/send-location`, {
      chatId,
      latitude: branch.lat,
      longitude: branch.lng,
      address: branch.address,
      name: branch.name,
    });

    const textResult = await openwa.post(`/sessions/${sessionId}/messages/send-text`, {
      chatId,
      text: `📍 ${branch.name}\n${branch.address}`,
    });

    return {
      success: true,
      locationMessageId: (locationResult as { messageId?: string })?.messageId,
      textMessageId: (textResult as { messageId?: string })?.messageId,
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unknown error';
    console.error('[pharmacy-locator] Error:', err);
    throw new Error(`Failed to send location: ${message}`);
  }
}
