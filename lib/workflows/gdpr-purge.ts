import connectDB from '@/lib/db';
import { openwa } from '@/lib/services/openwa.client';
import WhatsAppMessage from '@/models/WhatsAppMessage';
import WhatsAppConversation from '@/models/WhatsAppConversation';
import WhatsAppContact from '@/models/WhatsAppContact';
import { createAuditLog } from '@/lib/audit';
import AgentWhatsAppSession from '@/models/AgentWhatsAppSession';
import { AuditAction, TargetType } from '@/types';

export async function handleGDPRPurge(sessionId: string, chatId: string, customerId: string) {
  try {
    await connectDB();

    try {
      await openwa.post(`/sessions/${sessionId}/chats/${chatId}/delete`);
    } catch (deleteErr) {
      console.warn('[gdpr-purge] Chat deletion on OpenWA failed, continuing:', deleteErr);
    }

    const session = await AgentWhatsAppSession.findOne({ openwaSessionId: sessionId }).lean();
    if (session) {
      const dbSessionId = session._id.toString();

      await WhatsAppMessage.deleteMany({ sessionId: dbSessionId, chatId });

      await WhatsAppConversation.findOneAndDelete({
        sessionId: dbSessionId,
        chatId,
      });

      await WhatsAppContact.deleteMany({
        sessionId: dbSessionId,
        $or: [{ openwaId: chatId }, { phone: { $regex: chatId.replace(/@.+$/, ''), $options: 'i' } }],
      });
    }

    await createAuditLog({
      actorId: 'system',
      action: AuditAction.WHATSAPP_SESSION_DELETE,
      targetType: TargetType.WHATSAPP_CONVERSATION,
      targetId: customerId,
      payload: {
        sessionId,
        chatId,
        type: 'gdpr-purge',
        deletedMessages: true,
        deletedConversation: true,
        deletedContact: true,
      },
    });

    return { success: true };
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unknown error';
    console.error('[gdpr-purge] Error:', err);

    await createAuditLog({
      actorId: 'system',
      action: AuditAction.WHATSAPP_SESSION_DELETE,
      targetType: TargetType.WHATSAPP_CONVERSATION,
      targetId: customerId,
      payload: { sessionId, chatId, type: 'gdpr-purge', error: message },
    }).catch(() => {});

    throw new Error(`GDPR purge failed: ${message}`);
  }
}
