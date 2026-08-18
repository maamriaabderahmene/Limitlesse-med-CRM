import { NextRequest } from 'next/server';
import connectDB from '@/lib/db';
import Survey from '@/models/Survey';
import { requireRole } from '@/lib/utils/roleGuard';
import { successResponse, errorResponse } from '@/lib/utils/apiResponse';
import { Role } from '@/types';

export async function PATCH(req: NextRequest, { params }: { params: { id: string } }) {
  const { error, user } = await requireRole(Role.ADMIN, Role.CC, Role.COMMERCIAL);
  if (error) return error;

  // Non-admin users can only update their own surveys
  if (user!.role !== Role.ADMIN) {
    const own = await Survey.findOne({ surveyId: params.id, createdBy: user!.id }).select('_id').lean();
    if (!own) return errorResponse('FORBIDDEN', 'You can only update your own surveys', 403);
  }

  await connectDB();

  const body = await req.json();

  if (!body.status || !['DRAFT', 'PUBLISHED', 'CLOSED', 'EXPIRED'].includes(body.status)) {
    return errorResponse('VALIDATION_ERROR', 'Invalid status', 400);
  }

  const update: Record<string, unknown> = { status: body.status };
  if (body.status === 'PUBLISHED') update.publishedAt = new Date();
  if (body.status === 'CLOSED')    update.closedAt = new Date();

  const survey = await Survey.findOneAndUpdate(
    { surveyId: params.id },
    { $set: update },
    { new: true }
  ).lean();

  if (!survey) {
    return errorResponse('NOT_FOUND', 'Survey not found', 404);
  }

  return successResponse(survey);
}
