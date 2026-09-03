import { NextRequest } from 'next/server';
import { requireAuth } from '@/lib/utils/roleGuard';
import { successResponse, errorResponse } from '@/lib/utils/apiResponse';
import connectDB from '@/lib/db';
import mongoose from 'mongoose';
import WhatsAppQueueMessage from '@/models/WhatsAppQueueMessage';
import WhatsAppMessageHistory from '@/models/WhatsAppMessageHistory';

export async function GET(req: NextRequest) {
  const { error, user } = await requireAuth();
  if (error) return error;

  try {
    await connectDB();

    const matchStage: any = {};
    if (user!.role !== 'ADMIN') {
      matchStage.userId = new mongoose.Types.ObjectId(user!.id);
    }

    const stats = await WhatsAppQueueMessage.aggregate([
      { $match: matchStage },
      {
        $group: {
          _id: '$whatsappSessionId',
          pending: { $sum: { $cond: [{ $eq: ['$status', 'PENDING'] }, 1, 0] } },
          processing: { $sum: { $cond: [{ $eq: ['$status', 'PROCESSING'] }, 1, 0] } },
          failed: { $sum: { $cond: [{ $eq: ['$status', 'FAILED'] }, 1, 0] } },
          nextScheduledAt: { $min: { $cond: [{ $in: ['$status', ['PENDING', 'PROCESSING']] }, '$scheduledAt', null] } }
        }
      },
      {
        $lookup: {
          from: 'whatsappsessions',
          localField: '_id',
          foreignField: '_id',
          as: 'session'
        }
      },
      { $unwind: '$session' },
      {
        $project: {
          sessionId: '$_id',
          phone: '$session.phone',
          sessionName: '$session.name',
          pending: 1,
          processing: 1,
          failed: 1,
          nextScheduledAt: 1
        }
      }
    ]);

    let totalQueued = 0;
    let totalProcessing = 0;
    let totalFailed = 0;

    stats.forEach(s => {
      totalQueued += s.pending;
      totalProcessing += s.processing;
      totalFailed += s.failed;
    });

    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);

    const historyMatch: any = {
      sentAt: { $gte: todayStart },
      status: 'SUCCESS'
    };
    if (user!.role !== 'ADMIN') {
      historyMatch.userId = new mongoose.Types.ObjectId(user!.id);
    }

    const sentTodayCount = await WhatsAppMessageHistory.countDocuments(historyMatch);

    return successResponse({
      sessions: stats,
      totalQueued,
      totalProcessing,
      totalFailed,
      sentToday: sentTodayCount
    });
  } catch (err) {
    console.error('[whatsapp/queue/stats] Error:', err);
    return errorResponse('INTERNAL', 'Internal server error', 500);
  }
}
