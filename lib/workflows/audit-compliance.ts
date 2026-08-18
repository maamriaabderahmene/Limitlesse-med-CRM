import connectDB from '@/lib/db';
import WhatsAppMessageLog from '@/models/WhatsAppMessageLog';
import { MessageService } from '@/lib/services/openwa.messages';
import { createAuditLog } from '@/lib/audit';
import AgentWhatsAppSession from '@/models/AgentWhatsAppSession';
import { AuditAction, TargetType, WhatsAppMessageStatus } from '@/types';

export async function resendFailedMessage(failedMessageId: string) {
  try {
    await connectDB();

    const failedLog = await WhatsAppMessageLog.findById(failedMessageId).lean();
    if (!failedLog) throw new Error(`Failed message log not found: ${failedMessageId}`);

    const session = await AgentWhatsAppSession.findOne({ openwaSessionId: failedLog.sessionId }).lean();
    if (!session) throw new Error(`Session not found for sessionId: ${failedLog.sessionId}`);

    const sessionId = failedLog.sessionId;
    let result: { messageId?: string };

    if (failedLog.templateName) {
      result = (await MessageService.sendTemplate(
        sessionId,
        failedLog.recipientPhone,
        failedLog.templateName,
        {}
      )) as { messageId?: string };
    } else {
      result = (await MessageService.sendText(
        sessionId,
        failedLog.recipientPhone,
        failedLog.messageBody
      )) as { messageId?: string };
    }

    const newMessageId = result?.messageId || '';

    await WhatsAppMessageLog.create({
      agentId: failedLog.agentId,
      sessionId: failedLog.sessionId,
      recipientType: failedLog.recipientType,
      recipientId: failedLog.recipientId,
      recipientPhone: failedLog.recipientPhone,
      templateName: failedLog.templateName,
      templateId: failedLog.templateId,
      messageBody: failedLog.messageBody,
      status: WhatsAppMessageStatus.SENT,
      openwaMessageId: newMessageId || null,
      sentAt: new Date(),
    });

    await WhatsAppMessageLog.updateOne(
      { _id: failedMessageId },
      { $set: { errorMessage: `Resent as ${newMessageId}` } }
    );

    await createAuditLog({
      actorId: 'system',
      action: AuditAction.WHATSAPP_MESSAGE_SEND,
      targetType: TargetType.WHATSAPP_MESSAGE,
      targetId: newMessageId || failedMessageId,
      payload: {
        originalFailedId: failedMessageId,
        originalStatus: failedLog.status,
        resentMessageId: newMessageId,
        type: 'resend',
      },
    });

    return { success: true, newMessageId };
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unknown error';
    console.error('[audit-compliance] Error:', err);
    throw new Error(`Resend failed: ${message}`);
  }
}
