import { NextRequest } from 'next/server';
import connectDB from '@/lib/db';
import WhatsAppGroup from '@/models/WhatsAppGroup';
import AgentWhatsAppSession from '@/models/AgentWhatsAppSession';
import { requireAuth } from '@/lib/utils/roleGuard';
import { successResponse, errorResponse } from '@/lib/utils/apiResponse';
import { openwa } from '@/lib/whatsapp/client';

export async function POST(req: NextRequest, { params }: { params: Promise<{ groupId: string }> }) {
  const { error, user } = await requireAuth();
  if (error) return error;

  try {
    const { groupId } = await params;

    const agentSession = await AgentWhatsAppSession.findOne({ agentId: user!.id }).lean();
    if (!agentSession || agentSession.status !== 'connected') {
      return errorResponse('NO_SESSION', 'WhatsApp session not connected', 400);
    }

    await connectDB();
    const localGroup = await WhatsAppGroup.findById(groupId).lean();
    if (!localGroup) return errorResponse('NOT_FOUND', 'Group not found', 404);

    const result = await openwa.revokeInviteCode(agentSession.openwaSessionId, localGroup.openwaId);
    
    // Refresh group data
    if (result && typeof result === 'string') {
      await WhatsAppGroup.findByIdAndUpdate(groupId, { $set: { inviteCode: result } });
    }

    return successResponse({ inviteCode: result });
  } catch (err) {
    return errorResponse('INTERNAL', err instanceof Error ? err.message : 'Failed to revoke invite code', 500);
  }
}
