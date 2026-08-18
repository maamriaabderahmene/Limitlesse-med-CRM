import { openwa } from '@/lib/services/openwa.client';
import { createAuditLog } from '@/lib/audit';
import { AuditAction, TargetType } from '@/types';

export async function sendPromoStatus(sessionId: string, imageUrl: string, caption: string) {
  try {
    const result = await openwa.post(`/sessions/${sessionId}/status/send-image`, {
      url: imageUrl,
      caption,
    });

    const statusId = (result as { id?: string })?.id || '';

    await createAuditLog({
      actorId: 'system',
      action: AuditAction.WHATSAPP_MESSAGE_SEND,
      targetType: TargetType.WHATSAPP_MESSAGE,
      targetId: statusId || 'unknown',
      payload: {
        type: 'status-promo',
        imageUrl,
        caption,
      },
    });

    return { success: true, statusId };
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unknown error';
    console.error('[status-marketing] Error:', err);
    throw new Error(`Failed to send promo status: ${message}`);
  }
}
