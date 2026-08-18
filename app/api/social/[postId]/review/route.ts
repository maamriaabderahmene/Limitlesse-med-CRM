import { NextRequest } from 'next/server';
import mongoose from 'mongoose';
import connectDB from '@/lib/db';
import SocialPost from '@/models/SocialPost';
import { requireRole } from '@/lib/utils/roleGuard';
import { successResponse, errorResponse } from '@/lib/utils/apiResponse';
import { reviewSocialPostSchema } from '@/lib/validators/social';
import { Role, SocialPostStatus } from '@/types';

function isValidObjectId(id: string): boolean {
  return mongoose.Types.ObjectId.isValid(id) && new mongoose.Types.ObjectId(id).toString() === id;
}

export async function POST(req: NextRequest, { params }: { params: { postId: string } }) {
  const { error, user } = await requireRole(Role.ADMIN);
  if (error) return error;

  try {
    const { postId } = params;
    if (!isValidObjectId(postId)) {
      return errorResponse('VALIDATION_ERROR', 'Invalid post ID format', 400);
    }

    const body = await req.json();
    const parsed = reviewSocialPostSchema.safeParse(body);
    if (!parsed.success) {
      return errorResponse('VALIDATION_ERROR', 'Invalid review data', 400, parsed.error.flatten().fieldErrors as Record<string, string>);
    }

    await connectDB();
    const post = await SocialPost.findById(postId);
    if (!post) {
      return errorResponse('NOT_FOUND', 'Post not found', 404);
    }

    const latest = post.versions[post.versions.length - 1];
    if (latest.status !== SocialPostStatus.IN_REVIEW) {
      return errorResponse('FORBIDDEN', 'Only IN_REVIEW posts can be reviewed', 403);
    }

    latest.reviewedBy = new mongoose.Types.ObjectId(user!.id);
    latest.reviewNote = parsed.data.reviewNote ? parsed.data.reviewNote : null;

    if (parsed.data.action === 'approve') {
      latest.status = SocialPostStatus.PUBLISHED;
      latest.publishedAt = new Date();
      latest.facebookUrl = parsed.data.facebookUrl ? parsed.data.facebookUrl : null;
      latest.facebookPostId = parsed.data.facebookPostId ? parsed.data.facebookPostId : null;
    } else {
      latest.status = SocialPostStatus.DRAFT;
      latest.submittedAt = null;
    }

    await post.save();
    return successResponse(post);
  } catch (err) {
    return errorResponse('INTERNAL', err instanceof Error ? err.message : 'Failed to review post', 500);
  }
}