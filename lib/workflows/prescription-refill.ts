import connectDB from '@/lib/db';
import { MessageService } from '@/lib/services/openwa.messages';
import AgentWhatsAppSession from '@/models/AgentWhatsAppSession';
import { createAuditLog } from '@/lib/audit';
import { AuditAction, TargetType } from '@/types';

export async function handlePrescriptionRefill(patient: { name: string; phone: string }, pdfUrl: string) {
  try {
    await connectDB();

    const session = await AgentWhatsAppSession.findOne({ status: 'connected' }).sort({ lastActiveAt: -1 }).lean();
    if (!session) throw new Error('No active WhatsApp session available');

    const sessionId = session.openwaSessionId;

    const result = await MessageService.sendDocument(
      sessionId,
      patient.phone,
      pdfUrl,
      `prescription-${patient.name.replace(/\s+/g, '-').toLowerCase()}.pdf`,
      `Your prescription refill, ${patient.name}`
    );

    const openwaMessageId = (result as { messageId?: string })?.messageId || '';

    await createAuditLog({
      actorId: 'system',
      action: AuditAction.WHATSAPP_MESSAGE_SEND,
      targetType: TargetType.WHATSAPP_MESSAGE,
      targetId: openwaMessageId || 'unknown',
      payload: {
        patient: patient.name,
        phone: patient.phone,
        documentUrl: pdfUrl,
        type: 'prescription-refill',
      },
    });

    return { success: true, messageId: openwaMessageId };
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unknown error';
    console.error('[prescription-refill] Error:', err);

    await createAuditLog({
      actorId: 'system',
      action: AuditAction.WHATSAPP_MESSAGE_SEND,
      targetType: TargetType.CLIENT,
      targetId: patient.name,
      payload: { phone: patient.phone, error: message, type: 'prescription-refill' },
    }).catch(() => {});

    throw err;
  }
}
