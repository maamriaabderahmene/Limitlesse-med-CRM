import { NextRequest } from 'next/server';
import connectDB from '@/lib/db';
import WhatsAppGroup from '@/models/WhatsAppGroup';
import AgentWhatsAppSession from '@/models/AgentWhatsAppSession';
import { requireAuth } from '@/lib/utils/roleGuard';
import { successResponse, errorResponse, paginatedResponse } from '@/lib/utils/apiResponse';
import { openwa } from '@/lib/whatsapp/client';

export async function GET(req: NextRequest) {
  const { error, user } = await requireAuth();
  if (error) return error;

  try {
    await connectDB();
    const page = Math.max(1, Number(req.nextUrl.searchParams.get('page')) || 1);
    const limit = Math.min(100, Math.max(1, Number(req.nextUrl.searchParams.get('limit')) || 20));
    const skip = (page - 1) * limit;
    const search = req.nextUrl.searchParams.get('search') || '';

    const agentSession = await AgentWhatsAppSession.findOne({ agentId: user!.id }).lean();
    if (!agentSession || agentSession.status !== 'connected') {
      const localGroups = await WhatsAppGroup.find({})
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean();
      const localTotal = await WhatsAppGroup.countDocuments({});
      return paginatedResponse(localGroups, localTotal, page, limit);
    }

    try {
      const remoteGroups = await openwa.listGroups(agentSession.openwaSessionId, { limit: 100 });

      const groupsArr = Array.isArray(remoteGroups) ? remoteGroups : remoteGroups?.data || remoteGroups?.groups || [];
      if (groupsArr.length > 0) {
        for (const g of groupsArr) {
          const participants = (g.participants || []).map((p: { id: string; isAdmin?: boolean; joinedAt?: string }) => ({
            contactId: p.id || '',
            isAdmin: p.isAdmin || false,
            joinedAt: p.joinedAt ? new Date(p.joinedAt) : new Date(),
          }));

          await WhatsAppGroup.findOneAndUpdate(
            { openwaId: g.id || g._id || '' },
            {
              $set: {
                sessionId: agentSession._id,
                name: g.name || g.subject || '',
                subject: g.subject || g.name || '',
                description: g.description || '',
                participants,
                inviteCode: g.inviteCode || g.invite_link || '',
              },
            },
            { upsert: true, new: true }
          );
        }
      }
    } catch {
      console.warn('[Groups] OpenWA sync failed, returning local data');
    }

    const filter: Record<string, unknown> = {};
    filter.sessionId = agentSession._id;
    if (search) {
      filter.$or = [
        { name: { $regex: search, $options: 'i' } },
        { subject: { $regex: search, $options: 'i' } },
      ];
    }

    const [groups, total] = await Promise.all([
      WhatsAppGroup.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
      WhatsAppGroup.countDocuments(filter),
    ]);

    return paginatedResponse(groups, total, page, limit);
  } catch {
    return errorResponse('INTERNAL', 'Failed to list groups', 500);
  }
}

export async function POST(req: NextRequest) {
  const { error, user } = await requireAuth();
  if (error) return error;

  try {
    await connectDB();
    const body = await req.json().catch(() => ({}));
    const { name, participants } = body;

    if (!name || !participants || !Array.isArray(participants) || participants.length === 0) {
      return errorResponse('VALIDATION_ERROR', 'name and participants[] are required', 400);
    }

    const agentSession = await AgentWhatsAppSession.findOne({ agentId: user!.id }).lean();
    if (!agentSession || agentSession.status !== 'connected') {
      return errorResponse('NO_SESSION', 'WhatsApp session not connected', 400);
    }

    const result = await openwa.createGroup(agentSession.openwaSessionId, { name, participants });

    const groupId = result.id || result._id || result.groupId || '';
    const participantsArr = (result.participants || participants).map((p: string | { id: string; isAdmin?: boolean }) => {
      const id = typeof p === 'string' ? p : p.id;
      return { contactId: id, isAdmin: false, joinedAt: new Date() };
    });

    const group = await WhatsAppGroup.create({
      openwaId: groupId,
      sessionId: agentSession._id,
      name: result.name || name,
      subject: result.subject || name,
      description: result.description || '',
      participants: participantsArr,
      inviteCode: result.inviteCode || result.invite_link || '',
    });

    return successResponse(group, undefined, 201);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to create group';
    return errorResponse('INTERNAL', message, 500);
  }
}
