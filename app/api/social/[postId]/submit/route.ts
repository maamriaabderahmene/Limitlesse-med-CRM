import { NextRequest } from 'next/server';
import mongoose from 'mongoose';
import connectDB from '@/lib/db';
import SocialPost from '@/models/SocialPost';
import { requireAuth } from '@/lib/utils/roleGuard';
import { successResponse, errorResponse } from '@/lib/utils/apiResponse';
import { SocialPostStatus } from '@/types';

function isValidObjectId(id: string): boolean {
  return mongoose.Types.ObjectId.isValid(id) && new mongoose.Types.ObjectId(id).toString() === id;
}

export async function POST(req: NextRequest, { params }: { params: { postId: string } }) {
  const { error, user } = await requireAuth();
  if (error) return error;

  try {
    const { postId } = params;
    if (!isValidObjectId(postId)) {
      return errorResponse('VALIDATION_ERROR', 'Invalid post ID format', 400);
    }

    await connectDB();
    const post = await SocialPost.findById(postId);
    if (!post) {
      return errorResponse('NOT_FOUND', 'Post not found', 404);
    }

    if (String(post.createdBy) !== user!.id) {
      return errorResponse('FORBIDDEN', 'Only the author can submit this post for review', 403);
    }

    const latest = post.versions[post.versions.length - 1];
    if (latest.status !== SocialPostStatus.DRAFT) {
      return errorResponse('FORBIDDEN', 'Only DRAFT posts can be submitted for review', 403);
    }

    latest.status = SocialPostStatus.IN_REVIEW;
    latest.submittedAt = new Date();
    await post.save();

    return successResponse(post);
  } catch (err) {
    return errorResponse('INTERNAL', err instanceof Error ? err.message : 'Failed to submit post', 500);
  }
}