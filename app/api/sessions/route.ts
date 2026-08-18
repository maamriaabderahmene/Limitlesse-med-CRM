import { NextRequest } from 'next/server';
import connectDB from '@/lib/db';
import Session from '@/models/Session';
import { requireAuth } from '@/lib/utils/roleGuard';
import { errorResponse, paginatedResponse } from '@/lib/utils/apiResponse';

export async function GET(req: NextRequest) {
  const { error } = await requireAuth();
  if (error) return error;

  await connectDB();
  const pageParam = Number(req.nextUrl.searchParams.get('page') || '1');
  const limitParam = Number(req.nextUrl.searchParams.get('limit') || '20');
  const page = Number.isFinite(pageParam) && pageParam > 0 ? Math.trunc(pageParam) : 1;
  const limit = Number.isFinite(limitParam) && limitParam > 0
    ? Math.min(100, Math.trunc(limitParam))
    : 20;
  const userId = req.nextUrl.searchParams.get('userId');
  const dateFrom = req.nextUrl.searchParams.get('dateFrom');
  const dateTo = req.nextUrl.searchParams.get('dateTo');
  const skip = (page - 1) * limit;

  const parsedDateFrom = dateFrom ? new Date(dateFrom) : null;
  const parsedDateTo = dateTo ? new Date(dateTo) : null;
  if (parsedDateFrom && Number.isNaN(parsedDateFrom.getTime())) {
    return errorResponse('VALIDATION_ERROR', 'Invalid dateFrom parameter', 400);
  }
  if (parsedDateTo && Number.isNaN(parsedDateTo.getTime())) {
    return errorResponse('VALIDATION_ERROR', 'Invalid dateTo parameter', 400);
  }

  const filter: Record<string, unknown> = {};
  if (userId) filter.userId = userId;
  if (parsedDateFrom || parsedDateTo) {
    filter.startedAt = {} as Record<string, Date>;
    if (parsedDateFrom) (filter.startedAt as Record<string, Date>).$gte = parsedDateFrom;
    if (parsedDateTo) (filter.startedAt as Record<string, Date>).$lte = parsedDateTo;
  }

  const [sessions, total] = await Promise.all([
    Session.find(filter)
      .populate('userId', 'fullName userId role')
      .sort({ startedAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    Session.countDocuments(filter),
  ]);

  return paginatedResponse(sessions, total, page, limit);
}
