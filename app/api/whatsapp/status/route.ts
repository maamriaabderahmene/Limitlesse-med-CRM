import { NextRequest } from 'next/server';
import { requireAuth } from '@/lib/utils/roleGuard';
import { successResponse, errorResponse } from '@/lib/utils/apiResponse';
import connectDB from '@/lib/db';
import { openwa } from '@/lib/whatsapp/client';
import { AgentSessionService } from '@/lib/services/agent.session.service';
import WhatsAppStatus from '@/models/WhatsAppStatus';

export async function GET() {
  const { error, user } = await requireAuth();
  if (error) return error;

  try {
    const session = await AgentSessionService.getLiveStatus(user!.id);
    if (!session) return successResponse({ gallery: [] });

    const statuses = await openwa.getAllStatus(session.openwaSessionId);
    const gallery = Array.isArray(statuses) ? statuses : statuses?.gallery || statuses?.statuses || [];

    await connectDB();
    const sessionDb = await (await import('@/models/WhatsAppSession')).default.findOne({ openwaId: session.openwaSessionId });
    if (sessionDb && Array.isArray(gallery)) {
      for (const s of gallery) {
        await WhatsAppStatus.updateOne(
          { openwaId: s.id },
          {
            $set: {
              sessionId: sessionDb._id,
              contactId: s.contactId || s.sender || '',
              type: s.type || '',
              text: s.text || '',
              mediaUrl: s.mediaUrl || null,
              timestamp: s.timestamp ? new Date(s.timestamp) : new Date(),
            },
          },
          { upsert: true }
        );
      }
    }
    return successResponse({ gallery });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to load statuses';
    return errorResponse('INTERNAL', message, 500);
  }
}

export async function POST(req: NextRequest) {
  const { error, user } = await requireAuth();
  if (error) return error;

  try {
    const body = await req.json();
    if (!body.text) return errorResponse('VALIDATION_ERROR', 'text is required', 400);

    const session = await AgentSessionService.getLiveStatus(user!.id);
    if (!session) return errorResponse('NO_SESSION', 'No WhatsApp session found', 400);

    const result = await openwa.sendTextStatus(session.openwaSessionId, {
      text: body.text,
      backgroundColor: body.backgroundColor,
      fontColor: body.fontColor,
    });
    return successResponse(result, undefined, 201);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to send text status';
    return errorResponse('INTERNAL', message, 500);
  }
}
