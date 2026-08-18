import connectDB from '@/lib/db';
import Notification from '@/models/Notification';
import { requireAuth } from '@/lib/utils/roleGuard';
import { successResponse } from '@/lib/utils/apiResponse';

/**
 * GET /api/notifications/unread-count
 * Get the count of unread notifications for the authenticated user
 */
export async function GET() {
  const { error, user } = await requireAuth();
  if (error) return error;

  await connectDB();

  const count = await Notification.countDocuments({
    userId: user!.id,
    read: false,
  });

  return successResponse({ count });
}
