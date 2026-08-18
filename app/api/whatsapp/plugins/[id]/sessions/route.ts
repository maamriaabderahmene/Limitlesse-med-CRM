import { NextRequest } from 'next/server';
import { requireAuth } from '@/lib/utils/roleGuard';
import { successResponse, errorResponse } from '@/lib/utils/apiResponse';
import { openwa } from '@/lib/whatsapp/client';

export async function PUT(req: NextRequest, { params }: { params: { id: string } }) {
  const { error } = await requireAuth();
  if (error) return error;

  try {
    const body = await req.json();
    if (!body.sessions) return errorResponse('VALIDATION_ERROR', 'sessions array is required', 400);

    const result = await openwa.setPluginSessions(params.id, { sessions: body.sessions });
    return successResponse(result);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to set plugin sessions';
    return errorResponse('INTERNAL', message, 500);
  }
}
