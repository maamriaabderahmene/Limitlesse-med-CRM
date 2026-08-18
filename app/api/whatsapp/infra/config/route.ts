import { NextRequest } from 'next/server';
import { requireAuth } from '@/lib/utils/roleGuard';
import { successResponse, errorResponse } from '@/lib/utils/apiResponse';
import { openwa } from '@/lib/whatsapp/client';

export async function GET() {
  const { error } = await requireAuth();
  if (error) return error;

  try {
    const config = await openwa.getInfraConfig();
    return successResponse(config);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to load infra config';
    return errorResponse('INTERNAL', message, 500);
  }
}

export async function PUT(req: NextRequest) {
  const { error } = await requireAuth();
  if (error) return error;

  try {
    const body = await req.json();
    const result = await openwa.saveInfraConfig(body);
    return successResponse(result);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to save infra config';
    return errorResponse('INTERNAL', message, 500);
  }
}
