import connectDB from '@/lib/db';
import { ContactService } from '@/lib/services/openwa.contacts';
import { MessageService } from '@/lib/services/openwa.messages';
import WhatsAppBroadcast from '@/models/WhatsAppBroadcast';
import WhatsAppMessageLog from '@/models/WhatsAppMessageLog';
import { createAuditLog } from '@/lib/audit';
import { AuditAction, TargetType, WhatsAppMessageStatus } from '@/types';
import mongoose from 'mongoose';

export async function handleBulkCampaign(
  sessionId: string,
  recipients: Array<{ phone: string; vars: Record<string, string> }>,
  templateName: string
) {
  try {
    await connectDB();

    const validationResults = await ContactService.checkWhatsAppBatch(
      sessionId,
      recipients.map((r) => r.phone)
    );

    const valid: typeof recipients = [];
    const invalid: string[] = [];

    for (let i = 0; i < recipients.length; i++) {
      if (validationResults[i]?.registered) {
        valid.push(recipients[i]);
      } else {
        invalid.push(recipients[i].phone);
      }
    }

    if (valid.length === 0) {
      return { success: false, reason: 'no_valid_numbers', valid: [], invalid, batchId: null };
    }

    const bulkMessages = valid.map((r) => ({
      chatId: r.phone,
      type: 'text' as const,
      content: { templateName, vars: r.vars },
    }));

    const bulkResult = await MessageService.sendBulk(sessionId, bulkMessages, {
      delayBetweenMessages: 2000,
      randomizeDelay: true,
      stopOnError: false,
    });

    const batchId = (bulkResult as { batchId?: string })?.batchId || '';

    const broadcast = await WhatsAppBroadcast.create({
      sessionId: new mongoose.Types.ObjectId(sessionId),
      batchId,
      totalMessages: valid.length,
      sent: 0,
      failed: 0,
      options: { templateName, recipientCount: valid.length, invalidCount: invalid.length },
      status: 'PROCESSING',
      startedAt: new Date(),
      senderId: new mongoose.Types.ObjectId('000000000000000000000000'),
    });

    for (const r of valid) {
      await WhatsAppMessageLog.create({
        agentId: broadcast._id,
        sessionId,
        recipientType: 'bulk',
        recipientId: r.phone,
        recipientPhone: r.phone,
        templateName,
        templateId: null,
        messageBody: `Bulk campaign template: ${templateName}`,
        status: WhatsAppMessageStatus.PENDING,
        batchId,
      }).catch(() => {});
    }

    await createAuditLog({
      actorId: 'system',
      action: AuditAction.WHATSAPP_MESSAGE_SEND,
      targetType: TargetType.WHATSAPP_MESSAGE,
      targetId: batchId || 'unknown',
      payload: {
        templateName,
        validCount: valid.length,
        invalidCount: invalid.length,
        type: 'bulk-campaign',
      },
    });

    return { success: true, batchId, valid: valid.map((r) => r.phone), invalid };
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unknown error';
    console.error('[bulk-campaign] Error:', err);
    throw new Error(`Bulk campaign failed: ${message}`);
  }
}
