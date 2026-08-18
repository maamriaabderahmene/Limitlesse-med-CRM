import { NextRequest } from 'next/server';
import connectDB from '@/lib/db';
import WhatsAppDeliveryFailure from '@/models/WhatsAppDeliveryFailure';
import { requireAuth } from '@/lib/utils/roleGuard';
import { errorResponse, paginatedResponse } from '@/lib/utils/apiResponse';

export async function GET(req: NextRequest) {
  const { error } = await requireAuth();
  if (error) return error;

  try {
    await connectDB();
    const page = Math.max(1, Number(req.nextUrl.searchParams.get('page')) || 1);
    const limit = Math.min(100, Math.max(1, Number(req.nextUrl.searchParams.get('limit')) || 20));
    const skip = (page - 1) * limit;
    const webhookId = req.nextUrl.searchParams.get('webhookId');
    const sessionId = req.nextUrl.searchParams.get('sessionId');
    const resolved = req.nextUrl.searchParams.get('resolved');

    const filter: Record<string, unknown> = {};
    if (webhookId) filter.webhookId = webhookId;
    if (sessionId) filter.sessionId = sessionId;
    if (resolved !== null && resolved !== undefined) filter.resolved = resolved === 'true';

    const [failures, total] = await Promise.all([
      WhatsAppDeliveryFailure.find(filter)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .populate('webhookId', 'url events')
        .populate('sessionId', 'name phoneNumber')
        .lean(),
      WhatsAppDeliveryFailure.countDocuments(filter),
    ]);

    return paginatedResponse(failures, total, page, limit);
  } catch {
    return errorResponse('INTERNAL', 'Failed to list delivery failures', 500);
  }
}
