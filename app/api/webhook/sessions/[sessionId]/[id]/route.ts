import { NextRequest } from 'next/server';
import connectDB from '@/lib/db';
import WhatsAppWebhook from '@/models/WhatsAppWebhook';
import WhatsAppSession from '@/models/WhatsAppSession';
import { requireAuth } from '@/lib/utils/roleGuard';
import { successResponse, errorResponse } from '@/lib/utils/apiResponse';
import { openwa } from '@/lib/whatsapp/client';

export async function GET(req: NextRequest, { params }: { params: { sessionId: string; id: string } }) {
  const { error } = await requireAuth();
  if (error) return error;

  try {
    await connectDB();
    const { sessionId, id } = params;

    const webhook = await WhatsAppWebhook.findOne({ _id: id, sessionId }).lean();
    if (!webhook) return errorResponse('NOT_FOUND', 'Webhook not found', 404);

    return successResponse(webhook);
  } catch {
    return errorResponse('INTERNAL', 'Failed to get webhook', 500);
  }
}

export async function PUT(req: NextRequest, { params }: { params: { sessionId: string; id: string } }) {
  const { error } = await requireAuth();
  if (error) return error;

  try {
    await connectDB();
    const { sessionId, id } = params;

    const existing = await WhatsAppWebhook.findOne({ _id: id, sessionId }).lean();
    if (!existing) return errorResponse('NOT_FOUND', 'Webhook not found', 404);

    const body = await req.json().catch(() => ({}));
    const updates: Record<string, unknown> = {};

    if (body.url) updates.url = body.url;
    if (body.events && Array.isArray(body.events)) updates.events = body.events;
    if (body.secret) updates.secret = body.secret;
    if (body.headers) updates.headers = body.headers;
    if (body.filters) updates.filters = body.filters;
    if (body.retryCount !== undefined) updates.retryCount = body.retryCount;
    if (body.status) updates.status = body.status;

    const session = await WhatsAppSession.findById(sessionId).lean();
    if (session) {
      try {
        await openwa.updateWebhook(session.openwaId, existing.openwaId, {
          url: body.url || existing.url,
          events: body.events || existing.events,
          headers: body.headers || existing.headers,
        });
      } catch {
        console.warn('[Webhook] OpenWA update failed, updating local only');
      }
    }

    const webhook = await WhatsAppWebhook.findByIdAndUpdate(id, { $set: updates }, { new: true }).lean();
    return successResponse(webhook);
  } catch {
    return errorResponse('INTERNAL', 'Failed to update webhook', 500);
  }
}

export async function DELETE(req: NextRequest, { params }: { params: { sessionId: string; id: string } }) {
  const { error } = await requireAuth();
  if (error) return error;

  try {
    await connectDB();
    const { sessionId, id } = params;

    const existing = await WhatsAppWebhook.findOne({ _id: id, sessionId }).lean();
    if (!existing) return errorResponse('NOT_FOUND', 'Webhook not found', 404);

    const session = await WhatsAppSession.findById(sessionId).lean();
    if (session) {
      try {
        await openwa.deleteWebhook(session.openwaId, existing.openwaId);
      } catch {
        console.warn('[Webhook] OpenWA delete failed, deleting local only');
      }
    }

    await WhatsAppWebhook.findByIdAndDelete(id);

    return successResponse({ message: 'Webhook deleted' });
  } catch {
    return errorResponse('INTERNAL', 'Failed to delete webhook', 500);
  }
}
