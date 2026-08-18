import { NextRequest } from 'next/server';
import { requireAuth } from '@/lib/utils/roleGuard';
import { successResponse, errorResponse } from '@/lib/utils/apiResponse';
import connectDB from '@/lib/db';
import { openwa } from '@/lib/whatsapp/client';
import { AgentSessionService } from '@/lib/services/agent.session.service';
import WhatsAppChannel from '@/models/WhatsAppChannel';

export async function GET() {
  const { error, user } = await requireAuth();
  if (error) return error;

  try {
    await connectDB();
    const session = await AgentSessionService.getLiveStatus(user!.id);
    if (!session) return successResponse([]);

    const channels = await openwa.listChannels(session.openwaSessionId);
    const data = Array.isArray(channels) ? channels : [];

    const sessionDb = await (await import('@/models/WhatsAppSession')).default.findOne({ openwaId: session.openwaSessionId });
    if (sessionDb) {
      for (const ch of data) {
        await WhatsAppChannel.updateOne(
          { openwaId: ch.id, sessionId: sessionDb._id },
          {
            $set: {
              name: ch.name || '',
              handle: ch.handle || '',
              subscriberCount: ch.subscriberCount || 0,
              lastMessageAt: ch.lastMessageAt ? new Date(ch.lastMessageAt) : null,
              sessionId: sessionDb._id,
            },
          },
          { upsert: true }
        );
      }
    }
    return successResponse(data);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to load channels';
    return errorResponse('INTERNAL', message, 500);
  }
}

export async function POST(req: NextRequest) {
  const { error, user } = await requireAuth();
  if (error) return error;

  try {
    const body = await req.json();
    if (!body.inviteCode) return errorResponse('VALIDATION_ERROR', 'inviteCode is required', 400);

    const session = await AgentSessionService.getLiveStatus(user!.id);
    if (!session) return errorResponse('NO_SESSION', 'No WhatsApp session found', 400);

    const result = await openwa.subscribeChannel(session.openwaSessionId, { inviteCode: body.inviteCode });
    return successResponse(result, undefined, 201);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to subscribe to channel';
    return errorResponse('INTERNAL', message, 500);
  }
}
