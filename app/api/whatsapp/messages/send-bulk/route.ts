import { NextRequest } from 'next/server';
import { z } from 'zod';
import { requireAuth } from '@/lib/utils/roleGuard';
import { successResponse, errorResponse } from '@/lib/utils/apiResponse';
import { AgentSessionService } from '@/lib/services/agent.session.service';
import { WhatsAppMessageStatus } from '@/types';
import { bulkSendQueue } from '@/lib/services/bulk-queue';
import connectDB from '@/lib/db';
import WhatsAppBroadcast from '@/models/WhatsAppBroadcast';
import { createAuditLog } from '@/lib/audit';
import { AuditAction, TargetType } from '@/types';
import mongoose from 'mongoose';
import crypto from 'crypto';

const sendBulkSchema = z.object({
  messages: z.array(z.object({
    chatId: z.string().min(1),
    type: z.enum(['text', 'image', 'video', 'audio', 'document', 'template']),
    content: z.record(z.unknown()),
  })).min(1).max(100),
  options: z.object({
    delayBetweenMessages: z.number().int().min(100).optional(),
    randomizeDelay: z.boolean().optional(),
    stopOnError: z.boolean().optional(),
  }).optional(),
});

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
    const parsed = sendBulkSchema.safeParse(body);
    if (!parsed.success) {
      return errorResponse('VALIDATION_ERROR', 'Invalid request body', 400);
    }

    const { messages, options } = parsed.data;

    const session = await AgentSessionService.getLiveStatus(user!.id);
    if (!session || session.status !== 'connected') {
      return errorResponse('NO_SESSION', 'No active WhatsApp session', 400);
    }

    const owns = await AgentSessionService.validateOwnership(user!.id, session.openwaSessionId);
    if (!owns) {
      return errorResponse('FORBIDDEN', 'Session ownership mismatch', 403);
    }

    const batchId = crypto.randomUUID();

    await WhatsAppBroadcast.create({
      sessionId: new mongoose.Types.ObjectId(session.openwaSessionId),
      batchId,
      totalMessages: messages.length,
      sent: 0,
      failed: 0,
      options: {
        delayBetweenMessages: options?.delayBetweenMessages || 2000,
        randomizeDelay: options?.randomizeDelay ?? true,
        stopOnError: options?.stopOnError ?? false,
      },
      status: 'PROCESSING',
      startedAt: new Date(),
      senderId: new mongoose.Types.ObjectId(user!.id),
    });

    const delayMs = options?.delayBetweenMessages || 2000;

    for (const m of messages) {
      const content = m.content as Record<string, unknown>;
      const messageText = typeof content.text === 'string' ? content.text : JSON.stringify(content);
      const mediaUrl = typeof content.mediaUrl === 'string' ? content.mediaUrl : undefined;
      const templateName = typeof content.templateName === 'string' ? content.templateName : undefined;
      const vars = typeof content.vars === 'object' && content.vars !== null ? content.vars as Record<string, string> : undefined;

      await bulkSendQueue.add(
        crypto.randomUUID(),
        {
          batchId,
          sessionId: session.openwaSessionId,
          agentId: user!.id,
          to: normalize(m.chatId),
          message: messageText,
          type: m.type,
          mediaUrl,
          templateName,
          vars,
          delayMs,
        },
        { attempts: 3 }
      );
    }

    await AgentSessionService.logMessage({
      agentId: user!.id,
      sessionId: session.openwaSessionId,
      recipientType: 'bulk',
      recipientId: 'bulk',
      recipientPhone: messages.map(m => m.chatId).join(','),
      templateName: null,
      templateId: null,
      messageBody: `Bulk send to ${messages.length} recipients`,
      status: WhatsAppMessageStatus.PENDING,
      batchId,
    });

    await createAuditLog({
      actorId: user!.id,
      action: AuditAction.WHATSAPP_MESSAGE_SEND,
      targetType: TargetType.WHATSAPP_MESSAGE,
      targetId: batchId,
      payload: { total: messages.length, type: 'bulk-message' },
    });

    return successResponse({ success: true, batchId });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Bulk send failed';
    return errorResponse('INTERNAL', message, 500);
  }
}
