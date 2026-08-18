import { NextRequest } from 'next/server';
import { requireRole } from '@/lib/utils/roleGuard';
import { successResponse, errorResponse } from '@/lib/utils/apiResponse';
import { Role } from '@/types';
import { openwa } from '@/lib/whatsapp/client';

export async function GET(req: NextRequest) {
  const { error } = await requireRole(Role.ADMIN);
  if (error) return error;

  try {
    const params: Record<string, string> = {};
    const page = req.nextUrl.searchParams.get('page');
    const limit = req.nextUrl.searchParams.get('limit');
    const action = req.nextUrl.searchParams.get('action');
    const resource = req.nextUrl.searchParams.get('resource');
    const actor = req.nextUrl.searchParams.get('actor');
    const startDate = req.nextUrl.searchParams.get('startDate');
    const endDate = req.nextUrl.searchParams.get('endDate');

    if (page) params.page = page;
    if (limit) params.limit = limit;
    if (action) params.action = action;
    if (resource) params.resource = resource;
    if (actor) params.actor = actor;
    if (startDate) params.startDate = startDate;
    if (endDate) params.endDate = endDate;

    const logs = await openwa.getAuditLogs(params);
    return successResponse(logs);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to load audit logs';
    return errorResponse('INTERNAL', message, 500);
  }
}
