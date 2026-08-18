import { NextRequest } from 'next/server';
import connectDB from '@/lib/db';
import Survey from '@/models/Survey';
import SurveyResponse from '@/models/SurveyResponse';
import { requireAuth } from '@/lib/utils/roleGuard';
import { Role } from '@/types';

export async function GET(req: NextRequest) {
  const { error, user } = await requireAuth();
  if (error) return error;

  await connectDB();

  const { searchParams } = new URL(req.url);
  const surveyId = searchParams.get('surveyId');
  const surveyTypeId = searchParams.get('surveyTypeId');
  const workerId = searchParams.get('workerId');
  const clientId = searchParams.get('clientId');
  const dateFrom = searchParams.get('dateFrom');
  const dateTo = searchParams.get('dateTo');

  const surveyFilter: Record<string, unknown> = {};
  if (user!.role !== Role.ADMIN) surveyFilter.createdBy = user!.id;
  if (surveyTypeId) surveyFilter.surveyTypeId = surveyTypeId;
  if (workerId && user!.role === Role.ADMIN) surveyFilter.createdBy = workerId;
  if (clientId) surveyFilter.clientId = clientId;
  if (surveyId) surveyFilter.surveyId = surveyId;

  const surveys = await Survey.find(surveyFilter).select('_id surveyId').lean();
  const surveyIds = surveys.map((s) => s._id);

  const responseFilter: Record<string, unknown> = { surveyId: { $in: surveyIds } };
  if (dateFrom || dateTo) {
    responseFilter.submittedAt = {} as Record<string, unknown>;
    if (dateFrom) (responseFilter.submittedAt as Record<string, unknown>).$gte = new Date(dateFrom);
    if (dateTo) (responseFilter.submittedAt as Record<string, unknown>).$lte = new Date(dateTo);
  }

  const responses = await SurveyResponse.find(responseFilter)
    .populate({
      path: 'surveyId',
      select: 'surveyId clientId surveyTypeId',
      populate: [
        { path: 'surveyTypeId', select: 'title questions' },
      ],
    })
    .sort({ submittedAt: -1 })
    .lean();

  const csvRows: string[] = [];
  csvRows.push('Survey ID,Survey Title,Response Date,Question,Answer');

  for (const resp of responses) {
    const survey = resp.surveyId as { surveyId?: string; surveyTypeId?: { title: string; questions: Array<{ questionId: string; label: string }> } };
    const surveyTitle = survey?.surveyTypeId?.title ?? '';
    const surveyIdStr = survey?.surveyId ?? '';
    const date = resp.submittedAt ? new Date(resp.submittedAt).toISOString() : '';
    const questions = survey?.surveyTypeId?.questions ?? [];

    for (const answer of resp.answers) {
      const question = questions.find((q: { questionId: string }) => q.questionId === answer.questionId);
      const label = question?.label ?? answer.questionId;
      const value = Array.isArray(answer.value) ? answer.value.join('; ') : String(answer.value ?? '');
      const escapedValue = value.includes(',') || value.includes('"') || value.includes('\n')
        ? `"${value.replace(/"/g, '""')}"`
        : value;
      csvRows.push(`${surveyIdStr},${surveyTitle},${date},${label},${escapedValue}`);
    }
  }

  const csv = csvRows.join('\n');

  return new Response(csv, {
    status: 200,
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': 'attachment; filename="survey-responses.csv"',
    },
  });
}
