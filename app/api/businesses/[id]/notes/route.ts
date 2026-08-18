import { NextRequest } from 'next/server';
import connectDB from '@/lib/db';
import Note from '@/models/Note';
import { requireAuth } from '@/lib/utils/roleGuard';
import { successResponse, errorResponse, paginatedResponse } from '@/lib/utils/apiResponse';
import { createAuditLog } from '@/lib/audit';
import { AuditAction, TargetType } from '@/types';
import { z } from 'zod';

const noteSchema = z.object({
  title: z.string().min(1).max(200),
  body: z.string().max(5000).optional().default(''),
  color: z.string().optional().default('default'),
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

    const [notes, total] = await Promise.all([
      Note.find({ businessId: id })
        .populate('authorId', 'fullName userId role')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      Note.countDocuments({ businessId: id }),
    ]);

    return paginatedResponse(notes, total, page, limit);
  } catch (err) {
    console.error('GET /api/businesses/[id]/notes error:', err);
    return errorResponse('INTERNAL_ERROR', 'Failed to fetch notes', 500);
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
    const parsed = noteSchema.safeParse(body);
    if (!parsed.success) {
      return errorResponse('VALIDATION_ERROR', 'Invalid note', 400);
    }

    await connectDB();
    const note = await Note.create({
      businessId: id,
      authorId: user!.id,
      ...parsed.data,
    });

    await createAuditLog({
      actorId: user!.id,
      action: AuditAction.NOTE_CREATE,
      targetType: TargetType.NOTE,
      targetId: note._id.toString(),
      payload: { businessId: id, title: parsed.data.title },
    });

    return successResponse(note, undefined, 201);
  } catch (err) {
    console.error('POST /api/businesses/[id]/notes error:', err);
    return errorResponse('INTERNAL_ERROR', 'Failed to create note', 500);
  }
}
