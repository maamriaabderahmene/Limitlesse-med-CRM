import { requireAuth } from '@/lib/utils/roleGuard';
import { successResponse, errorResponse } from '@/lib/utils/apiResponse';
import { openwa } from '@/lib/whatsapp/client';

export async function GET() {
  const { error } = await requireAuth();
  if (error) return error;

  try {
    const count = await openwa.getStorageFileCount();
    return successResponse(count);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to get storage file count';
    return errorResponse('INTERNAL', message, 500);
  }
}
