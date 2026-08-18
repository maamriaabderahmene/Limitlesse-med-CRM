import { NextRequest } from 'next/server';
import connectDB from '@/lib/db';
import Survey from '@/models/Survey';
import { requireAuth } from '@/lib/utils/roleGuard';
import { successResponse, errorResponse } from '@/lib/utils/apiResponse';
import { Role, SurveyStatus } from '@/types';

export async function POST(req: NextRequest, { params }: { params: { id: string } }) {
  const { error, user } = await requireAuth();
  if (error) return error;

  await connectDB();

  const survey = await Survey.findOne({ surveyId: params.id });

  if (!survey) {
    return errorResponse('NOT_FOUND', 'Survey not found', 404);
  }

  if (user!.role !== Role.ADMIN && survey.createdBy.toString() !== user!.id) {
    return errorResponse('FORBIDDEN', 'Access denied', 403);
  }

  if (survey.status !== 'DRAFT') {
    return errorResponse('VALIDATION_ERROR', 'Only draft surveys can be published.', 400);
  }

  survey.status = SurveyStatus.PUBLISHED;
  survey.publishedAt = new Date();
  await survey.save();

  return successResponse(survey);
}
