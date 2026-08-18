import { NextRequest } from 'next/server';
import connectDB from '@/lib/db';
import ContactNote from '@/models/ContactNote';
import { requireAuth } from '@/lib/utils/roleGuard';
import { successResponse, errorResponse } from '@/lib/utils/apiResponse';

export async function PATCH(req: NextRequest, { params }: { params: { id: string; noteId: string } }) {
  const { error, user } = await requireAuth();
  if (error) return error;

  try {
    const { noteId } = params;
    const body = await req.json();
    if (!body.note || !body.note.trim()) {
      return errorResponse('VALIDATION_ERROR', 'Note is required', 400);
    }

    await connectDB();
    const note = await ContactNote.findOneAndUpdate(
      { noteId },
      { $set: { note: body.note.trim(), updatedBy: user!.id } },
      { new: true }
    ).lean();

    if (!note) {
      return errorResponse('NOT_FOUND', 'Note not found', 404);
    }

    return successResponse(note);
  } catch (err) {
    return errorResponse('INTERNAL', err instanceof Error ? err.message : 'Failed to update note', 500);
  }
}

export async function DELETE(req: NextRequest, { params }: { params: { id: string; noteId: string } }) {
  const { error } = await requireAuth();
  if (error) return error;

  try {
    const { noteId } = params;
    await connectDB();
    const note = await ContactNote.findOneAndDelete({ noteId }).lean();
    if (!note) {
      return errorResponse('NOT_FOUND', 'Note not found', 404);
    }

    return successResponse({ message: 'Note deleted' });
  } catch (err) {
    return errorResponse('INTERNAL', err instanceof Error ? err.message : 'Failed to delete note', 500);
  }
}
