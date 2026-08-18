import { NextRequest } from 'next/server';
import connectDB from '@/lib/db';
import WhatsAppContact from '@/models/WhatsAppContact';
import AgentWhatsAppSession from '@/models/AgentWhatsAppSession';
import { requireAuth } from '@/lib/utils/roleGuard';
import { successResponse, errorResponse } from '@/lib/utils/apiResponse';
import { openwa } from '@/lib/whatsapp/client';

export async function GET(req: NextRequest, { params }: { params: { contactId: string } }) {
  const { error, user } = await requireAuth();
  if (error) return error;

  try {
    await connectDB();
    const { contactId } = params;

    const localContact = await WhatsAppContact.findById(contactId).lean();
    if (!localContact) return errorResponse('NOT_FOUND', 'Contact not found', 404);

    const agentSession = await AgentWhatsAppSession.findOne({ agentId: user!.id }).lean();
    if (agentSession) {
      try {
        const remoteContact = await openwa.getContact(agentSession.openwaSessionId, localContact.openwaId || localContact.phone);
        if (remoteContact) {
          await WhatsAppContact.findByIdAndUpdate(contactId, {
            $set: {
              pushName: remoteContact.pushName || remoteContact.name || localContact.pushName,
              profilePicUrl: remoteContact.profilePicUrl || remoteContact.profilePicture || localContact.profilePicUrl,
              isBusiness: remoteContact.isBusiness ?? localContact.isBusiness,
              lastSeen: remoteContact.lastSeen ? new Date(remoteContact.lastSeen) : localContact.lastSeen,
            },
          });
        }
      } catch {
        console.warn('[Contacts] OpenWA fetch failed, returning local data');
      }
    }

    const updated = await WhatsAppContact.findById(contactId).lean();
    return successResponse(updated);
  } catch {
    return errorResponse('INTERNAL', 'Failed to get contact', 500);
  }
}
