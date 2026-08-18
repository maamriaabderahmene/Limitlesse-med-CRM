import { NextRequest } from 'next/server';
import connectDB from '@/lib/db';
import Assignment from '@/models/Assignment';
import Business from '@/models/Business';
import User from '@/models/User';
import { requireRole } from '@/lib/utils/roleGuard';
import { successResponse, errorResponse, paginatedResponse } from '@/lib/utils/apiResponse';
import { bulkAssignSchema } from '@/lib/validators/assignment';
import { createAuditLog } from '@/lib/audit';
import { createNotification } from '@/lib/notifications';
import { AuditAction, TargetType, Role, NotificationType } from '@/types';

export async function GET(req: NextRequest) {
  const { error } = await requireRole(Role.ADMIN);
  if (error) return error;

  await connectDB();
  const page = Number(req.nextUrl.searchParams.get('page') || '1');
  const limit = Number(req.nextUrl.searchParams.get('limit') || '20');
  const skip = (page - 1) * limit;

  const [assignments, total] = await Promise.all([
    Assignment.find()
      .populate('assignedTo', 'fullName userId role')
      .populate('assignedBy', 'fullName userId')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    Assignment.countDocuments(),
  ]);

  return paginatedResponse(assignments, total, page, limit);
}

export async function POST(req: NextRequest) {
  const { error, user } = await requireRole(Role.ADMIN);
  if (error) return error;

  const body = await req.json();
  const parsed = bulkAssignSchema.safeParse(body);
  if (!parsed.success) {
    return errorResponse('VALIDATION_ERROR', 'Invalid assignment data', 400);
  }

  await connectDB();

  const targetUser = await User.findById(parsed.data.assignedTo).lean();
  if (!targetUser || !targetUser.isActive) {
    return errorResponse('UNPROCESSABLE', 'Target user is inactive or not found', 422);
  }

  const assignedRole = targetUser.role;
  if (assignedRole !== Role.CC && assignedRole !== Role.COMMERCIAL) {
    return errorResponse('UNPROCESSABLE', 'Can only assign to CC or COMMERCIAL workers', 422);
  }

  // Update all businesses
  const updateResult = await Business.updateMany(
    { _id: { $in: parsed.data.businessIds } },
    {
      $set: {
        assignedTo: targetUser._id,
        assignedRole,
        assignedAt: new Date(),
        assignedBy: user!.id,
      },
    }
  );

  if (updateResult.matchedCount !== parsed.data.businessIds.length) {
    console.warn(
      `Bulk assign partial match: ${updateResult.matchedCount} matched / ${parsed.data.businessIds.length} IDs sent`
    );
  }

  // Create assignment record
  const assignment = await Assignment.create({
    businessIds: parsed.data.businessIds,
    assignedTo: targetUser._id,
    assignedRole,
    assignedBy: user!.id,
  });

  await createAuditLog({
    actorId: user!.id,
    action: AuditAction.ASSIGN,
    targetType: TargetType.ASSIGNMENT,
    targetId: assignment._id.toString(),
    payload: {
      assignedTo: targetUser.userId,
      businessCount: parsed.data.businessIds.length,
    },
  });

  await createNotification({
    userId: targetUser._id.toString(),
    type: NotificationType.ASSIGNED,
    title: 'New businesses assigned',
    body: `${parsed.data.businessIds.length} business(es) have been assigned to you.`,
    metadata: { businessIds: parsed.data.businessIds, assignedBy: user!.id },
  });

  return successResponse(
    { assignment, updatedCount: updateResult.modifiedCount },
    undefined,
    201
  );
}
