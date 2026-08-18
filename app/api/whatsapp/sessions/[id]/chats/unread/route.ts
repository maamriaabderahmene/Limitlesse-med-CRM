import { NextRequest } from 'next/server';
import { requireAuth } from '@/lib/utils/roleGuard';
import { successResponse, errorResponse } from '@/lib/utils/apiResponse';
import { openwa } from '@/lib/whatsapp/client';

export async function POST(req: NextRequest, { params }: { params: { id: string } }) {
  const { error } = await requireAuth();
  if (error) return error;

  try {
    const body = await req.json();
    if (!body.chatId) {
      return errorResponse('VALIDATION_ERROR', 'chatId is required', 400);
    }

    const result = await openwa.markChatUnread(params.id, body.chatId);
    return successResponse(result);
  } catch (err) {
    return errorResponse('INTERNAL', err instanceof Error ? err.message : 'Failed to mark chat as unread', 500);
  }
}
