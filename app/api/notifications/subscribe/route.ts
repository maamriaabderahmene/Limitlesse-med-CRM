import { NextRequest } from 'next/server';
import { z } from 'zod';
import connectDB from '@/lib/db';
import PushSubscription from '@/models/PushSubscription';
import { requireAuth } from '@/lib/utils/roleGuard';
import { successResponse, errorResponse } from '@/lib/utils/apiResponse';

const subscriptionSchema = z.object({
  endpoint: z.string().url(),
  keys: z.object({
    p256dh: z.string().min(1),
    auth: z.string().min(1),
  }),
  userAgent: z.string().optional(),
});

/**
 * POST /api/notifications/subscribe
 * Save a push notification subscription for the authenticated user
 */
export async function POST(req: NextRequest) {
  const { error, user } = await requireAuth();
  if (error) return error;

  const body = await req.json();
  const parsed = subscriptionSchema.safeParse(body);

  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    parsed.error.errors.forEach((e) => {
      fieldErrors[e.path.join('.')] = e.message;
    });
    return errorResponse('VALIDATION_ERROR', 'Invalid subscription data', 400, fieldErrors);
  }

  await connectDB();

  // Upsert the subscription (update if endpoint exists, create if not)
  const subscription = await PushSubscription.findOneAndUpdate(
    { endpoint: parsed.data.endpoint },
    {
      userId: user!.id,
      endpoint: parsed.data.endpoint,
      keys: parsed.data.keys,
      userAgent: parsed.data.userAgent || req.headers.get('user-agent') || null,
    },
    { upsert: true, new: true }
  ).lean();

  return successResponse({ 
    subscribed: true,
    subscriptionId: subscription._id 
  }, undefined, 201);
}

/**
 * DELETE /api/notifications/subscribe
 * Remove a push notification subscription
 */
export async function DELETE(req: NextRequest) {
  const { error, user } = await requireAuth();
  if (error) return error;

  const body = await req.json();
  
  if (!body.endpoint || typeof body.endpoint !== 'string') {
    return errorResponse('VALIDATION_ERROR', 'endpoint is required', 400);
  }

  await connectDB();

  const result = await PushSubscription.deleteOne({
    userId: user!.id,
    endpoint: body.endpoint,
  });

  return successResponse({ 
    unsubscribed: result.deletedCount > 0 
  });
}
