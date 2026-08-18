import { NextRequest } from 'next/server';
import connectDB from '@/lib/db';
import Comment from '@/models/Comment';
import Business from '@/models/Business';
import { requireAuth } from '@/lib/utils/roleGuard';
import { successResponse, errorResponse, paginatedResponse } from '@/lib/utils/apiResponse';
import { createAuditLog } from '@/lib/audit';
import { AuditAction, TargetType } from '@/types';
import { notifyCommentAdded } from '@/lib/notifications';
import { z } from 'zod';

const commentSchema = z.object({
  text: z.string().min(1).max(2000),
});

export async function GET(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const { error } = await requireAuth();
    if (error) return error;

    const { id } = params;

    await connectDB();
    const page = Number(req.nextUrl.searchParams.get('page') || '1');
    const limit = Number(req.nextUrl.searchParams.get('limit') || '20');
    const skip = (page - 1) * limit;

    const [comments, total] = await Promise.all([
      Comment.find({ businessId: id })
        .populate('authorId', 'fullName userId role')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      Comment.countDocuments({ businessId: id }),
    ]);

    return paginatedResponse(comments, total, page, limit);
  } catch (err) {
    console.error('GET /api/businesses/[id]/comments error:', err);
    return errorResponse('INTERNAL_ERROR', 'Failed to fetch comments', 500);
  }
}

export async function POST(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const { error, user } = await requireAuth();
    if (error) return error;

    const { id } = params;
    const body = await req.json();
    const parsed = commentSchema.safeParse(body);
    if (!parsed.success) {
      return errorResponse('VALIDATION_ERROR', 'Invalid comment', 400);
    }

    await connectDB();
    const comment = await Comment.create({
      businessId: id,
      authorId: user!.id,
      text: parsed.data.text,
    });

    await createAuditLog({
      actorId: user!.id,
      action: AuditAction.COMMENT_CREATE,
      targetType: TargetType.COMMENT,
      targetId: comment._id.toString(),
      payload: { businessId: id, text: parsed.data.text },
    });

    const business = await Business.findById(id).select('businessName assignedTo').lean();
    if (business?.assignedTo) {
      const assignedUserId = business.assignedTo.toString();
      if (assignedUserId !== user!.id) {
        notifyCommentAdded({
          userId: assignedUserId,
          businessName: business.businessName,
          businessId: id,
          authorName: (user as Record<string, unknown>)?.fullName as string || 'Someone',
          commentPreview: parsed.data.text,
        }).catch(() => {});
      }
    }

    return successResponse(comment, undefined, 201);
  } catch (err) {
    console.error('POST /api/businesses/[id]/comments error:', err);
    return errorResponse('INTERNAL_ERROR', 'Failed to create comment', 500);
  }
}
