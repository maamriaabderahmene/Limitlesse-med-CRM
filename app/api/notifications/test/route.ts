import { requireAuth } from '@/lib/utils/roleGuard';
import { successResponse, errorResponse } from '@/lib/utils/apiResponse';
import { createNotification } from '@/lib/notifications';
import { NotificationType } from '@/types';

export async function POST() {
  try {
    const { error, user } = await requireAuth();
    if (error) return error;

    await createNotification({
      userId: user!.id,
      type: NotificationType.SYSTEM_ALERT,
      title: 'Test Notification',
      body: 'This is a test push notification from Limitlesse Med CRM. If you see this, push is working!',
      link: '/notifications',
      metadata: { test: true },
    });

    return successResponse({ sent: true });
  } catch (err) {
    console.error('POST /api/notifications/test error:', err);
    return errorResponse('INTERNAL_ERROR', 'Failed to send test notification', 500);
  }
}
