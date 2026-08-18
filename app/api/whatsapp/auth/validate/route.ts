import { NextRequest } from 'next/server';
import { requireAuth } from '@/lib/utils/roleGuard';
import { successResponse, errorResponse } from '@/lib/utils/apiResponse';
import { openwa } from '@/lib/whatsapp/client';

export async function POST(req: NextRequest) {
  const { error } = await requireAuth();
  if (error) return error;

  try {
    const body = await req.json();
    const result = await openwa.validateApiKey(body.key);
    return successResponse({ valid: true, ...result });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'API key validation failed';
    return errorResponse('UNAUTHORIZED', message, 401);
  }
}
