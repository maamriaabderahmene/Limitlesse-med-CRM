import { NextRequest } from 'next/server';
import connectDB from '@/lib/db';
import WhatsAppWebhook from '@/models/WhatsAppWebhook';
import WhatsAppSession from '@/models/WhatsAppSession';
import { requireAuth } from '@/lib/utils/roleGuard';
import { successResponse, errorResponse } from '@/lib/utils/apiResponse';
import { openwa } from '@/lib/whatsapp/client';

export async function POST(req: NextRequest, { params }: { params: { sessionId: string; id: string } }) {
  const { error } = await requireAuth();
  if (error) return error;

  try {
    await connectDB();
    const { sessionId, id } = params;

    const webhook = await WhatsAppWebhook.findOne({ _id: id, sessionId }).lean();
    if (!webhook) return errorResponse('NOT_FOUND', 'Webhook not found', 404);

    const session = await WhatsAppSession.findById(sessionId).lean();
    if (!session) return errorResponse('NOT_FOUND', 'Session not found', 404);

    const result = await openwa.testWebhook(session.openwaId, webhook.openwaId);

    return successResponse(result);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to test webhook';
    return errorResponse('INTERNAL', message, 500);
  }
}
