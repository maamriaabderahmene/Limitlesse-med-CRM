import { NextRequest } from 'next/server';
import mongoose from 'mongoose';
import connectDB from '@/lib/db';
import SocialPost from '@/models/SocialPost';
import SocialPostComment from '@/models/SocialPostComment';
import { requireAuth } from '@/lib/utils/roleGuard';
import { successResponse, errorResponse } from '@/lib/utils/apiResponse';
import { commentSchema } from '@/lib/validators/social';

const AUTHOR_POPULATE = { path: 'authorId', select: 'fullName email' };

function isValidObjectId(id: string): boolean {
  return mongoose.Types.ObjectId.isValid(id) && new mongoose.Types.ObjectId(id).toString() === id;
}

export async function GET(req: NextRequest, { params }: { params: { postId: string } }) {
  const { error } = await requireAuth();
  if (error) return error;

  try {
    const { postId } = params;
    if (!isValidObjectId(postId)) {
      return errorResponse('VALIDATION_ERROR', 'Invalid post ID format', 400);
    }

    await connectDB();
    const comments = await SocialPostComment.find({ postId })
      .populate(AUTHOR_POPULATE)
      .sort({ createdAt: 1 })
      .lean();

    const mapped = comments.map((c) => ({
      ...c,
      author: c.authorId,
      authorId: String(c.authorId._id ?? c.authorId),
    }));

    return successResponse(mapped);
  } catch (err) {
    return errorResponse('INTERNAL', err instanceof Error ? err.message : 'Failed to load comments', 500);
  }
}

export async function POST(req: NextRequest, { params }: { params: { postId: string } }) {
  const { error, user } = await requireAuth();
  if (error) return error;

  try {
    const { postId } = params;
    if (!isValidObjectId(postId)) {
      return errorResponse('VALIDATION_ERROR', 'Invalid post ID format', 400);
    }

    const body = await req.json();
    const parsed = commentSchema.safeParse(body);
    if (!parsed.success) {
      return errorResponse('VALIDATION_ERROR', 'Invalid comment data', 400, parsed.error.flatten().fieldErrors as Record<string, string>);
    }

    await connectDB();
    const post = await SocialPost.findById(postId).select('_id').lean();
    if (!post) {
      return errorResponse('NOT_FOUND', 'Post not found', 404);
    }

    const comment = await SocialPostComment.create({
      postId,
      authorId: user!.id,
      text: parsed.data.text,
    });

    const populated = await comment.populate(AUTHOR_POPULATE);
    return successResponse({
      ...populated.toObject(),
      author: populated.authorId,
      authorId: String(populated.authorId._id ?? populated.authorId),
    }, undefined, 201);
  } catch (err) {
    return errorResponse('INTERNAL', err instanceof Error ? err.message : 'Failed to create comment', 500);
  }
}