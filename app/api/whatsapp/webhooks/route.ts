import { NextRequest } from 'next/server';
import connectDB from '@/lib/db';
import WhatsAppWebhook from '@/models/WhatsAppWebhook';
import AgentWhatsAppSession from '@/models/AgentWhatsAppSession';
import { requireAuth } from '@/lib/utils/roleGuard';
import { successResponse, errorResponse, paginatedResponse } from '@/lib/utils/apiResponse';

export async function GET(req: NextRequest) {
  const { error, user } = await requireAuth();
  if (error) return error;

  try {
    await connectDB();
    const page = Math.max(1, Number(req.nextUrl.searchParams.get('page')) || 1);
    const limit = Math.min(100, Math.max(1, Number(req.nextUrl.searchParams.get('limit')) || 20));
    const skip = (page - 1) * limit;
    const sessionId = req.nextUrl.searchParams.get('sessionId');

    const filter: Record<string, unknown> = {};
    if (sessionId) filter.sessionId = sessionId;

    const [webhooks, total] = await Promise.all([
      WhatsAppWebhook.find(filter)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .populate('sessionId', 'name phoneNumber status')
        .lean(),
      WhatsAppWebhook.countDocuments(filter),
    ]);

    return paginatedResponse(webhooks, total, page, limit);
  } catch {
    return errorResponse('INTERNAL', 'Failed to list webhooks', 500);
  }
}

export async function POST(req: NextRequest) {
  const { error, user } = await requireAuth();
  if (error) return error;

  try {
    await connectDB();
    const body = await req.json();
    const { url, events, secret } = body;

    if (!url || !events || !Array.isArray(events) || events.length === 0) {
      return errorResponse('VALIDATION_ERROR', 'url and events[] are required', 400);
    }

    const agentSession = await AgentWhatsAppSession.findOne({ agentId: user!.id }).lean();
    if (!agentSession) {
      return errorResponse('NO_SESSION', 'No WhatsApp session found', 400);
    }

    const generatedSecret = secret || `whsec_${Array.from({ length: 32 }, () => 'abcdefghijklmnopqrstuvwxyz0123456789'.charAt(Math.floor(Math.random() * 36))).join('')}`;

    const webhook = await WhatsAppWebhook.create({
      openwaId: `wh_${Date.now()}`,
      sessionId: agentSession._id,
      url,
      events,
      secret: generatedSecret,
      status: 'active',
      createdBy: user!.id,
    });

    return successResponse(webhook, undefined, 201);
  } catch (err) {
    return errorResponse('INTERNAL', err instanceof Error ? err.message : 'Failed to create webhook', 500);
  }
}
