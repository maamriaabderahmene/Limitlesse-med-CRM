import { NextRequest } from 'next/server';
import { requireAuth } from '@/lib/utils/roleGuard';
import { errorResponse, paginatedResponse } from '@/lib/utils/apiResponse';
import connectDB from '@/lib/db';
import WhatsAppMessageHistory from '@/models/WhatsAppMessageHistory';

export async function GET(req: NextRequest) {
  const { error, user } = await requireAuth();
  if (error) return error;

  try {
    await connectDB();
    const { searchParams } = new URL(req.url);

    const page = parseInt(searchParams.get('page') || '1', 10);
    const limit = Math.min(parseInt(searchParams.get('limit') || '25', 10), 100);
    const status = searchParams.get('status');
    const contactType = searchParams.get('contactType');
    const campaignId = searchParams.get('campaignId');
    const search = searchParams.get('search');
    const whatsappSessionId = searchParams.get('whatsappSessionId');

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const filter: Record<string, any> = {};

    // Non-admins can only see their own history
    if (user!.role !== 'ADMIN') {
      filter.userId = user!.id;
    }

    if (status && status !== 'all') filter.status = status;
    if (contactType && contactType !== 'all') filter.contactType = contactType;
    if (campaignId) filter.campaignId = campaignId;
    if (whatsappSessionId) filter.whatsappSessionId = whatsappSessionId;
    if (search) {
      filter.$or = [
        { phone: { $regex: search, $options: 'i' } },
        { message: { $regex: search, $options: 'i' } },
        { campaignName: { $regex: search, $options: 'i' } },
      ];
    }

    const skip = (page - 1) * limit;
    const [items, total] = await Promise.all([
      WhatsAppMessageHistory.find(filter)
        .populate('whatsappSessionId', 'phone name status openwaId')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      WhatsAppMessageHistory.countDocuments(filter),
    ]);

    return paginatedResponse(items, total, page, limit);
  } catch (err: unknown) {
    console.error('Error fetching history:', err);
    return errorResponse('FETCH_ERROR', 'Failed to fetch message history', 500);
  }
}
