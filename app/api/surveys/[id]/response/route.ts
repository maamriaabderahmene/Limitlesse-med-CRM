import { NextRequest } from 'next/server';
import connectDB from '@/lib/db';
import Survey from '@/models/Survey';
import SurveyResponse from '@/models/SurveyResponse';
import { requireAuth } from '@/lib/utils/roleGuard';
import { errorResponse, successResponse } from '@/lib/utils/apiResponse';
import { Role } from '@/types';

export async function GET(_req: NextRequest, { params }: { params: { id: string } }) {
  const { error, user } = await requireAuth();
  if (error) return error;

  await connectDB();

  const survey = await Survey
    .findOne({ surveyId: params.id })
    .populate('surveyTypeId', 'title description questions')
    .lean();
  if (!survey) {
    return errorResponse('NOT_FOUND', 'Survey not found', 404);
  }

  if (user!.role !== Role.ADMIN && survey.createdBy.toString() !== user!.id) {
    return errorResponse('FORBIDDEN', 'Access denied', 403);
  }

  const response = await SurveyResponse
    .findOne({ surveyId: survey._id })
    .sort({ submittedAt: -1 })
    .lean();

  return successResponse({ survey, response: response ?? null });
}
