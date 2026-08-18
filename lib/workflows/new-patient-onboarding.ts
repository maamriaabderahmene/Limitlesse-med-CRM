import connectDB from '@/lib/db';
import { ContactService } from '@/lib/services/openwa.contacts';
import { MessageService } from '@/lib/services/openwa.messages';
import AgentWhatsAppSession from '@/models/AgentWhatsAppSession';
import WhatsAppContact from '@/models/WhatsAppContact';
import { AgentSessionService } from '@/lib/services/agent.session.service';
import { createAuditLog } from '@/lib/audit';
import { AuditAction, TargetType, WhatsAppMessageStatus } from '@/types';

export async function handleNewPatientOnboarding(customer: { name: string; phone: string; id: string }) {
  try {
    await connectDB();

    const session = await AgentWhatsAppSession.findOne({ status: 'connected' }).sort({ lastActiveAt: -1 }).lean();
    if (!session) throw new Error('No active WhatsApp session available');

    const sessionId = session.openwaSessionId;
    const dbSessionId = session._id.toString();

    const result = await ContactService.checkWhatsApp(sessionId, customer.phone);
    if (!result.registered) {
      await createAuditLog({
        actorId: 'system',
        action: AuditAction.WHATSAPP_MESSAGE_SEND,
        targetType: TargetType.CLIENT,
        targetId: customer.id,
        payload: { phone: customer.phone, error: 'Number not registered on WhatsApp', step: 'onboarding-check' },
      });
      return { success: false, reason: 'not_on_whatsapp' };
    }

    const existing = await WhatsAppContact.findOne({ phone: customer.phone });
    if (!existing) {
      await WhatsAppContact.create({
        openwaId: result.jid || `${customer.phone}@c.us`,
        phone: customer.phone,
        pushName: customer.name,
        profilePicUrl: null,
        sessionId: dbSessionId,
        customerId: customer.id,
      });
    }

    const templateResult = await MessageService.sendTemplate(sessionId, customer.phone, 'welcome', {
      customer_name: customer.name,
    });

    await AgentSessionService.logMessage({
      agentId: 'system',
      sessionId,
      recipientType: 'client',
      recipientId: customer.id,
      recipientPhone: customer.phone,
      templateName: 'welcome',
      templateId: null,
      messageBody: 'Template: welcome',
      status: WhatsAppMessageStatus.SENT,
      openwaMessageId: (templateResult as { messageId?: string })?.messageId,
    });

    await createAuditLog({
      actorId: 'system',
      action: AuditAction.WHATSAPP_MESSAGE_SEND,
      targetType: TargetType.CLIENT,
      targetId: customer.id,
      payload: { phone: customer.phone, template: 'welcome', step: 'onboarding' },
    });

    return { success: true, jid: result.jid };
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unknown error';
    console.error('[new-patient-onboarding] Error:', err);
    await createAuditLog({
      actorId: 'system',
      action: AuditAction.WHATSAPP_MESSAGE_SEND,
      targetType: TargetType.CLIENT,
      targetId: customer.id,
      payload: { phone: customer.phone, error: message, step: 'onboarding' },
    }).catch(() => {});
    throw err;
  }
}
