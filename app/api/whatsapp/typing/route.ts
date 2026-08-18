import { NextRequest } from 'next/server';
import { z } from 'zod';
import { requireAuth } from '@/lib/utils/roleGuard';
import { successResponse, errorResponse } from '@/lib/utils/apiResponse';
import { AgentSessionService } from '@/lib/services/agent.session.service';
import { openwa } from '@/lib/whatsapp/client';

const postSchema = z.object({
  chatId: z.string().min(1),
  state: z.enum(['typing', 'recording', 'paused', 'stopped']),
});

export async function GET(_req: NextRequest) {
  const { error } = await requireAuth();
  if (error) return error;

  return successResponse({ typing: false });
}

export async function POST(req: NextRequest) {
  const { error, user } = await requireAuth();
  if (error) return error;

  try {
    const body = await req.json();
    const parsed = postSchema.safeParse(body);
    if (!parsed.success) {
      return errorResponse('VALIDATION_ERROR', 'Invalid request body', 400);
    }

    const { chatId, state } = parsed.data;

    const session = await AgentSessionService.getLiveStatus(user!.id);
    if (!session || session.status !== 'connected') {
      return successResponse({ sent: false, reason: 'no_session' });
    }

    await openwa.sendTyping(session.openwaSessionId, chatId, state);

    return successResponse({ sent: true });
  } catch {
    return successResponse({ sent: false });
  }
}
