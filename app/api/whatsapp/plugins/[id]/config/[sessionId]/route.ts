import { NextRequest } from 'next/server';
import { requireAuth } from '@/lib/utils/roleGuard';
import { successResponse, errorResponse } from '@/lib/utils/apiResponse';
import { openwa } from '@/lib/whatsapp/client';

export async function PUT(req: NextRequest, { params }: { params: { id: string; sessionId: string } }) {
  const { error } = await requireAuth();
  if (error) return error;

  try {
    const body = await req.json();
    const result = await openwa.setPluginSessionConfig(params.id, params.sessionId, body);
    return successResponse(result);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to set plugin session config';
    return errorResponse('INTERNAL', message, 500);
  }
}
