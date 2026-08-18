import { NextRequest } from 'next/server';
import { requireAuth } from '@/lib/utils/roleGuard';
import { successResponse, errorResponse } from '@/lib/utils/apiResponse';
import connectDB from '@/lib/db';
import WhatsAppSession from '@/models/WhatsAppSession';
import { openwa } from '@/lib/whatsapp/client';
import { createSessionSchema } from '@/lib/whatsapp/schemas';
import { createAuditLog } from '@/lib/audit';
import { AuditAction, TargetType } from '@/types';

export async function GET(req: NextRequest) {
  const { error } = await requireAuth();
  if (error) return error;

  try {
    const { searchParams } = new URL(req.url);
    const page = Math.max(1, parseInt(searchParams.get('page') || '1'));
    const limit = Math.min(Math.max(1, parseInt(searchParams.get('limit') || '20')), 100);
    const status = searchParams.get('status') || undefined;
    const search = searchParams.get('search') || undefined;

    const params: Record<string, string> = { page: String(page), limit: String(limit) };
    if (status) params.status = status;
    if (search) params.search = search;

    const sessions = await openwa.listSessions(params);
    return successResponse(sessions);
  } catch (err) {
    return errorResponse('INTERNAL', err instanceof Error ? err.message : 'Failed to list sessions', 500);
  }
}

export async function POST(req: NextRequest) {
  const { error, user } = await requireAuth();
  if (error) return error;

  try {
    const body = await req.json();
    const parsed = createSessionSchema.safeParse(body);
    if (!parsed.success) {
      return errorResponse('VALIDATION_ERROR', parsed.error.errors[0]?.message || 'Invalid input', 400);
    }

    const created = await openwa.createSession(parsed.data);
    const openwaId = created?.id || created?.sessionId || '';
    const sessionName = parsed.data.name;

    await connectDB();
    const dbSession = await WhatsAppSession.create({
      openwaId,
      name: sessionName,
      status: 'CREATED',
      proxyUrl: parsed.data.config?.proxyUrl || null,
      proxyType: parsed.data.config?.proxyUrl?.startsWith('socks') ? 'socks' : 'http',
      createdBy: user!.id,
    });

    await createAuditLog({
      actorId: user!.id,
      action: AuditAction.WHATSAPP_SESSION_START,
      targetType: TargetType.WHATSAPP_SESSION,
      targetId: dbSession._id.toString(),
      payload: { name: sessionName, openwaId },
    });

    return successResponse({ ...created, dbId: dbSession._id.toString() }, undefined, 201);
  } catch (err) {
    return errorResponse('INTERNAL', err instanceof Error ? err.message : 'Failed to create session', 500);
  }
}
