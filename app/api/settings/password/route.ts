import { NextRequest } from 'next/server';
import { z } from 'zod';
import bcrypt from 'bcryptjs';
import connectDB from '@/lib/db';
import User from '@/models/User';
import { requireAuth } from '@/lib/utils/roleGuard';
import { successResponse, errorResponse } from '@/lib/utils/apiResponse';

const passwordChangeSchema = z.object({
  currentPassword: z.string().min(1, 'Current password is required'),
  newPassword: z.string().min(8, 'Password must be at least 8 characters'),
});

/**
 * PATCH /api/settings/password
 * Change the current user's password
 */
export async function PATCH(req: NextRequest) {
  const { error, user } = await requireAuth();
  if (error) return error;

  const body = await req.json();
  const parsed = passwordChangeSchema.safeParse(body);

  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    parsed.error.errors.forEach((e) => {
      fieldErrors[e.path.join('.')] = e.message;
    });
    return errorResponse('VALIDATION_ERROR', 'Invalid password data', 400, fieldErrors);
  }

  await connectDB();

  // Get user with password
  const dbUser = await User.findById(user!.id).select('+password');
  if (!dbUser) {
    return errorResponse('NOT_FOUND', 'User not found', 404);
  }

  // Verify current password
  const isValid = await bcrypt.compare(parsed.data.currentPassword, dbUser.password);
  if (!isValid) {
    return errorResponse('UNAUTHORIZED', 'Current password is incorrect', 401);
  }

  // Hash new password
  const hashedPassword = await bcrypt.hash(parsed.data.newPassword, 12);

  // Update password
  await User.findByIdAndUpdate(user!.id, {
    $set: { password: hashedPassword },
  });

  return successResponse({ 
    success: true,
    message: 'Password changed successfully' 
  });
}
