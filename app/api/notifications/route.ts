import { NextRequest } from 'next/server';
import { z } from 'zod';
import connectDB from '@/lib/db';
import Notification from '@/models/Notification';
import { requireAuth } from '@/lib/utils/roleGuard';
import { successResponse, errorResponse, paginatedResponse } from '@/lib/utils/apiResponse';
import { NotificationType } from '@/types';
import { nanoid } from 'nanoid';

const createNotificationSchema = z.object({
  type: z.nativeEnum(NotificationType),
  title: z.string().min(1).max(200),
  body: z.string().min(1).max(1000),
  link: z.string().optional(),
  metadata: z.record(z.unknown()).optional(),
});

/**
 * GET /api/notifications
 * Fetch notifications for the authenticated user
 */
export async function GET(req: NextRequest) {
  const { error, user } = await requireAuth();
  if (error) return error;

  await connectDB();

  const page = Number(req.nextUrl.searchParams.get('page') || '1');
  const limit = Number(req.nextUrl.searchParams.get('limit') || '20');
  const read = req.nextUrl.searchParams.get('read'); // 'true', 'false', or null (all)
  const type = req.nextUrl.searchParams.get('type');
  const skip = (page - 1) * limit;

  const filter: Record<string, unknown> = { userId: user!.id };
  
  if (read === 'true') filter.read = true;
  if (read === 'false') filter.read = false;
  if (type && Object.values(NotificationType).includes(type as NotificationType)) {
    filter.type = type;
  }

  const [notifications, total] = await Promise.all([
    Notification.find(filter)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    Notification.countDocuments(filter),
  ]);

  return paginatedResponse(notifications, total, page, limit);
}

/**
 * POST /api/notifications
 * Create a notification (typically called internally or by admin)
 */
export async function POST(req: NextRequest) {
  const { error, user } = await requireAuth();
  if (error) return error;

  const body = await req.json();
  const parsed = createNotificationSchema.safeParse(body);

  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    parsed.error.errors.forEach((e) => {
      fieldErrors[e.path.join('.')] = e.message;
    });
    return errorResponse('VALIDATION_ERROR', 'Invalid notification data', 400, fieldErrors);
  }

  await connectDB();

  const notification = await Notification.create({
    notificationId: `ntf_${nanoid(12)}`,
    userId: user!.id,
    type: parsed.data.type,
    title: parsed.data.title,
    body: parsed.data.body,
    link: parsed.data.link || null,
    metadata: parsed.data.metadata || {},
    read: false,
  });

  return successResponse(notification, undefined, 201);
}
