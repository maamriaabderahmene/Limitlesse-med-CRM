import { NextRequest } from 'next/server';
import mongoose from 'mongoose';
import connectDB from '@/lib/db';
import SocialPost from '@/models/SocialPost';
import { requireAuth } from '@/lib/utils/roleGuard';
import { successResponse, errorResponse, paginatedResponse } from '@/lib/utils/apiResponse';
import { createSocialPostSchema, socialPostQuerySchema } from '@/lib/validators/social';
import { genSocialPostId } from '@/lib/utils/idGen';
import { SocialPostStatus } from '@/types';

const AUTHOR_POPULATE = { path: 'createdBy', select: 'fullName email' };

export async function GET(req: NextRequest) {
  const { error } = await requireAuth();
  if (error) return error;

  try {
    const params = Object.fromEntries(req.nextUrl.searchParams);
    const parsed = socialPostQuerySchema.safeParse(params);
    if (!parsed.success) {
      return errorResponse('VALIDATION_ERROR', 'Invalid query parameters', 400);
    }

    await connectDB();
    const { page, limit, status } = parsed.data;

    const filter: Record<string, unknown> = {};
    if (status) filter['versions.status'] = status;

    const skip = (page - 1) * limit;
    const [posts, total] = await Promise.all([
      SocialPost.find(filter)
        .populate(AUTHOR_POPULATE)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      SocialPost.countDocuments(filter),
    ]);

    const mapped = posts.map((p) => ({
      ...p,
      author: p.createdBy,
      createdBy: String(p.createdBy._id ?? p.createdBy),
      versions: p.versions.map((v: Record<string, unknown>) => ({
        ...v,
        reviewedBy: v.reviewedBy ? String(v.reviewedBy) : null,
      })),
    }));

    return paginatedResponse(mapped, total, page, limit);
  } catch (err) {
    return errorResponse('INTERNAL', err instanceof Error ? err.message : 'Failed to load social posts', 500);
  }
}

export async function POST(req: NextRequest) {
  const { error, user } = await requireAuth();
  if (error) return error;

  try {
    const body = await req.json();
    const parsed = createSocialPostSchema.safeParse(body);
    if (!parsed.success) {
      return errorResponse('VALIDATION_ERROR', 'Invalid post data', 400, parsed.error.flatten().fieldErrors as Record<string, string>);
    }

    await connectDB();

    const post = await SocialPost.create({
      postId: genSocialPostId(),
      title: parsed.data.title ?? null,
      createdBy: new mongoose.Types.ObjectId(user!.id),
      versions: [
        {
          versionNumber: 1,
          caption: parsed.data.caption,
          images: parsed.data.images,
          status: SocialPostStatus.DRAFT,
          submittedAt: null,
          reviewedBy: null,
          reviewNote: null,
          publishedAt: null,
          facebookUrl: null,
          facebookPostId: null,
        },
      ],
    });

    const populated = await post.populate(AUTHOR_POPULATE);
    return successResponse(populated, undefined, 201);
  } catch (err) {
    return errorResponse('INTERNAL', err instanceof Error ? err.message : 'Failed to create post', 500);
  }
}