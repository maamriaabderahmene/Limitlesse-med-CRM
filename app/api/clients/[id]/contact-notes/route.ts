import { NextRequest } from 'next/server';
import mongoose from 'mongoose';
import connectDB from '@/lib/db';
import ContactNote from '@/models/ContactNote';
import { requireAuth } from '@/lib/utils/roleGuard';
import { successResponse, errorResponse, paginatedResponse } from '@/lib/utils/apiResponse';
import { genContactNoteId } from '@/lib/utils/idGen';

function isValidObjectId(id: string): boolean {
  return mongoose.Types.ObjectId.isValid(id) && new mongoose.Types.ObjectId(id).toString() === id;
}

export async function GET(req: NextRequest, { params }: { params: { id: string } }) {
  const { error } = await requireAuth();
  if (error) return error;

  try {
    const { id } = params;
    if (!isValidObjectId(id)) {
      return errorResponse('VALIDATION_ERROR', 'Invalid client ID', 400);
    }

    await connectDB();
    const page = Math.max(1, Number(req.nextUrl.searchParams.get('page')) || 1);
    const limit = Math.min(100, Number(req.nextUrl.searchParams.get('limit')) || 50);
    const skip = (page - 1) * limit;

    const filter = { clientId: new mongoose.Types.ObjectId(id) };
    const [notes, total] = await Promise.all([
      ContactNote.find(filter)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .populate('createdBy', 'fullName')
        .lean(),
      ContactNote.countDocuments(filter),
    ]);

    return paginatedResponse(notes, total, page, limit);
  } catch (err) {
    return errorResponse('INTERNAL', err instanceof Error ? err.message : 'Failed to load notes', 500);
  }
}

export async function POST(req: NextRequest, { params }: { params: { id: string } }) {
  const { error, user } = await requireAuth();
  if (error) return error;

  try {
    const { id } = params;
    if (!isValidObjectId(id)) {
      return errorResponse('VALIDATION_ERROR', 'Invalid client ID', 400);
    }

    const body = await req.json();
    if (!body.note || !body.note.trim()) {
      return errorResponse('VALIDATION_ERROR', 'Note is required', 400);
    }

    await connectDB();

    const note = await ContactNote.create({
      noteId: genContactNoteId(),
      clientId: new mongoose.Types.ObjectId(id),
      note: body.note.trim(),
      createdBy: user!.id,
      updatedBy: user!.id,
    });

    return successResponse(note, undefined, 201);
  } catch (err) {
    return errorResponse('INTERNAL', err instanceof Error ? err.message : 'Failed to create note', 500);
  }
}
