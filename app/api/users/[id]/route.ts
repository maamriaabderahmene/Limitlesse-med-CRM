import { NextRequest } from 'next/server';
import connectDB from '@/lib/db';
import User from '@/models/User';
import Session from '@/models/Session';
import { requireRole } from '@/lib/utils/roleGuard';
import { successResponse, errorResponse } from '@/lib/utils/apiResponse';
import { updateUserSchema } from '@/lib/validators/auth';
import { createAuditLog } from '@/lib/audit';
import { createNotification } from '@/lib/notifications';
import { AuditAction, TargetType, Role, NotificationType } from '@/types';
import bcrypt from 'bcryptjs';

export async function GET(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const { error } = await requireRole(Role.ADMIN);
    if (error) return error;

    const { id } = params;

    await connectDB();
    const user = await User.findById(id).select('-password').lean();
    if (!user) {
      return errorResponse('NOT_FOUND', 'User not found', 404);
    }

    return successResponse(user);
  } catch (err) {
    console.error('GET /api/users/[id] error:', err);
    return errorResponse('INTERNAL_ERROR', 'Failed to fetch user', 500);
  }
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const { error, user: admin } = await requireRole(Role.ADMIN);
    if (error) return error;

    const { id } = params;
    const body = await req.json();
    const parsed = updateUserSchema.safeParse(body);
    if (!parsed.success) {
      return errorResponse('VALIDATION_ERROR', 'Invalid update data', 400);
    }

    await connectDB();
    const targetUser = await User.findById(id);
    if (!targetUser) {
      return errorResponse('NOT_FOUND', 'User not found', 404);
    }

    const updates: Record<string, unknown> = { ...parsed.data };

    // Hash password if provided
    if (updates.password) {
      updates.password = await bcrypt.hash(updates.password as string, 12);
    }

    // If deactivating and user is present, force end session
    if (parsed.data.isActive === false && targetUser.isPresent) {
      await Session.findOneAndUpdate(
        { userId: id, isPresent: true },
        { $set: { isPresent: false, endedAt: new Date(), autoEnded: true } }
      );
      updates.isPresent = false;
      updates.currentSessionId = null;
    }

    const updated = await User.findByIdAndUpdate(id, { $set: updates }, { new: true }).select('-password');

    const action = parsed.data.isActive === false ? AuditAction.USER_DEACTIVATE : AuditAction.USER_UPDATE;
    await createAuditLog({
      actorId: admin!.id,
      action,
      targetType: TargetType.USER,
      targetId: targetUser.userId,
      payload: { updates: Object.keys(parsed.data) },
    });

    if (parsed.data.isActive === false) {
      await createNotification({
        userId: targetUser._id.toString(),
        type: NotificationType.USER_DEACTIVATED,
        title: 'Account deactivated',
        body: 'Your Limitlesse Med account has been deactivated. Contact your administrator.',
        metadata: { deactivatedBy: admin!.id },
      });
    }

    return successResponse(updated);
  } catch (err) {
    console.error('PATCH /api/users/[id] error:', err);
    return errorResponse('INTERNAL_ERROR', 'Failed to update user', 500);
  }
}
