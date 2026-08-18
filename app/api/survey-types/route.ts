import { NextRequest } from 'next/server';
import connectDB from '@/lib/db';
import SurveyType from '@/models/SurveyType';
import { requireRole } from '@/lib/utils/roleGuard';
import { successResponse, errorResponse } from '@/lib/utils/apiResponse';
import { createAuditLog } from '@/lib/audit';
import { genSurveyTypeId, genQuestionId } from '@/lib/utils/idGen';
import { surveyTypeSchema } from '@/lib/validators/survey';
import { AuditAction, TargetType, Role } from '@/types';

export async function GET() {
  const { error } = await requireRole(Role.ADMIN, Role.CC, Role.COMMERCIAL);
  if (error) return error;

  await connectDB();

  const types = await SurveyType
    .find({ isActive: true })
    .select('surveyTypeId title description questions steps createdAt')
    .sort({ createdAt: -1 })
    .lean();

  return successResponse(types);
}

export async function POST(req: NextRequest) {
  const { error, user } = await requireRole(Role.ADMIN);
  if (error) return error;

  await connectDB();

  const body = await req.json();
  const parsed = surveyTypeSchema.safeParse(body);

  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    parsed.error.errors.forEach(e => { fieldErrors[e.path.join('.')] = e.message; });
    return errorResponse('VALIDATION_ERROR', 'Invalid survey type data', 400, fieldErrors);
  }

  const questionsWithIds = parsed.data.questions.map((q, idx) => ({
    ...q,
    questionId: q.questionId || genQuestionId(),
    order: q.order ?? idx + 1,
  }));

  const surveyType = await SurveyType.create({
    surveyTypeId: genSurveyTypeId(),
    title:        parsed.data.title,
    description:  parsed.data.description,
    questions:    questionsWithIds,
    steps:        parsed.data.steps,
    createdBy:    user!.id,
  });

  await createAuditLog({
    actorId:    user!.id,
    action:     AuditAction.SURVEY_TYPE_CREATE,
    targetType: TargetType.SURVEY_TYPE,
    targetId:   surveyType.surveyTypeId,
    payload:    { title: surveyType.title },
  });

  return successResponse(surveyType, undefined, 201);
}
