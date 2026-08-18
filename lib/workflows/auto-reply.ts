import { MessageService } from '@/lib/services/openwa.messages';
import { createAuditLog } from '@/lib/audit';
import { AuditAction, TargetType } from '@/types';

const AUTO_REPLIES: Record<string, string> = {
  after_hours:
    "Thanks for your message! Our support team is currently offline. We'll get back to you during business hours (Mon–Fri, 09:00–18:00).",
  welcome: 'Welcome! How can we help you today?',
  unavailable: 'We are currently unavailable. Please leave a message and we will respond shortly.',
};

export type AutoReplyKind = keyof typeof AUTO_REPLIES;

export async function sendAutoReply(sessionId: string, chatId: string, kind: AutoReplyKind = 'after_hours') {
  try {
    const text = AUTO_REPLIES[kind] ?? AUTO_REPLIES.after_hours;

    const result = await MessageService.sendText(sessionId, chatId, text);
    const messageId = (result as { messageId?: string })?.messageId || '';

    await createAuditLog({
      actorId: 'system',
      action: AuditAction.WHATSAPP_MESSAGE_SEND,
      targetType: TargetType.WHATSAPP_MESSAGE,
      targetId: messageId || 'auto-reply',
      payload: { kind, chatId, type: 'auto-reply' },
    });

    return { success: true, kind, messageId };
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unknown error';
    console.error('[auto-reply] Error:', err);
    throw new Error(`Auto-reply failed: ${message}`);
  }
}

export function isWithinBusinessHours(date = new Date()): boolean {
  const day = date.getDay();
  const hour = date.getHours();
  if (day === 0 || day === 6) return false;
  return hour >= 9 && hour < 18;
}
