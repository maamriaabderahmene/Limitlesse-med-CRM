import { NextRequest } from 'next/server';
import { z } from 'zod';
import connectDB from '@/lib/db';
import User from '@/models/User';
import { requireAuth } from '@/lib/utils/roleGuard';
import { successResponse, errorResponse } from '@/lib/utils/apiResponse';

const preferencesSchema = z.object({
  theme: z.enum(['light', 'dark', 'system']).optional(),
  language: z.enum(['en', 'fr', 'ar']).optional(),
  timezone: z.string().optional(),
  notifications: z.object({
    browser: z.boolean().optional(),
    email: z.boolean().optional(),
    taskAssigned: z.boolean().optional(),
    statusChanged: z.boolean().optional(),
    clientAssigned: z.boolean().optional(),
    autoAbsent: z.boolean().optional(),
    systemAlerts: z.boolean().optional(),
  }).optional(),
});

/**
 * GET /api/settings/preferences
 * Get user preferences
 */
export async function GET() {
  const { error, user } = await requireAuth();
  if (error) return error;

  await connectDB();

  const dbUser = await User.findById(user!.id)
    .select('preferences')
    .lean();

  // Return default preferences if none exist
  const defaults = {
    theme: 'system',
    language: 'en',
    timezone: 'Africa/Algiers',
    notifications: {
      browser: true,
      email: false,
      taskAssigned: true,
      statusChanged: true,
      clientAssigned: true,
      autoAbsent: true,
      systemAlerts: true,
    },
  };

  return successResponse((dbUser as Record<string, unknown>)?.preferences || defaults);
}

/**
 * PATCH /api/settings/preferences
 * Update user preferences
 */
export async function PATCH(req: NextRequest) {
  const { error, user } = await requireAuth();
  if (error) return error;

  const body = await req.json();
  const parsed = preferencesSchema.safeParse(body);

  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    parsed.error.errors.forEach((e) => {
      fieldErrors[e.path.join('.')] = e.message;
    });
    return errorResponse('VALIDATION_ERROR', 'Invalid preferences data', 400, fieldErrors);
  }

  await connectDB();

  // Build update object with dot notation for nested fields
  const updateData: Record<string, unknown> = {};
  if (parsed.data.theme) updateData['preferences.theme'] = parsed.data.theme;
  if (parsed.data.language) updateData['preferences.language'] = parsed.data.language;
  if (parsed.data.timezone) updateData['preferences.timezone'] = parsed.data.timezone;
  if (parsed.data.notifications) {
    Object.entries(parsed.data.notifications).forEach(([key, value]) => {
      if (value !== undefined) {
        updateData[`preferences.notifications.${key}`] = value;
      }
    });
  }

  const updatedUser = await User.findByIdAndUpdate(
    user!.id,
    { $set: updateData },
    { new: true }
  )
    .select('preferences')
    .lean();

  return successResponse((updatedUser as Record<string, unknown>)?.preferences);
}
