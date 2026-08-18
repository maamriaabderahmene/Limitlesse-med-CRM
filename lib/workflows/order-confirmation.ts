import connectDB from '@/lib/db';
import { MessageService } from '@/lib/services/openwa.messages';
import AgentWhatsAppSession from '@/models/AgentWhatsAppSession';
import WhatsAppMessageLog from '@/models/WhatsAppMessageLog';
import { createAuditLog } from '@/lib/audit';
import { AuditAction, TargetType, WhatsAppMessageStatus } from '@/types';

export async function handleOrderConfirmation(order: {
  customer: { name: string; phone: string };
  orderId: string;
  total: number;
}) {
  try {
    await connectDB();

    const session = await AgentWhatsAppSession.findOne({ status: 'connected' }).sort({ lastActiveAt: -1 }).lean();
    if (!session) throw new Error('No active WhatsApp session available');

    const sessionId = session.openwaSessionId;

    const result = await MessageService.sendTemplate(sessionId, order.customer.phone, 'order-confirmation', {
      customer_name: order.customer.name,
      order_id: order.orderId,
      total: order.total.toFixed(2),
    });

    const openwaMessageId = (result as { messageId?: string })?.messageId || '';

    await WhatsAppMessageLog.create({
      agentId: session._id,
      sessionId,
      recipientType: 'client',
      recipientId: order.orderId,
      recipientPhone: order.customer.phone,
      templateName: 'order-confirmation',
      templateId: null,
      messageBody: `Order ${order.orderId} confirmation sent to ${order.customer.name}`,
      status: WhatsAppMessageStatus.SENT,
      openwaMessageId: openwaMessageId || null,
      sentAt: new Date(),
    });

    await createAuditLog({
      actorId: 'system',
      action: AuditAction.WHATSAPP_MESSAGE_SEND,
      targetType: TargetType.WHATSAPP_MESSAGE,
      targetId: openwaMessageId || order.orderId,
      payload: {
        customer: order.customer.name,
        phone: order.customer.phone,
        orderId: order.orderId,
        total: order.total,
        template: 'order-confirmation',
      },
    });

    return { success: true, messageId: openwaMessageId };
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unknown error';
    console.error('[order-confirmation] Error:', err);

    await WhatsAppMessageLog.create({
      agentId: '000000000000000000000000',
      sessionId: '',
      recipientType: 'client',
      recipientId: order.orderId,
      recipientPhone: order.customer.phone,
      templateName: 'order-confirmation',
      templateId: null,
      messageBody: `FAILED: ${message}`,
      status: WhatsAppMessageStatus.FAILED,
      errorMessage: message,
    }).catch(() => {});

    throw err;
  }
}
