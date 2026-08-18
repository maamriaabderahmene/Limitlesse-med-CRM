import { NextRequest } from 'next/server';
import connectDB from '@/lib/db';
import SurveyType from '@/models/SurveyType';
import { requireRole } from '@/lib/utils/roleGuard';
import { successResponse, errorResponse } from '@/lib/utils/apiResponse';
import { createAuditLog } from '@/lib/audit';
import { genQuestionId } from '@/lib/utils/idGen';
import { surveyTypeSchema } from '@/lib/validators/survey';
import { AuditAction, TargetType, Role } from '@/types';

export async function GET(_req: NextRequest, { params }: { params: { id: string } }) {
  const { error } = await requireRole(Role.ADMIN);
  if (error) return error;

  await connectDB();

  const doc = await SurveyType.findOne({ surveyTypeId: params.id }).lean();
  if (!doc) return errorResponse('NOT_FOUND', 'Survey type not found', 404);

  return successResponse(doc);
}

export async function PATCH(req: NextRequest, { params }: { params: { id: string } }) {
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

  const doc = await SurveyType.findOneAndUpdate(
    { surveyTypeId: params.id },
    {
      $set: {
        title:       parsed.data.title,
        description: parsed.data.description,
        questions:   questionsWithIds,
        steps:       parsed.data.steps,
        updatedBy:   user!.id,
      },
    },
    { new: true, runValidators: true }
  );

  if (!doc) return errorResponse('NOT_FOUND', 'Survey type not found', 404);

  await createAuditLog({
    actorId:    user!.id,
    action:     AuditAction.SURVEY_TYPE_UPDATE,
    targetType: TargetType.SURVEY_TYPE,
    targetId:   doc.surveyTypeId,
    payload:    { title: doc.title },
  });

  return successResponse(doc);
}

export async function DELETE(_req: NextRequest, { params }: { params: { id: string } }) {
  const { error, user } = await requireRole(Role.ADMIN);
  if (error) return error;

  await connectDB();

  const doc = await SurveyType.findOneAndUpdate(
    { surveyTypeId: params.id },
    { $set: { isActive: false, updatedBy: user!.id } },
    { new: true }
  );

  if (!doc) return errorResponse('NOT_FOUND', 'Survey type not found', 404);

  await createAuditLog({
    actorId:    user!.id,
    action:     AuditAction.SURVEY_TYPE_DELETE,
    targetType: TargetType.SURVEY_TYPE,
    targetId:   doc.surveyTypeId,
  });

  return successResponse({ archived: true });
}
