import { NextRequest } from 'next/server';
import connectDB from '@/lib/db';
import WhatsAppWebhook from '@/models/WhatsAppWebhook';
import { requireAuth } from '@/lib/utils/roleGuard';
import { successResponse, errorResponse, paginatedResponse } from '@/lib/utils/apiResponse';

export async function GET(req: NextRequest) {
  const { error } = await requireAuth();
  if (error) return error;

  try {
    await connectDB();
    const page = Math.max(1, Number(req.nextUrl.searchParams.get('page')) || 1);
    const limit = Math.min(100, Math.max(1, Number(req.nextUrl.searchParams.get('limit')) || 50));
    const skip = (page - 1) * limit;

    const [failures, total] = await Promise.all([
      WhatsAppWebhook.find({ failCount: { $gt: 0 } })
        .sort({ lastTriggered: -1 })
        .skip(skip)
        .limit(limit)
        .populate('sessionId', 'name')
        .lean(),
      WhatsAppWebhook.countDocuments({ failCount: { $gt: 0 } }),
    ]);

    // Transform into the delivery failure format the UI expects
    const transformed = failures.map((wh) => ({
      _id: wh._id,
      webhookId: { _id: wh._id, url: wh.url },
      sessionId: wh.sessionId,
      eventType: wh.events?.[0] || 'unknown',
      retryCount: wh.failCount,
      lastAttemptAt: wh.lastTriggered,
      resolved: wh.status === 'active' && wh.failCount === 0,
      createdAt: wh.createdAt,
    }));

    return paginatedResponse(transformed, total, page, limit);
  } catch {
    return errorResponse('INTERNAL', 'Failed to list delivery failures', 500);
  }
}
