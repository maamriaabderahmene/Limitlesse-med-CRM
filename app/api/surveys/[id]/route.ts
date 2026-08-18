import { NextRequest } from 'next/server';
import connectDB from '@/lib/db';
import Survey from '@/models/Survey';
import SurveyType from '@/models/SurveyType';
import Client from '@/models/Client';
import { requireAuth } from '@/lib/utils/roleGuard';
import { successResponse, errorResponse } from '@/lib/utils/apiResponse';
import { Role } from '@/types';

void SurveyType;
void Client;

export async function GET(req: NextRequest, { params }: { params: { id: string } }) {
  const { error, user } = await requireAuth();
  if (error) return error;

  await connectDB();

  const survey = await Survey.findOne({ surveyId: params.id })
    .populate('surveyTypeId', 'title description questions steps surveyTypeId')
    .populate('clientId')
    .populate('createdBy', 'firstName lastName')
    .lean();

  if (!survey) {
    return errorResponse('NOT_FOUND', 'Survey not found', 404);
  }

  const createdByObj = survey.createdBy as { _id?: { toString(): string } } | null;
  const createdById = createdByObj?._id?.toString() ?? String(survey.createdBy);
  if (user!.role !== Role.ADMIN && createdById !== user!.id) {
    return errorResponse('FORBIDDEN', 'Access denied', 403);
  }

  return successResponse(survey);
}
