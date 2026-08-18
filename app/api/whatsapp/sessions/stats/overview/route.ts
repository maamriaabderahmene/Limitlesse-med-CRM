import { requireAuth } from '@/lib/utils/roleGuard';
import { successResponse, errorResponse } from '@/lib/utils/apiResponse';
import { openwa } from '@/lib/whatsapp/client';

export async function GET() {
  const { error } = await requireAuth();
  if (error) return error;

  try {
    const stats = await openwa.getSessionStatsOverview();
    return successResponse(stats);
  } catch (err) {
    return errorResponse('INTERNAL', err instanceof Error ? err.message : 'Failed to get session stats overview', 500);
  }
}
