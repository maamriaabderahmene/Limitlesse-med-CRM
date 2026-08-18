import { NextRequest } from 'next/server';
import { requireAuth } from '@/lib/utils/roleGuard';
import { successResponse, errorResponse } from '@/lib/utils/apiResponse';
import { openwa } from '@/lib/whatsapp/client';

export async function GET(req: NextRequest, { params }: { params: { id: string } }) {
  const { error } = await requireAuth();
  if (error) return error;

  try {
    const { searchParams } = new URL(req.url);
    const page = Math.max(1, parseInt(searchParams.get('page') || '1'));
    const limit = Math.min(Math.max(1, parseInt(searchParams.get('limit') || '20')), 100);
    const search = searchParams.get('search') || undefined;
    const unreadOnly = searchParams.get('unreadOnly') || undefined;
    const isGroup = searchParams.get('isGroup') || undefined;
    const label = searchParams.get('label') || undefined;

    const queryParams: Record<string, string> = { page: String(page), limit: String(limit) };
    if (search) queryParams.search = search;
    if (unreadOnly) queryParams.unreadOnly = unreadOnly;
    if (isGroup) queryParams.isGroup = isGroup;
    if (label) queryParams.label = label;

    const chats = await openwa.getSessionChats(params.id, queryParams);
    return successResponse(chats);
  } catch (err) {
    return errorResponse('INTERNAL', err instanceof Error ? err.message : 'Failed to get chats', 500);
  }
}
