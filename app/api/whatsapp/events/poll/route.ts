import { NextRequest } from 'next/server';
import { requireAuth } from '@/lib/utils/roleGuard';
import { getRecentEvents } from '@/lib/whatsapp/event-store';
import { successResponse } from '@/lib/utils/apiResponse';

// Opt out of caching so polling always gets fresh data
export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const { error } = await requireAuth();
  if (error) return error;

  const since = req.nextUrl.searchParams.get('since') || undefined;
  
  try {
    const recent = await getRecentEvents(since);
    return successResponse(recent);
  } catch (err) {
    return successResponse([]);
  }
}
