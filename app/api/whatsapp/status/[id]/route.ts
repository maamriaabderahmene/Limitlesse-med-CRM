import { NextRequest } from 'next/server';
import { requireAuth } from '@/lib/utils/roleGuard';
import { successResponse, errorResponse } from '@/lib/utils/apiResponse';
import { openwa } from '@/lib/whatsapp/client';
import { getValidSession } from '@/lib/whatsapp/utils';

export async function GET(req: NextRequest, { params }: { params: { id: string } }) {
  const { error, user } = await requireAuth();
  if (error) return error;
  try {
    const session = await getValidSession(user!.id);
    const contactId = params.id;
    const data = await openwa.getContactStatus(session.openwaSessionId, contactId);
    return successResponse(data);
  } catch (err) {
    return errorResponse('INTERNAL', err instanceof Error ? err.message : 'Failed', 500);
  }
}

export async function DELETE(req: NextRequest, { params }: { params: { id: string } }) {
  const { error, user } = await requireAuth();
  if (error) return error;
  try {
    const session = await getValidSession(user!.id);
    const statusId = params.id;
    const data = await openwa.deleteStatus(session.openwaSessionId, statusId);
    return successResponse(data);
  } catch (err) {
    return errorResponse('INTERNAL', err instanceof Error ? err.message : 'Failed', 500);
  }
}
