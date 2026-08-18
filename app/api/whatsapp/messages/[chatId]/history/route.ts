import { NextRequest } from 'next/server';
import { requireAuth } from '@/lib/utils/roleGuard';
import { successResponse, errorResponse } from '@/lib/utils/apiResponse';
import connectDB from '@/lib/db';
import AgentWhatsAppSession from '@/models/AgentWhatsAppSession';
import { AgentSessionService } from '@/lib/services/agent.session.service';
import { openwa } from '@/lib/whatsapp/client';
import { normalizeOpenwaMessage } from '@/lib/whatsapp/message-utils';

export async function GET(req: NextRequest, { params }: { params: Promise<{ chatId: string }> }) {
  const { error, user } = await requireAuth();
  if (error) return error;

  try {
    const { chatId: rawChatId } = await params;
    const chatId = decodeURIComponent(rawChatId);
    const { searchParams } = new URL(req.url);
    const limit = Math.min(parseInt(searchParams.get('limit') || '50'), 200);
    const offset = parseInt(searchParams.get('offset') || '0');

    const dbSession = await AgentWhatsAppSession.findOne({ agentId: user!.id }).lean();
    if (!dbSession) return errorResponse('NO_SESSION', 'No WhatsApp session', 400);

    const session = await AgentSessionService.getLiveStatus(user!.id);
    if (!session || session.status !== 'connected') {
      return errorResponse('NO_SESSION', 'No active WhatsApp session', 400);
    }

    await connectDB();

    const openwaResult = await openwa.getChatHistory(session.openwaSessionId, chatId, {
      limit: String(limit),
      offset: String(offset),
    });

    const rawMessages = (() => {
      if (Array.isArray(openwaResult)) return openwaResult;
      if (openwaResult?.messages && Array.isArray(openwaResult.messages)) return openwaResult.messages;
      if (openwaResult?.data && Array.isArray(openwaResult.data)) return openwaResult.data;
      return [];
    })();

    const normalized: Record<string, unknown>[] = [];
    const seenIds = new Set<string>();

    for (const raw of rawMessages) {
      const norm = normalizeOpenwaMessage(raw as Record<string, unknown>, chatId);
      if (!norm) continue;
      const oid = norm.openwaMessageId as string;
      if (seenIds.has(oid)) continue;
      seenIds.add(oid);
      normalized.push(norm);
    }

    return successResponse(normalized);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to fetch chat history';
    return errorResponse('INTERNAL', message, 500);
  }
}
