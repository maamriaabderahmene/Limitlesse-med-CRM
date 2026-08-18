import { NextRequest } from 'next/server';
import { requireAuth } from '@/lib/utils/roleGuard';
import { successResponse, errorResponse } from '@/lib/utils/apiResponse';
import { openwa } from '@/lib/whatsapp/client';

export async function GET(_req: NextRequest, { params }: { params: { sessionId: string } }) {
  const { error } = await requireAuth();
  if (error) return error;

  try {
    const stats = await openwa.getSessionStats(params.sessionId);
    return successResponse(stats);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to load session stats';
    return errorResponse('INTERNAL', message, 500);
  }
}
