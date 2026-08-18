import { NextRequest } from 'next/server';
import { z } from 'zod';
import { requireAuth } from '@/lib/utils/roleGuard';
import { successResponse, errorResponse } from '@/lib/utils/apiResponse';
import { AgentSessionService } from '@/lib/services/agent.session.service';
import { openwa } from '@/lib/whatsapp/client';
import { WhatsAppMessageStatus, AuditAction, TargetType } from '@/types';
import { createAuditLog } from '@/lib/audit';

const sendTemplateSchema = z.object({
  chatId: z.string().min(1),
  templateName: z.string().min(1),
  vars: z.record(z.string()).optional(),
  language: z.string().optional(),
});

function normalize(chatId: string): string {
  const clean = chatId.replace(/\s/g, '');
  if (clean.includes('@')) return clean;
  const digits = clean.replace(/\D/g, '');
  return digits ? `${digits}@c.us` : clean;
}

function renderLocally(templateName: string, vars: Record<string, string>): string {
  const parts = Object.entries(vars).filter(([, v]) => v);
  return `[${templateName}]${parts.length ? ' ' + parts.map(([k, v]) => `${k}: ${v}`).join(', ') : ''}`;
}

export async function POST(req: NextRequest) {
  const { error, user } = await requireAuth();
  if (error) return error;

  try {
    const body = await req.json();
    const parsed = sendTemplateSchema.safeParse(body);
    if (!parsed.success) {
      return errorResponse('VALIDATION_ERROR', 'Invalid request body', 400);
    }

    const { chatId, templateName, vars, language } = parsed.data;

    const session = await AgentSessionService.getLiveStatus(user!.id);
    if (!session || session.status !== 'connected') {
      return errorResponse('NO_SESSION', 'No active WhatsApp session', 400);
    }

    let resolvedId: string | undefined;
    let sentAsPlain = false;

    try {
      const payload: Record<string, unknown> = {
        chatId: normalize(chatId),
        templateName,
      };
      if (vars) payload.vars = vars;
      if (language) payload.language = language;

      const result = await openwa.sendTemplate(session.openwaSessionId, payload);
      resolvedId = (result?.messageId || result?.id) as string | undefined;
    } catch {
      const rendered = renderLocally(templateName, vars || {});
      const result = await openwa.sendText(session.openwaSessionId, { chatId: normalize(chatId), text: rendered });
      resolvedId = (result?.messageId || result?.id) as string | undefined;
      sentAsPlain = true;
    }

    await AgentSessionService.logMessage({
      agentId: user!.id,
      sessionId: session.openwaSessionId,
      recipientType: 'client',
      recipientId: chatId,
      recipientPhone: chatId,
      templateName,
      templateId: null,
      messageBody: `Template: ${templateName}`,
      status: WhatsAppMessageStatus.SENT,
      ...(resolvedId ? { openwaMessageId: resolvedId } : {}),
    });

    await createAuditLog({
      actorId: user!.id,
      action: AuditAction.WHATSAPP_MESSAGE_SEND,
      targetType: TargetType.WHATSAPP_MESSAGE,
      targetId: resolvedId || 'unknown',
      payload: { chatId, templateName },
    });

    return successResponse({ success: true, messageId: resolvedId, sentAsPlain });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to send template message';
    return errorResponse('INTERNAL', message, 500);
  }
}
