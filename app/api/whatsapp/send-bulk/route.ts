import { NextRequest } from 'next/server';
import { requireAuth } from '@/lib/utils/roleGuard';
import { successResponse, errorResponse } from '@/lib/utils/apiResponse';
import { AgentSessionService } from '@/lib/services/agent.session.service';
import { bulkSendQueue } from '@/lib/services/bulk-queue';
import connectDB from '@/lib/db';
import WhatsAppBroadcast from '@/models/WhatsAppBroadcast';
import { createAuditLog } from '@/lib/audit';
import { AuditAction, TargetType } from '@/types';
import mongoose from 'mongoose';
import crypto from 'crypto';

interface BulkRecipient {
  phone: string;
  message?: string;
}

function normalize(chatId: string): string {
  const clean = chatId.replace(/\s/g, '');
  if (clean.includes('@')) return clean;
  const digits = clean.replace(/\D/g, '');
  return digits ? `${digits}@c.us` : clean;
}

export async function POST(req: NextRequest) {
  const { error, user } = await requireAuth();
  if (error) return error;

  try {
    await connectDB();
    const body = await req.json();
    const { recipients, templateName, preview = false } = body;

    if (!recipients || !Array.isArray(recipients) || recipients.length === 0) {
      return errorResponse('VALIDATION_ERROR', 'recipients array is required', 400);
    }

    const session = await AgentSessionService.getLiveStatus(user!.id);
    if (!session || session.status !== 'connected') {
      return errorResponse('NO_SESSION', 'No active WhatsApp session', 400);
    }

    if (preview) {
      return successResponse({
        preview: recipients.slice(0, 3).map((r: BulkRecipient) => ({
          number: r.phone,
          preview: r.message || (templateName ? `Using template: ${templateName}` : ''),
        })),
        total: recipients.length,
      });
    }

    const batchId = crypto.randomUUID();

    await WhatsAppBroadcast.create({
      sessionId: new mongoose.Types.ObjectId(session.openwaSessionId),
      batchId,
      totalMessages: recipients.length,
      sent: 0,
      failed: 0,
      options: { templateName, recipientCount: recipients.length },
      status: 'PROCESSING',
      startedAt: new Date(),
      senderId: new mongoose.Types.ObjectId(user!.id),
    });

    for (const r of recipients) {
      await bulkSendQueue.add(
        crypto.randomUUID(),
        {
          batchId,
          sessionId: session.openwaSessionId,
          agentId: user!.id,
          to: normalize(r.phone),
          message: r.message || `Template: ${templateName}`,
          type: 'text',
          templateName: templateName || undefined,
          delayMs: 2000,
        },
        { attempts: 3 }
      );
    }

    await createAuditLog({
      actorId: user!.id,
      action: AuditAction.WHATSAPP_MESSAGE_SEND,
      targetType: TargetType.WHATSAPP_MESSAGE,
      targetId: batchId,
      payload: { total: recipients.length, type: 'bulk-send', templateName },
    });

    return successResponse({ batchId, total: recipients.length, status: 'running' });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Bulk send failed';
    return errorResponse('INTERNAL', message, 500);
  }
}
