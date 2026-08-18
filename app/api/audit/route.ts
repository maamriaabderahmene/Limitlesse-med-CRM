import { NextRequest } from 'next/server';
import connectDB from '@/lib/db';
import AuditLog from '@/models/AuditLog';
import { requireRole } from '@/lib/utils/roleGuard';
import { paginatedResponse } from '@/lib/utils/apiResponse';
import { Role } from '@/types';

export async function GET(req: NextRequest) {
  const { error } = await requireRole(Role.ADMIN);
  if (error) return error;

  await connectDB();
  const page = Number(req.nextUrl.searchParams.get('page') || '1');
  const limit = Number(req.nextUrl.searchParams.get('limit') || '50');
  const action = req.nextUrl.searchParams.get('action');
  const actorId = req.nextUrl.searchParams.get('actorId');
  const targetType = req.nextUrl.searchParams.get('targetType');
  const dateFrom = req.nextUrl.searchParams.get('dateFrom');
  const dateTo = req.nextUrl.searchParams.get('dateTo');
  const skip = (page - 1) * limit;

  const filter: Record<string, unknown> = {};
  if (action) filter.action = action;
  if (actorId) filter.actorId = actorId;
  if (targetType) filter.targetType = targetType;
  if (dateFrom || dateTo) {
    filter.createdAt = {} as Record<string, Date>;
    if (dateFrom) (filter.createdAt as Record<string, Date>).$gte = new Date(dateFrom);
    if (dateTo) (filter.createdAt as Record<string, Date>).$lte = new Date(dateTo);
  }

  const [logs, total] = await Promise.all([
    AuditLog.find(filter)
      .populate('actorId', 'fullName userId role')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    AuditLog.countDocuments(filter),
  ]);

  return paginatedResponse(logs, total, page, limit);
}
