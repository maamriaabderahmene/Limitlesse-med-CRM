import { NextRequest } from 'next/server';
import connectDB from '@/lib/db';
import Notification from '@/models/Notification';
import { requireAuth } from '@/lib/utils/roleGuard';
import { successResponse, errorResponse } from '@/lib/utils/apiResponse';

interface RouteContext {
  params: Promise<{ id: string }>;
}

/**
 * GET /api/notifications/[id]
 * Get a single notification by ID
 */
export async function GET(req: NextRequest, context: RouteContext) {
  const { error, user } = await requireAuth();
  if (error) return error;

  const { id } = await context.params;
  await connectDB();

  const notification = await Notification.findOne({
    $or: [{ _id: id }, { notificationId: id }],
    userId: user!.id,
  }).lean();

  if (!notification) {
    return errorResponse('NOT_FOUND', 'Notification not found', 404);
  }

  return successResponse(notification);
}

/**
 * PATCH /api/notifications/[id]
 * Mark notification as read/unread
 */
export async function PATCH(req: NextRequest, context: RouteContext) {
  const { error, user } = await requireAuth();
  if (error) return error;

  const { id } = await context.params;
  const body = await req.json();

  if (typeof body.read !== 'boolean') {
    return errorResponse('VALIDATION_ERROR', 'read field must be a boolean', 400);
  }

  await connectDB();

  const notification = await Notification.findOneAndUpdate(
    {
      $or: [{ _id: id }, { notificationId: id }],
      userId: user!.id,
    },
    { read: body.read },
    { new: true }
  ).lean();

  if (!notification) {
    return errorResponse('NOT_FOUND', 'Notification not found', 404);
  }

  return successResponse(notification);
}

/**
 * DELETE /api/notifications/[id]
 * Delete a notification
 */
export async function DELETE(req: NextRequest, context: RouteContext) {
  const { error, user } = await requireAuth();
  if (error) return error;

  const { id } = await context.params;
  await connectDB();

  const result = await Notification.deleteOne({
    $or: [{ _id: id }, { notificationId: id }],
    userId: user!.id,
  });

  if (result.deletedCount === 0) {
    return errorResponse('NOT_FOUND', 'Notification not found', 404);
  }

  return successResponse({ deleted: true });
}
