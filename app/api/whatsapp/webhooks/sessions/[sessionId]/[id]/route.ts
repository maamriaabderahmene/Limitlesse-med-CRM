import { NextRequest } from 'next/server';
import connectDB from '@/lib/db';
import WhatsAppWebhook from '@/models/WhatsAppWebhook';
import { requireAuth } from '@/lib/utils/roleGuard';
import { successResponse, errorResponse } from '@/lib/utils/apiResponse';

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ sessionId: string; id: string }> }
) {
  const { error } = await requireAuth();
  if (error) return error;

  try {
    await connectDB();
    const { id } = await params;
    const webhook = await WhatsAppWebhook.findById(id)
      .populate('sessionId', 'name phoneNumber status')
      .lean();
    if (!webhook) return errorResponse('NOT_FOUND', 'Webhook not found', 404);
    return successResponse(webhook);
  } catch {
    return errorResponse('INTERNAL', 'Failed to get webhook', 500);
  }
}

export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ sessionId: string; id: string }> }
) {
  const { error } = await requireAuth();
  if (error) return error;

  try {
    await connectDB();
    const { id } = await params;
    const body = await req.json();
    const { url, events, status } = body;

    const update: Record<string, unknown> = {};
    if (url) update.url = url;
    if (events) update.events = events;
    if (status) update.status = status;

    const webhook = await WhatsAppWebhook.findByIdAndUpdate(
      id,
      { $set: update },
      { new: true }
    );
    if (!webhook) return errorResponse('NOT_FOUND', 'Webhook not found', 404);
    return successResponse(webhook);
  } catch {
    return errorResponse('INTERNAL', 'Failed to update webhook', 500);
  }
}

export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ sessionId: string; id: string }> }
) {
  const { error } = await requireAuth();
  if (error) return error;

  try {
    await connectDB();
    const { id } = await params;
    const webhook = await WhatsAppWebhook.findByIdAndDelete(id);
    if (!webhook) return errorResponse('NOT_FOUND', 'Webhook not found', 404);
    return successResponse({ deleted: true });
  } catch {
    return errorResponse('INTERNAL', 'Failed to delete webhook', 500);
  }
}
