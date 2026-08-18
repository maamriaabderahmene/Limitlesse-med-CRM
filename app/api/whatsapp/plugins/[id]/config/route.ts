import { NextRequest } from 'next/server';
import { requireAuth } from '@/lib/utils/roleGuard';
import { successResponse, errorResponse } from '@/lib/utils/apiResponse';
import { openwa } from '@/lib/whatsapp/client';

export async function PUT(req: NextRequest, { params }: { params: { id: string } }) {
  const { error } = await requireAuth();
  if (error) return error;

  try {
    const body = await req.json();
    const result = await openwa.updatePluginConfig(params.id, body);
    return successResponse(result);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to update plugin config';
    return errorResponse('INTERNAL', message, 500);
  }
}
