import { NextRequest } from 'next/server';
import { requireAuth } from '@/lib/utils/roleGuard';
import { successResponse, errorResponse } from '@/lib/utils/apiResponse';
import connectDB from '@/lib/db';
import WhatsAppConversation from '@/models/WhatsAppConversation';
import AgentWhatsAppSession from '@/models/AgentWhatsAppSession';
import { AgentSessionService } from '@/lib/services/agent.session.service';
import { openwa } from '@/lib/whatsapp/client';

export async function POST(req: NextRequest, { params }: { params: { chatId: string } }) {
  const { error, user } = await requireAuth();
  if (error) return error;

  try {
    await connectDB();

    const dbSession = await AgentWhatsAppSession.findOne({ agentId: user!.id }).lean();
    if (!dbSession) {
      return errorResponse('NO_SESSION', 'No WhatsApp session found', 400);
    }

    await WhatsAppConversation.findOneAndUpdate(
      { sessionId: dbSession._id, chatId: params.chatId },
      { $set: { unreadCount: 0 } },
      { new: true }
    );

    const session = await AgentSessionService.getLiveStatus(user!.id);
    if (session && session.status === 'connected') {
      try {
        await openwa.markChatRead(session.openwaSessionId, params.chatId);
      } catch {
        console.warn('[MarkRead] OpenWA mark read failed');
      }
    }

    return successResponse({ unreadCount: 0 });
  } catch (err) {
    return errorResponse('INTERNAL', err instanceof Error ? err.message : 'Failed to mark read', 500);
  }
}
