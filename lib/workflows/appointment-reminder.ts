import connectDB from '@/lib/db';
import { MessageService } from '@/lib/services/openwa.messages';
import AgentWhatsAppSession from '@/models/AgentWhatsAppSession';
import WhatsAppMessageLog from '@/models/WhatsAppMessageLog';
import { createAuditLog } from '@/lib/audit';
import { AuditAction, TargetType, WhatsAppMessageStatus } from '@/types';

export async function handleAppointmentReminder(appointment: {
  patient: { name: string; phone: string };
  time: string;
  date: string;
}) {
  try {
    await connectDB();

    const session = await AgentWhatsAppSession.findOne({ status: 'connected' }).sort({ lastActiveAt: -1 }).lean();
    if (!session) throw new Error('No active WhatsApp session available');

    const sessionId = session.openwaSessionId;

    const result = await MessageService.sendTemplate(sessionId, appointment.patient.phone, 'appointment-reminder', {
      patient_name: appointment.patient.name,
      appointment_date: appointment.date,
      appointment_time: appointment.time,
    });

    const openwaMessageId = (result as { messageId?: string })?.messageId || '';

    await WhatsAppMessageLog.create({
      agentId: session._id,
      sessionId,
      recipientType: 'client',
      recipientId: appointment.patient.name,
      recipientPhone: appointment.patient.phone,
      templateName: 'appointment-reminder',
      templateId: null,
      messageBody: `Reminder for ${appointment.patient.name} on ${appointment.date} at ${appointment.time}`,
      status: WhatsAppMessageStatus.SENT,
      openwaMessageId: openwaMessageId || null,
      sentAt: new Date(),
    });

    await createAuditLog({
      actorId: 'system',
      action: AuditAction.WHATSAPP_MESSAGE_SEND,
      targetType: TargetType.WHATSAPP_MESSAGE,
      targetId: openwaMessageId || 'unknown',
      payload: {
        patient: appointment.patient.name,
        phone: appointment.patient.phone,
        date: appointment.date,
        time: appointment.time,
        template: 'appointment-reminder',
      },
    });

    return { success: true, messageId: openwaMessageId };
  } catch (err) {
    console.error('[appointment-reminder] Error:', err);
    throw err;
  }
}
