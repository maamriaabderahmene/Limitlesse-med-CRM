import connectDB from '@/lib/db';
import WhatsAppConversation from '@/models/WhatsAppConversation';
import { createAuditLog } from '@/lib/audit';
import AgentWhatsAppSession from '@/models/AgentWhatsAppSession';
import { AuditAction, TargetType } from '@/types';
import mongoose from 'mongoose';
import { sendAutoReply, isWithinBusinessHours } from './auto-reply';

function normalizePhoneNumber(chatId: string): string {
  const stripped = chatId.replace(/@(c\.us|lid|g\.us|b\.us)$/i, '');
  return stripped;
}

export async function routeInboundMessage(sessionId: string, chatId: string, body: string) {
  try {
    await connectDB();
    let resolvedChatId = chatId;
    let realPhone: string | null = null;

    const lookupPhone = normalizePhoneNumber(chatId);
    realPhone = lookupPhone;
    resolvedChatId = lookupPhone;

    const customer = await findCustomerByPhone(lookupPhone);

    if (!customer && !isWithinBusinessHours()) {
      try {
        await sendAutoReply(sessionId, resolvedChatId, 'after_hours');
      } catch (replyErr) {
        console.warn('[inbound-routing] After-hours auto-reply failed:', replyErr);
      }
    }

    const session = await AgentWhatsAppSession.findOne({ openwaSessionId: sessionId }).lean();

    if (session) {
      const dbSessionId = session._id.toString();

      let conversation = await WhatsAppConversation.findOne({
        sessionId: dbSessionId,
        chatId,
      });

      if (!conversation) {
        conversation = await WhatsAppConversation.create({
          sessionId: dbSessionId,
          chatId,
          name: customer?.fullName || chatId.split('@')[0] || 'Unknown',
          pushName: null,
          status: 'active',
          lastActivityAt: new Date(),
        });
      }

      if (customer && customer.assignedTo) {
        await createAuditLog({
          actorId: 'system',
          action: AuditAction.WHATSAPP_MESSAGE_SEND,
          targetType: TargetType.WHATSAPP_CONVERSATION,
          targetId: conversation._id.toString(),
          payload: {
            sessionId,
            chatId,
            resolvedPhone: realPhone,
            customerId: customer._id,
            assignedTo: customer.assignedTo,
            body: body.substring(0, 200),
            action: 'route_to_assigned',
          },
        });
      } else {
        await createAuditLog({
          actorId: 'system',
          action: AuditAction.WHATSAPP_MESSAGE_SEND,
          targetType: TargetType.WHATSAPP_CONVERSATION,
          targetId: conversation._id.toString(),
          payload: {
            sessionId,
            chatId,
            resolvedPhone: realPhone,
            customerId: customer?._id || null,
            body: body.substring(0, 200),
            action: 'route_to_default_queue',
          },
        });
      }
    }

    return {
      success: true,
      resolvedChatId,
      realPhone,
      customerFound: !!customer,
      customerId: customer?._id || null,
      assignedTo: customer?.assignedTo || null,
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unknown error';
    console.error('[inbound-routing] Error:', err);
    throw new Error(`Inbound routing failed: ${message}`);
  }
}

async function findCustomerByPhone(
  phone: string
): Promise<{ _id: string; fullName: string; assignedTo: string | null } | null> {
  try {
    const digits = phone.replace(/\D/g, '');
    const Client = (await import('@/models/Client')).default || mongoose.models.Client;
    const doc = await Client.findOne({
      phoneNumbers: { $regex: digits.substring(digits.length - 9) },
    })
      .select('_id fullName assignedTo')
      .lean();
    if (!doc) return null;
    return {
      _id: doc._id.toString(),
      fullName: doc.fullName,
      assignedTo: doc.assignedTo ? doc.assignedTo.toString() : null,
    };
  } catch {
    return null;
  }
}
