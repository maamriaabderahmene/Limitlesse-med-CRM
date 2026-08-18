import { NextRequest } from 'next/server';
import { requireAuth } from '@/lib/utils/roleGuard';
import { successResponse, errorResponse } from '@/lib/utils/apiResponse';
import { openwa } from '@/lib/whatsapp/client';

export async function GET(_req: NextRequest, { params }: { params: { id: string } }) {
  const { error } = await requireAuth();
  if (error) return error;

  try {
    const plugin = await openwa.getPlugin(params.id);
    return successResponse(plugin);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to load plugin';
    return errorResponse('INTERNAL', message, 500);
  }
}

export async function DELETE(_req: NextRequest, { params }: { params: { id: string } }) {
  const { error } = await requireAuth();
  if (error) return error;

  try {
    const result = await openwa.uninstallPlugin(params.id);
    return successResponse(result);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to uninstall plugin';
    return errorResponse('INTERNAL', message, 500);
  }
}
