import { requireAuth } from '@/lib/utils/roleGuard';
import { successResponse, errorResponse } from '@/lib/utils/apiResponse';
import { openwa } from '@/lib/whatsapp/client';

export async function GET() {
  const { error } = await requireAuth();
  if (error) return error;

  try {
    const data = await openwa.exportStorage();
    return successResponse(data);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to export storage';
    return errorResponse('INTERNAL', message, 500);
  }
}
