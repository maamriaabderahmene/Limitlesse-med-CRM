import { NextRequest } from 'next/server';
import mongoose from 'mongoose';
import connectDB from '@/lib/db';
import SocialPostComment from '@/models/SocialPostComment';
import { requireRole } from '@/lib/utils/roleGuard';
import { successResponse, errorResponse } from '@/lib/utils/apiResponse';
import { Role } from '@/types';

function isValidObjectId(id: string): boolean {
  return mongoose.Types.ObjectId.isValid(id) && new mongoose.Types.ObjectId(id).toString() === id;
}

export async function DELETE(req: NextRequest, { params }: { params: { postId: string; commentId: string } }) {
  const { error } = await requireRole(Role.ADMIN);
  if (error) return error;

  try {
    const { postId, commentId } = params;
    if (!isValidObjectId(postId) || !isValidObjectId(commentId)) {
      return errorResponse('VALIDATION_ERROR', 'Invalid ID format', 400);
    }

    await connectDB();
    const comment = await SocialPostComment.findOneAndDelete({ _id: commentId, postId });
    if (!comment) {
      return errorResponse('NOT_FOUND', 'Comment not found', 404);
    }

    return successResponse({ message: 'Comment deleted' });
  } catch (err) {
    return errorResponse('INTERNAL', err instanceof Error ? err.message : 'Failed to delete comment', 500);
  }
}