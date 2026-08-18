import { NextRequest } from 'next/server';
import { requireAuth } from '@/lib/utils/roleGuard';
import { successResponse, errorResponse } from '@/lib/utils/apiResponse';
import { openwa } from '@/lib/whatsapp/client';

export async function GET(req: NextRequest) {
  const { error } = await requireAuth();
  if (error) return error;

  try {
    const current = req.nextUrl.searchParams.get('current') === 'true';
    if (current) {
      const engine = await openwa.getCurrentEngine();
      return successResponse(engine);
    }
    const engines = await openwa.getAvailableEngines();
    return successResponse(engines);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to load engines';
    return errorResponse('INTERNAL', message, 500);
  }
}
