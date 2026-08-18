import { NextRequest } from 'next/server';
import { requireAuth } from '@/lib/utils/roleGuard';
import { successResponse, errorResponse } from '@/lib/utils/apiResponse';
import connectDB from '@/lib/db';
import { openwa } from '@/lib/whatsapp/client';
import { AgentSessionService } from '@/lib/services/agent.session.service';
import WhatsAppTemplate from '@/models/WhatsAppTemplate';

export async function GET() {
  const { error, user } = await requireAuth();
  if (error) return error;

  try {
    const session = await AgentSessionService.getLiveStatus(user!.id);
    if (!session) return successResponse([]);

    const templates = await openwa.listTemplates(session.openwaSessionId);
    const data = Array.isArray(templates) ? templates : [];
    return successResponse(data);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to load templates';
    return errorResponse('INTERNAL', message, 500);
  }
}

export async function POST(req: NextRequest) {
  const { error, user } = await requireAuth();
  if (error) return error;

  try {
    const body = await req.json();
    if (!body.name || !body.body) {
      return errorResponse('VALIDATION_ERROR', 'name and body are required', 400);
    }

    const session = await AgentSessionService.getLiveStatus(user!.id);
    if (!session) return errorResponse('NO_SESSION', 'No WhatsApp session found', 400);

    const template = await openwa.createTemplate(session.openwaSessionId, {
      name: body.name,
      body: body.body,
      header: body.header,
      footer: body.footer,
    });

    await connectDB();
    const sessionDb = await (await import('@/models/WhatsAppSession')).default.findOne({ openwaId: session.openwaSessionId });
    if (sessionDb) {
      await WhatsAppTemplate.create({
        openwaId: template.id || `tmpl_${Date.now()}`,
        sessionId: sessionDb._id,
        name: body.name,
        body: body.body,
        header: body.header || '',
        footer: body.footer || '',
        varsSchema: {},
        createdBy: user!.id,
      });
    }

    return successResponse(template, undefined, 201);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to create template';
    return errorResponse('INTERNAL', message, 500);
  }
}
