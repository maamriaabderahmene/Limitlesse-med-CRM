import { NextRequest } from 'next/server';
import { requireAuth } from '@/lib/utils/roleGuard';
import { successResponse, errorResponse } from '@/lib/utils/apiResponse';
import { openwa } from '@/lib/whatsapp/client';

export async function POST(_req: NextRequest, { params }: { params: { id: string } }) {
  const { error } = await requireAuth();
  if (error) return error;

  try {
    const result = await openwa.disablePlugin(params.id);
    return successResponse(result);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to disable plugin';
    return errorResponse('INTERNAL', message, 500);
  }
}
