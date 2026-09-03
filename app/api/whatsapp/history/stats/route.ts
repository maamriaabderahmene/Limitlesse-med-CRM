import { requireAuth } from '@/lib/utils/roleGuard';
import { successResponse, errorResponse } from '@/lib/utils/apiResponse';
import connectDB from '@/lib/db';
import WhatsAppMessageHistory from '@/models/WhatsAppMessageHistory';

export async function GET() {
  const { error, user } = await requireAuth();
  if (error) return error;

  try {
    await connectDB();

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const baseFilter: Record<string, any> = {};
    if (user!.role !== 'ADMIN') {
      baseFilter.userId = user!.id;
    }

    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);

    const [totals, todayStats] = await Promise.all([
      WhatsAppMessageHistory.aggregate([
        { $match: baseFilter },
        {
          $group: {
            _id: '$status',
            count: { $sum: 1 },
          },
        },
      ]),
      WhatsAppMessageHistory.aggregate([
        {
          $match: {
            ...baseFilter,
            createdAt: { $gte: todayStart },
          },
        },
        {
          $group: {
            _id: '$status',
            count: { $sum: 1 },
          },
        },
      ]),
    ]);

    const totalsMap: Record<string, number> = {};
    totals.forEach((t: { _id: string; count: number }) => {
      totalsMap[t._id] = t.count;
    });

    const todayMap: Record<string, number> = {};
    todayStats.forEach((t: { _id: string; count: number }) => {
      todayMap[t._id] = t.count;
    });

    return successResponse({
      totalSuccess: totalsMap['SUCCESS'] || 0,
      totalFailed: totalsMap['FAILED'] || 0,
      totalCancelled: totalsMap['CANCELLED'] || 0,
      sentToday: todayMap['SUCCESS'] || 0,
      failedToday: todayMap['FAILED'] || 0,
    });
  } catch (err: unknown) {
    console.error('Error fetching history stats:', err);
    return errorResponse('FETCH_ERROR', 'Failed to fetch history stats', 500);
  }
}
