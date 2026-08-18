import { NextRequest } from 'next/server';
import { requireAuth } from '@/lib/utils/roleGuard';
import { successResponse, errorResponse } from '@/lib/utils/apiResponse';
import { openwa } from '@/lib/whatsapp/client';

export async function GET(_req: NextRequest, { params }: { params: { id: string } }) {
  const { error } = await requireAuth();
  if (error) return error;

  try {
    const configUi = await openwa.getPluginConfigUI(params.id);
    return successResponse(configUi);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to load plugin config UI';
    return errorResponse('INTERNAL', message, 500);
  }
}
