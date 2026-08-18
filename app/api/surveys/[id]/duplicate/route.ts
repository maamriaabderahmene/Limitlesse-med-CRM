import { NextRequest } from 'next/server';
import connectDB from '@/lib/db';
import Survey from '@/models/Survey';
import SurveyType from '@/models/SurveyType';
import { requireAuth } from '@/lib/utils/roleGuard';
import { successResponse, errorResponse } from '@/lib/utils/apiResponse';
import { createAuditLog } from '@/lib/audit';
import { genSurveyId, genPublicSlug } from '@/lib/utils/idGen';
import { AuditAction, TargetType } from '@/types';

export async function POST(req: NextRequest, { params }: { params: { id: string } }) {
  const { error, user } = await requireAuth();
  if (error) return error;

  await connectDB();

  const source = await Survey.findOne({ surveyId: params.id }).lean();
  if (!source) {
    return errorResponse('NOT_FOUND', 'Survey not found', 404);
  }

  const surveyType = await SurveyType.findById(source.surveyTypeId).lean();
  if (!surveyType || !surveyType.isActive) {
    return errorResponse('BAD_REQUEST', 'Linked survey type is inactive or missing.', 400);
  }

  const newSurvey = await Survey.create({
    surveyId:     genSurveyId(),
    surveyTypeId: source.surveyTypeId,
    clientId:     source.clientId,
    createdBy:    user!.id,
    publicSlug:   genPublicSlug(),
    expiresAt:    source.expiresAt,
    status:       'DRAFT',
  });

  await createAuditLog({
    actorId:    user!.id,
    action:     AuditAction.SURVEY_CREATE,
    targetType: TargetType.SURVEY,
    targetId:   newSurvey.surveyId,
    payload:    { duplicatedFrom: source.surveyId },
  });

  const BASE_URL = process.env.NEXT_PUBLIC_APP_URL ?? 'http://localhost:3000';
  const publicUrl = `${BASE_URL}/surveys/${newSurvey.publicSlug}`;

  const surveyObj = newSurvey.toObject();
  return successResponse({ ...surveyObj, publicUrl }, undefined, 201);
}
