import { NextRequest } from 'next/server';
import connectDB from '@/lib/db';
import Survey from '@/models/Survey';
import SurveyType from '@/models/SurveyType';
import Client from '@/models/Client';
import { requireAuth } from '@/lib/utils/roleGuard';
import { successResponse, errorResponse, paginatedResponse } from '@/lib/utils/apiResponse';
import { createAuditLog } from '@/lib/audit';
import { genSurveyId, genPublicSlug } from '@/lib/utils/idGen';
import { AuditAction, TargetType, Role } from '@/types';

// Ensure models are registered before populate() calls — prevents tree-shaking
void SurveyType;
void Client;

export async function GET(req: NextRequest) {
  try {
    const { error, user } = await requireAuth();
    if (error) return error;

    await connectDB();

    const filter: Record<string, unknown> = {};
    if (user!.role !== Role.ADMIN) filter.createdBy = user!.id;

    const params = Object.fromEntries(req.nextUrl.searchParams);
    const surveyTypeId = params.surveyTypeId;
    const clientId = params.clientId;
    const status = params.status;
    const page = Math.max(1, parseInt(params.page ?? '1', 10));
    const limit = Math.min(100, parseInt(params.limit ?? '20', 10));

    if (surveyTypeId) filter.surveyTypeId = surveyTypeId;
    if (clientId)     filter.clientId = clientId;
    if (status)       filter.status = status;

    const [data, total] = await Promise.all([
      Survey.find(filter)
        .populate('surveyTypeId', 'title')
        .populate('clientId', 'fullName email')
        .populate('createdBy', 'fullName email')
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      Survey.countDocuments(filter),
    ]);

    return paginatedResponse(data, total, page, limit);
  } catch (err) {
    return errorResponse('INTERNAL', err instanceof Error ? err.message : 'Failed to load surveys', 500);
  }
}

export async function POST(req: NextRequest) {
  try {
    const { error, user } = await requireAuth();
    if (error) return error;

    await connectDB();

    const { surveyTypeId, clientId, expiresAt } = await req.json();

    if (!surveyTypeId) {
      return errorResponse('VALIDATION_ERROR', 'surveyTypeId is required.', 400);
    }

    const publicSlug = genPublicSlug();
    const BASE_URL = process.env.NEXT_PUBLIC_APP_URL ?? 'http://localhost:3000';

    const survey = await Survey.create({
      surveyId:     genSurveyId(),
      surveyTypeId,
      clientId:     clientId ?? null,
      createdBy:    user!.id,
      publicSlug,
      expiresAt:    expiresAt ? new Date(expiresAt) : null,
      status:       'DRAFT',
    });

    await createAuditLog({
      actorId:    user!.id,
      action:     AuditAction.SURVEY_CREATE,
      targetType: TargetType.SURVEY,
      targetId:   survey.surveyId,
      payload:    { surveyTypeId, clientId, publicSlug },
    });

    const publicUrl = `${BASE_URL}/surveys/${publicSlug}`;
    const surveyclientUrl = `${BASE_URL}/surveyclient/${survey._id}`;

    const surveyObj = survey.toObject();
    return successResponse({ ...surveyObj, publicUrl, surveyclientUrl }, undefined, 201);
  } catch (err) {
    return errorResponse('INTERNAL', err instanceof Error ? err.message : 'Failed to create survey', 500);
  }
}
