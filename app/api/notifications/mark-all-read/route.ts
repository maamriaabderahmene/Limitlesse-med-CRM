import connectDB from '@/lib/db';
import Notification from '@/models/Notification';
import { requireAuth } from '@/lib/utils/roleGuard';
import { successResponse } from '@/lib/utils/apiResponse';

/**
 * PATCH /api/notifications/mark-all-read
 * Mark all notifications as read for the authenticated user
 */
export async function PATCH() {
  const { error, user } = await requireAuth();
  if (error) return error;

  await connectDB();

  const result = await Notification.updateMany(
    { userId: user!.id, read: false },
    { read: true }
  );

  return successResponse({ 
    marked: result.modifiedCount,
    message: `${result.modifiedCount} notifications marked as read`
  });
}
