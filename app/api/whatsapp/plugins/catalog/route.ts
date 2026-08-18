import { requireAuth } from '@/lib/utils/roleGuard';
import { successResponse, errorResponse } from '@/lib/utils/apiResponse';
import { openwa } from '@/lib/whatsapp/client';

export async function GET() {
  const { error } = await requireAuth();
  if (error) return error;

  try {
    const catalog = await openwa.getPluginCatalog();
    return successResponse(catalog);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to load plugin catalog';
    return errorResponse('INTERNAL', message, 500);
  }
}
