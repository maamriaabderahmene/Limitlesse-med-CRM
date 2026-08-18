import { NextRequest } from 'next/server';
import { requireAuth } from '@/lib/utils/roleGuard';
import { successResponse, errorResponse } from '@/lib/utils/apiResponse';
import { AgentSessionService } from '@/lib/services/agent.session.service';
import connectDB from '@/lib/db';
import WhatsAppSession from '@/models/WhatsAppSession';

function mapLegacyStatus(status: string): string {
  const s = status.toUpperCase();
  const map: Record<string, string> = {
    READY: 'connected',
    CREATED: 'stopped',
    STARTING: 'starting',
    QR_READY: 'starting',
    PAIRING_CODE_READY: 'starting',
    CONNECTING: 'starting',
    ERROR: 'error',
    DISCONNECTED: 'disconnected',
  };
  return map[s] || s.toLowerCase();
}

export async function GET() {
  const { error, user } = await requireAuth();
  if (error) return error;

  try {
    const session = await AgentSessionService.getLiveStatus(user!.id);
    if (session) return successResponse(session);

    await connectDB();
    const newSession = await WhatsAppSession.findOne({ createdBy: user!.id }).sort({ createdAt: -1 }).lean();
    if (newSession) {
      return successResponse({
        _id: newSession._id.toString(),
        openwaSessionId: newSession.openwaId,
        name: newSession.name,
        phoneNumber: newSession.phone,
        pushName: newSession.pushName,
        status: mapLegacyStatus(newSession.status),
        qrCode: null,
        connectedAt: newSession.connectedAt,
        lastActiveAt: newSession.lastActive,
      });
    }

    return successResponse({ status: 'none' });
  } catch {
    return errorResponse('INTERNAL', 'Failed to get session', 500);
  }
}

export async function POST(req: NextRequest) {
  const { error, user } = await requireAuth();
  if (error) return error;

  try {
    const body = await req.json().catch(() => ({}));
    const { action } = body;

    if (!action || !['start', 'pause', 'delete'].includes(action)) {
      return errorResponse('VALIDATION_ERROR', 'Action must be start, pause, or delete', 400);
    }

    let result;
    switch (action) {
      case 'start': {
        try {
          result = await AgentSessionService.startSession(user!.id);
        } catch (err) {
          const msg = err instanceof Error ? err.message : '';
          if (msg.toLowerCase().includes('already') || msg.toLowerCase().includes('started')) {
            const live = await AgentSessionService.getLiveStatus(user!.id);
            return successResponse({ ...live, _note: 'Session was already running' });
          }
          throw err;
        }
        break;
      }
      case 'pause':
        result = await AgentSessionService.pauseSession(user!.id);
        break;
      case 'delete':
        await AgentSessionService.deleteSession(user!.id);
        return successResponse({ message: 'Session deleted' });
    }

    return successResponse(result);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to perform action';
    return errorResponse('INTERNAL', message, 500);
  }
}

export async function DELETE() {
  const { error, user } = await requireAuth();
  if (error) return error;

  try {
    await AgentSessionService.deleteSession(user!.id);
    return successResponse({ message: 'Session deleted' });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to delete session';
    return errorResponse('INTERNAL', message, 500);
  }
}
