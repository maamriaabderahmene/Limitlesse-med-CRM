import { NextRequest } from 'next/server';
import connectDB from '@/lib/db';
import WhatsAppGroup from '@/models/WhatsAppGroup';
import AgentWhatsAppSession from '@/models/AgentWhatsAppSession';
import { requireAuth } from '@/lib/utils/roleGuard';
import { successResponse, errorResponse } from '@/lib/utils/apiResponse';
import { openwa } from '@/lib/whatsapp/client';

export async function GET(req: NextRequest, { params }: { params: Promise<{ groupId: string }> }) {
  const { error, user } = await requireAuth();
  if (error) return error;

  try {
    await connectDB();
    const { groupId } = await params;

    const localGroup = await WhatsAppGroup.findById(groupId).lean();
    if (!localGroup) return errorResponse('NOT_FOUND', 'Group not found', 404);

    const agentSession = await AgentWhatsAppSession.findOne({ agentId: user!.id }).lean();
    if (agentSession && agentSession.status === 'connected') {
      try {
        const remoteGroup = await openwa.getGroup(agentSession.openwaSessionId, localGroup.openwaId);
        if (remoteGroup) {
          const participants = (remoteGroup.participants || []).map((p: { id: string; isAdmin?: boolean; joinedAt?: string }) => ({
            contactId: p.id || '',
            isAdmin: p.isAdmin || false,
            joinedAt: p.joinedAt ? new Date(p.joinedAt) : new Date(),
          }));

          await WhatsAppGroup.findByIdAndUpdate(groupId, {
            $set: {
              name: remoteGroup.name || remoteGroup.subject || localGroup.name,
              subject: remoteGroup.subject || remoteGroup.name || localGroup.subject,
              description: remoteGroup.description || localGroup.description,
              participants,
              inviteCode: remoteGroup.inviteCode || remoteGroup.invite_link || localGroup.inviteCode,
            },
          });
        }
      } catch {
        console.warn('[Groups] OpenWA fetch failed, returning local data');
      }
    }

    const updated = await WhatsAppGroup.findById(groupId).lean();
    return successResponse(updated);
  } catch {
    return errorResponse('INTERNAL', 'Failed to get group', 500);
  }
}

export async function PUT(req: NextRequest, { params }: { params: Promise<{ groupId: string }> }) {
  const { error, user } = await requireAuth();
  if (error) return error;

  try {
    const { groupId } = await params;
    const body = await req.json();
    const { subject, description } = body;

    if (!subject && !description) {
      return errorResponse('VALIDATION_ERROR', 'subject or description is required', 400);
    }

    const agentSession = await AgentWhatsAppSession.findOne({ agentId: user!.id }).lean();
    if (!agentSession || agentSession.status !== 'connected') {
      return errorResponse('NO_SESSION', 'WhatsApp session not connected', 400);
    }

    await connectDB();
    const localGroup = await WhatsAppGroup.findById(groupId).lean();
    if (!localGroup) return errorResponse('NOT_FOUND', 'Group not found', 404);

    if (subject) {
      await openwa.changeGroupSubject(agentSession.openwaSessionId, localGroup.openwaId, { subject });
    }
    if (description) {
      await openwa.changeGroupDescription(agentSession.openwaSessionId, localGroup.openwaId, { description });
    }

    const updated = await WhatsAppGroup.findByIdAndUpdate(
      groupId,
      { $set: { ...(subject && { subject, name: subject }), ...(description && { description }) } },
      { new: true }
    );

    return successResponse(updated);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to update group';
    return errorResponse('INTERNAL', message, 500);
  }
}

