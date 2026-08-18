import { NextRequest } from 'next/server';
import WhatsAppContact from '@/models/WhatsAppContact';
import AgentWhatsAppSession from '@/models/AgentWhatsAppSession';
import { requireAuth } from '@/lib/utils/roleGuard';
import { successResponse, errorResponse } from '@/lib/utils/apiResponse';
import { openwa } from '@/lib/whatsapp/client';

export async function GET(req: NextRequest, { params }: { params: { contactId: string } }) {
  const { error, user } = await requireAuth();
  if (error) return error;

  try {
    const { contactId } = params;

    const contact = await WhatsAppContact.findById(contactId).lean();
    if (!contact) return errorResponse('NOT_FOUND', 'Contact not found', 404);

    const agentSession = await AgentWhatsAppSession.findOne({ agentId: user!.id }).lean();
    if (!agentSession || agentSession.status !== 'connected') {
      return errorResponse('NO_SESSION', 'WhatsApp session not connected', 400);
    }

    const contactIdStr = contact.openwaId || contact.phone;
    const result = await openwa.getProfilePicture(agentSession.openwaSessionId, contactIdStr);

    if (result && result.profilePicUrl) {
      await WhatsAppContact.findByIdAndUpdate(contactId, {
        $set: { profilePicUrl: result.profilePicUrl },
      });
    }

    return successResponse(result);
  } catch {
    return errorResponse('INTERNAL', 'Failed to get profile picture', 500);
  }
}
