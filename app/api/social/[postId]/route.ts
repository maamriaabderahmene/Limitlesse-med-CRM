import { NextRequest } from 'next/server';
import mongoose from 'mongoose';
import connectDB from '@/lib/db';
import SocialPost from '@/models/SocialPost';
import { requireAuth } from '@/lib/utils/roleGuard';
import { successResponse, errorResponse } from '@/lib/utils/apiResponse';
import { updateSocialPostSchema } from '@/lib/validators/social';
import { SocialPostStatus } from '@/types';

const AUTHOR_POPULATE = { path: 'createdBy', select: 'fullName email' };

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
    const post = await SocialPost.findById(postId).populate(AUTHOR_POPULATE).lean();
    if (!post) {
      return errorResponse('NOT_FOUND', 'Post not found', 404);
    }

    return successResponse({
      ...post,
      author: post.createdBy,
      createdBy: String(post.createdBy._id ?? post.createdBy),
      versions: post.versions.map((v: Record<string, unknown>) => ({
        ...v,
        reviewedBy: v.reviewedBy ? String(v.reviewedBy) : null,
      })),
    });
  } catch (err) {
    return errorResponse('INTERNAL', err instanceof Error ? err.message : 'Failed to load post', 500);
  }
}

export async function PATCH(req: NextRequest, { params }: { params: { postId: string } }) {
  const { error, user } = await requireAuth();
  if (error) return error;

  try {
    const { postId } = params;
    if (!isValidObjectId(postId)) {
      return errorResponse('VALIDATION_ERROR', 'Invalid post ID format', 400);
    }

    const body = await req.json();
    const parsed = updateSocialPostSchema.safeParse(body);
    if (!parsed.success) {
      return errorResponse('VALIDATION_ERROR', 'Invalid post data', 400, parsed.error.flatten().fieldErrors as Record<string, string>);
    }

    await connectDB();
    const post = await SocialPost.findById(postId);
    if (!post) {
      return errorResponse('NOT_FOUND', 'Post not found', 404);
    }

    if (String(post.createdBy) !== user!.id) {
      return errorResponse('FORBIDDEN', 'Only the author can edit this post', 403);
    }

    const latest = post.versions[post.versions.length - 1];
    if (latest.status !== SocialPostStatus.DRAFT) {
      return errorResponse('FORBIDDEN', 'Only DRAFT posts can be edited', 403);
    }

    if (parsed.data.title !== undefined) post.title = parsed.data.title;

    const hasContent =
      (parsed.data.caption !== undefined && parsed.data.caption.trim().length > 0) ||
      (parsed.data.images !== undefined && parsed.data.images.length > 0);
    const changed =
      parsed.data.caption !== undefined || parsed.data.images !== undefined;

    if (changed) {
      if (!hasContent) {
        return errorResponse('VALIDATION_ERROR', 'Provide a caption or at least one image', 400);
      }

      post.versions.push({
        versionNumber: latest.versionNumber + 1,
        caption: parsed.data.caption ?? latest.caption,
        images: parsed.data.images ?? latest.images,
        status: SocialPostStatus.DRAFT,
        submittedAt: null,
        reviewedBy: null,
        reviewNote: null,
        publishedAt: null,
        facebookUrl: null,
        facebookPostId: null,
        createdAt: new Date(),
      });
    }

    await post.save();
    const populated = await post.populate(AUTHOR_POPULATE);
    return successResponse({
      ...populated.toObject(),
      author: populated.createdBy,
      createdBy: String(populated.createdBy._id ?? populated.createdBy),
    });
  } catch (err) {
    return errorResponse('INTERNAL', err instanceof Error ? err.message : 'Failed to update post', 500);
  }
}