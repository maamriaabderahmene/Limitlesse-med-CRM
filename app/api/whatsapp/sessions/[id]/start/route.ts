import { NextRequest } from 'next/server';
import { requireAuth } from '@/lib/utils/roleGuard';
import { successResponse, errorResponse } from '@/lib/utils/apiResponse';
import { openwa } from '@/lib/whatsapp/client';
import { createAuditLog } from '@/lib/audit';
import { AuditAction, TargetType } from '@/types';
import connectDB from '@/lib/db';
import WhatsAppSession from '@/models/WhatsAppSession';
import AgentWhatsAppSession from '@/models/AgentWhatsAppSession';
import { env } from '@/lib/whatsapp/env';

async function registerWebhook(sessionId: string) {
  const webhookUrl = env.webhookUrl
    || process.env.OPENWA_WEBHOOK_URL
    || (process.env.NEXT_PUBLIC_BASE_URL ? `${process.env.NEXT_PUBLIC_BASE_URL}/api/whatsapp/webhooks` : '');
  if (!webhookUrl) return;
  try {
    await openwa.createWebhook(sessionId, {
      url: webhookUrl,
      events: [
        'message.received', 'message.sent', 'message.ack',
        'message.reaction', 'message.failed',
        'session.status', 'session.connected', 'session.disconnected',
      ],
      secret: env.webhookSigningSecret || undefined,
      headers: {},
      description: `Auto-registered webhook for session ${sessionId}`,
    });
  } catch {
    // webhook may already exist
  }
}

export async function POST(req: NextRequest, { params }: { params: { id: string } }) {
  const { error, user } = await requireAuth();
  if (error) return error;

  try {
    const result = await openwa.startSession(params.id);
    await registerWebhook(params.id);

    await connectDB();

    const waSession = await WhatsAppSession.findOne({ openwaId: params.id }).lean();
    if (waSession) {
      await AgentWhatsAppSession.findOneAndUpdate(
        { agentId: user!.id },
        {
          $set: {
            openwaSessionId: params.id,
            name: waSession.name,
            status: 'starting',
            phoneNumber: waSession.phone || null,
            pushName: waSession.pushName || null,
          },
        },
        { upsert: true, new: true }
      );
    }

    await createAuditLog({
      actorId: user!.id,
      action: AuditAction.WHATSAPP_SESSION_START,
      targetType: TargetType.WHATSAPP_SESSION,
      targetId: params.id,
      payload: {},
    });

    return successResponse(result);
  } catch (err) {
    return errorResponse('INTERNAL', err instanceof Error ? err.message : 'Failed to start session', 500);
  }
}
