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
    const body = await req.json();
    const { participants } = body;

    if (!participants || !Array.isArray(participants) || participants.length === 0) {
      return errorResponse('VALIDATION_ERROR', 'participants array is required', 400);
    }

    const agentSession = await AgentWhatsAppSession.findOne({ agentId: user!.id }).lean();
    if (!agentSession || agentSession.status !== 'connected') {
      return errorResponse('NO_SESSION', 'WhatsApp session not connected', 400);
    }

    await connectDB();
    const localGroup = await WhatsAppGroup.findById(groupId).lean();
    if (!localGroup) return errorResponse('NOT_FOUND', 'Group not found', 404);

    const result = await openwa.addParticipants(agentSession.openwaSessionId, localGroup.openwaId, participants);
    
    // Refresh group data
    try {
      const remoteGroup = await openwa.getGroup(agentSession.openwaSessionId, localGroup.openwaId);
      if (remoteGroup) {
        const newParticipants = (remoteGroup.participants || []).map((p: any) => ({
          contactId: p.id || '',
          isAdmin: p.isAdmin || false,
          joinedAt: p.joinedAt ? new Date(p.joinedAt) : new Date(),
        }));
        await WhatsAppGroup.findByIdAndUpdate(groupId, { $set: { participants: newParticipants } });
      }
    } catch {
      // Ignore sync error
    }

    return successResponse(result);
  } catch (err) {
    return errorResponse('INTERNAL', err instanceof Error ? err.message : 'Failed to add participants', 500);
  }
}

export async function DELETE(req: NextRequest, { params }: { params: Promise<{ groupId: string }> }) {
  const { error, user } = await requireAuth();
  if (error) return error;

  try {
    const { groupId } = await params;
    const body = await req.json();
    const { participants } = body;

    if (!participants || !Array.isArray(participants) || participants.length === 0) {
      return errorResponse('VALIDATION_ERROR', 'participants array is required', 400);
    }

    const agentSession = await AgentWhatsAppSession.findOne({ agentId: user!.id }).lean();
    if (!agentSession || agentSession.status !== 'connected') {
      return errorResponse('NO_SESSION', 'WhatsApp session not connected', 400);
    }

    await connectDB();
    const localGroup = await WhatsAppGroup.findById(groupId).lean();
    if (!localGroup) return errorResponse('NOT_FOUND', 'Group not found', 404);

    const result = await openwa.removeParticipants(agentSession.openwaSessionId, localGroup.openwaId, participants);
    
    // Refresh group data
    try {
      const remoteGroup = await openwa.getGroup(agentSession.openwaSessionId, localGroup.openwaId);
      if (remoteGroup) {
        const newParticipants = (remoteGroup.participants || []).map((p: any) => ({
          contactId: p.id || '',
          isAdmin: p.isAdmin || false,
          joinedAt: p.joinedAt ? new Date(p.joinedAt) : new Date(),
        }));
        await WhatsAppGroup.findByIdAndUpdate(groupId, { $set: { participants: newParticipants } });
      }
    } catch {
      // Ignore sync error
    }

    return successResponse(result);
  } catch (err) {
    return errorResponse('INTERNAL', err instanceof Error ? err.message : 'Failed to remove participants', 500);
  }
}
