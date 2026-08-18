import { NextRequest } from 'next/server';
import { requireAuth } from '@/lib/utils/roleGuard';
import { successResponse, errorResponse } from '@/lib/utils/apiResponse';
import { openwa } from '@/lib/whatsapp/client';

export async function POST(req: NextRequest) {
  const { error } = await requireAuth();
  if (error) return error;

  try {
    const body = await req.json();
    if (!body.url) return errorResponse('VALIDATION_ERROR', 'url is required', 400);

    const result = await openwa.installPluginFromUrl({
      url: body.url,
      config: body.config,
      sessions: body.sessions,
    });
    return successResponse(result, undefined, 201);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to install plugin from URL';
    return errorResponse('INTERNAL', message, 500);
  }
}
