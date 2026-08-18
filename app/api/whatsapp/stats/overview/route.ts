import { requireAuth } from '@/lib/utils/roleGuard';
import { successResponse, errorResponse } from '@/lib/utils/apiResponse';
import { openwa } from '@/lib/whatsapp/client';

export async function GET() {
  const { error } = await requireAuth();
  if (error) return error;

  try {
    const stats = await openwa.getOverallStats();
    return successResponse(stats);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to load overall stats';
    return errorResponse('INTERNAL', message, 500);
  }
}
