import { NextRequest } from 'next/server';
import connectDB from '@/lib/db';
import Business from '@/models/Business';
import CallLog from '@/models/CallLog';
import User from '@/models/User';
import { requireRole } from '@/lib/utils/roleGuard';
import { successResponse } from '@/lib/utils/apiResponse';
import { Role } from '@/types';

export async function GET(req: NextRequest) {
  const { error } = await requireRole(Role.ADMIN);
  if (error) return error;

  await connectDB();

  const timeRange = req.nextUrl.searchParams.get('timeRange') || 'thisWeek';
  const customFrom = req.nextUrl.searchParams.get('dateFrom');
  const customTo = req.nextUrl.searchParams.get('dateTo');

  // Calculate date range
  const now = new Date();
  let dateFrom: Date;
  const dateTo = customTo ? new Date(customTo) : now;

  switch (timeRange) {
    case 'today':
      dateFrom = new Date(now.getFullYear(), now.getMonth(), now.getDate());
      break;
    case 'thisWeek':
      dateFrom = new Date(now);
      dateFrom.setDate(now.getDate() - now.getDay());
      dateFrom.setHours(0, 0, 0, 0);
      break;
    case 'thisMonth':
      dateFrom = new Date(now.getFullYear(), now.getMonth(), 1);
      break;
    case 'custom':
      dateFrom = customFrom ? new Date(customFrom) : new Date(now.getFullYear(), now.getMonth(), 1);
      break;
    default:
      dateFrom = new Date(now);
      dateFrom.setDate(now.getDate() - now.getDay());
      dateFrom.setHours(0, 0, 0, 0);
  }

  // KPI Summary
  const [totalBusinesses, treated, untreated, inProgress, activeWorkers] = await Promise.all([
    Business.countDocuments(),
    Business.countDocuments({ status: 'TREATED' }),
    Business.countDocuments({ status: 'UNTREATED' }),
    Business.countDocuments({ status: 'IN_PROGRESS' }),
    User.countDocuments({ isPresent: true }),
  ]);

  // Calls per worker per day
  const callsPerWorkerPerDay = await CallLog.aggregate([
    { $match: { createdAt: { $gte: dateFrom, $lte: dateTo } } },
    {
      $group: {
        _id: {
          calledBy: '$calledBy',
          date: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } },
        },
        count: { $sum: 1 },
      },
    },
    {
      $lookup: {
        from: 'users',
        localField: '_id.calledBy',
        foreignField: '_id',
        as: 'worker',
      },
    },
    { $unwind: '$worker' },
    {
      $project: {
        date: '$_id.date',
        workerName: '$worker.fullName',
        workerId: '$worker.userId',
        count: 1,
        _id: 0,
      },
    },
    { $sort: { date: 1 } },
  ]);

  // Outcome distribution
  const outcomeDistribution = await CallLog.aggregate([
    { $match: { createdAt: { $gte: dateFrom, $lte: dateTo } } },
    {
      $group: {
        _id: {
          didRespond: '$outcome.didRespond',
          noResponseReason: '$outcome.noResponseReason',
          businessExistence: '$outcome.businessExistence',
        },
        count: { $sum: 1 },
      },
    },
  ]);

  // Interest distribution
  const interestDistribution = await CallLog.aggregate([
    {
      $match: {
        createdAt: { $gte: dateFrom, $lte: dateTo },
        'outcome.interest': { $ne: null },
      },
    },
    { $group: { _id: '$outcome.interest', count: { $sum: 1 } } },
    { $sort: { count: -1 } },
  ]);

  // Top workers by treated count
  const topWorkers = await CallLog.aggregate([
    { $match: { createdAt: { $gte: dateFrom, $lte: dateTo } } },
    {
      $group: {
        _id: '$calledBy',
        callCount: { $sum: 1 },
        avgLeadScore: { $avg: '$outcome.leadScore' },
      },
    },
    {
      $lookup: {
        from: 'users',
        localField: '_id',
        foreignField: '_id',
        as: 'worker',
      },
    },
    { $unwind: '$worker' },
    {
      $project: {
        workerName: '$worker.fullName',
        workerId: '$worker.userId',
        role: '$worker.role',
        callCount: 1,
        avgLeadScore: { $round: ['$avgLeadScore', 1] },
        _id: 0,
      },
    },
    { $sort: { callCount: -1 } },
    { $limit: 10 },
  ]);

  return successResponse({
    kpis: { totalBusinesses, treated, untreated, inProgress, activeWorkers },
    callsPerWorkerPerDay,
    outcomeDistribution,
    interestDistribution,
    topWorkers,
    timeRange: { from: dateFrom, to: dateTo },
  });
}
