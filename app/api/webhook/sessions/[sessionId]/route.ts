import { NextRequest } from 'next/server';
import connectDB from '@/lib/db';
import WhatsAppWebhook from '@/models/WhatsAppWebhook';
import WhatsAppSession from '@/models/WhatsAppSession';
import { requireAuth } from '@/lib/utils/roleGuard';
import { successResponse, errorResponse } from '@/lib/utils/apiResponse';
import { openwa } from '@/lib/whatsapp/client';
import crypto from 'crypto';

export async function POST(req: NextRequest, { params }: { params: { sessionId: string } }) {
  const { error, user } = await requireAuth();
  if (error) return error;

  try {
    await connectDB();
    const { sessionId } = params;

    const session = await WhatsAppSession.findById(sessionId).lean();
    if (!session) return errorResponse('NOT_FOUND', 'Session not found', 404);

    const body = await req.json().catch(() => ({}));
    const { url, events = ['*'], secret, headers, filters, retryCount } = body;

    if (!url || !Array.isArray(events) || events.length === 0) {
      return errorResponse('VALIDATION_ERROR', 'url and events[] are required', 400);
    }

    const webhookSecret = secret || crypto.randomBytes(32).toString('hex');
    const encryptedSecret = crypto.createCipheriv(
      'aes-256-cbc',
      process.env.WEBHOOK_ENCRYPTION_KEY?.padEnd(32, '0').slice(0, 32) || crypto.randomBytes(32),
      process.env.WEBHOOK_IV?.padEnd(16, '0').slice(0, 16) || crypto.randomBytes(16)
    ).update(webhookSecret, 'utf8', 'hex');

    const signSecret = process.env.WEBHOOK_SIGNING_SECRET || process.env.OPENWA_WEBHOOK_SECRET || secret || webhookSecret;
    const openwaResult = await openwa.createWebhook(session.openwaId, {
      url,
      events,
      secret: signSecret || undefined,
      headers: headers || {},
      description: body.description || '',
    });

    const webhook = await WhatsAppWebhook.create({
      openwaId: openwaResult.id || openwaResult._id || '',
      sessionId: session._id,
      url,
      events,
      secret: encryptedSecret,
      headers: headers || {},
      filters: filters || { conditions: [] },
      retryCount: retryCount || 0,
      status: 'active',
      createdBy: user!.id,
    });

    return successResponse(webhook, undefined, 201);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to create webhook';
    return errorResponse('INTERNAL', message, 500);
  }
}

export async function GET(req: NextRequest, { params }: { params: { sessionId: string } }) {
  const { error } = await requireAuth();
  if (error) return error;

  try {
    await connectDB();
    const { sessionId } = params;

    const webhooks = await WhatsAppWebhook.find({ sessionId }).sort({ createdAt: -1 }).lean();
    return successResponse(webhooks);
  } catch {
    return errorResponse('INTERNAL', 'Failed to list webhooks', 500);
  }
}
