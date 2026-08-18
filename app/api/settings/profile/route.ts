import { NextRequest } from 'next/server';
import { z } from 'zod';
import connectDB from '@/lib/db';
import User from '@/models/User';
import { requireAuth } from '@/lib/utils/roleGuard';
import { successResponse, errorResponse } from '@/lib/utils/apiResponse';

const profileUpdateSchema = z.object({
  fullName: z.string().min(2).max(100).optional(),
  email: z.string().email().optional(),
  phone: z.string().max(20).optional(),
});

/**
 * GET /api/settings/profile
 * Get the current user's profile
 */
export async function GET() {
  const { error, user } = await requireAuth();
  if (error) return error;

  await connectDB();

  const profile = await User.findById(user!.id)
    .select('-password')
    .lean();

  if (!profile) {
    return errorResponse('NOT_FOUND', 'User not found', 404);
  }

  return successResponse(profile);
}

/**
 * PATCH /api/settings/profile
 * Update the current user's profile
 */
export async function PATCH(req: NextRequest) {
  const { error, user } = await requireAuth();
  if (error) return error;

  const body = await req.json();
  const parsed = profileUpdateSchema.safeParse(body);

  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    parsed.error.errors.forEach((e) => {
      fieldErrors[e.path.join('.')] = e.message;
    });
    return errorResponse('VALIDATION_ERROR', 'Invalid profile data', 400, fieldErrors);
  }

  await connectDB();

  // Check email uniqueness if changing email
  if (parsed.data.email) {
    const existing = await User.findOne({
      email: parsed.data.email.toLowerCase(),
      _id: { $ne: user!.id },
    });
    if (existing) {
      return errorResponse('CONFLICT', 'Email already in use', 409);
    }
  }

  const updateData: Record<string, unknown> = {};
  if (parsed.data.fullName) updateData.fullName = parsed.data.fullName;
  if (parsed.data.email) updateData.email = parsed.data.email.toLowerCase();
  if (parsed.data.phone !== undefined) updateData.phone = parsed.data.phone;

  const updatedUser = await User.findByIdAndUpdate(
    user!.id,
    { $set: updateData },
    { new: true }
  )
    .select('-password')
    .lean();

  return successResponse(updatedUser);
}
