import { requireAuth } from '@/lib/utils/roleGuard';
import { successResponse, errorResponse } from '@/lib/utils/apiResponse';
import { openwa } from '@/lib/whatsapp/client';

export async function POST() {
  const { error } = await requireAuth();
  if (error) return error;

  try {
    const result = await openwa.restartServer();
    return successResponse(result);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to restart server';
    return errorResponse('INTERNAL', message, 500);
  }
}
