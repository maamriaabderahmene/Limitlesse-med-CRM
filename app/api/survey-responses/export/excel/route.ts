import { NextRequest } from 'next/server';
import connectDB from '@/lib/db';
import Survey from '@/models/Survey';
import SurveyResponse from '@/models/SurveyResponse';
import { requireAuth } from '@/lib/utils/roleGuard';
import { Role } from '@/types';
import ExcelJS from 'exceljs';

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

  const surveys = await Survey.find(surveyFilter)
    .populate('surveyTypeId', 'title')
    .populate('createdBy', 'firstName lastName')
    .sort({ createdAt: -1 })
    .lean();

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
      select: 'surveyId surveyTypeId',
      populate: [{ path: 'surveyTypeId', select: 'title questions' }],
    })
    .sort({ submittedAt: -1 })
    .lean();

  const wb = new ExcelJS.Workbook();

  const summarySheet = wb.addWorksheet('Survey Summary');
  summarySheet.columns = [
    { header: 'Survey ID', key: 'surveyId', width: 16 },
    { header: 'Title', key: 'title', width: 30 },
    { header: 'Created By', key: 'createdBy', width: 20 },
    { header: 'Status', key: 'status', width: 12 },
    { header: 'Responses', key: 'responsesCount', width: 12 },
    { header: 'Published', key: 'publishedAt', width: 20 },
    { header: 'Closed', key: 'closedAt', width: 20 },
  ];
  summarySheet.getRow(1).font = { bold: true };

  const surveyRow = (s: Record<string, unknown>) => ({
    surveyId: (s.surveyId as string) ?? '',
    title: ((s.surveyTypeId as unknown as Record<string, unknown>)?.title as string) ?? '',
    createdBy: '',
    status: s.status as string,
    responsesCount: s.responsesCount as number,
    publishedAt: s.publishedAt ? new Date(s.publishedAt as string).toLocaleDateString() : '',
    closedAt: s.closedAt ? new Date(s.closedAt as string).toLocaleDateString() : '',
  });

  for (const s of surveys) {
    const creator = s.createdBy as { firstName?: string; lastName?: string } | undefined;
    const row = surveyRow(s);
    row.createdBy = creator ? `${creator.firstName ?? ''} ${creator.lastName ?? ''}`.trim() : '';
    summarySheet.addRow(row);
  }

  const responsesSheet = wb.addWorksheet('Responses');
  responsesSheet.columns = [
    { header: 'Survey ID', key: 'surveyId', width: 16 },
    { header: 'Survey Title', key: 'title', width: 30 },
    { header: 'Response Date', key: 'date', width: 20 },
    { header: 'Question', key: 'question', width: 40 },
    { header: 'Answer', key: 'answer', width: 40 },
  ];
  responsesSheet.getRow(1).font = { bold: true };

  for (const resp of responses) {
    const survey = resp.surveyId as { surveyId?: string; surveyTypeId?: { title: string; questions: Array<{ questionId: string; label: string }> } };
    const surveyTitle = survey?.surveyTypeId?.title ?? '';
    const surveyIdStr = survey?.surveyId ?? '';
    const date = resp.submittedAt ? new Date(resp.submittedAt).toLocaleString() : '';
    const questions = survey?.surveyTypeId?.questions ?? [];

    for (const answer of resp.answers) {
      const question = questions.find((q: { questionId: string }) => q.questionId === answer.questionId);
      const label = question?.label ?? answer.questionId;
      const value = Array.isArray(answer.value) ? answer.value.join(', ') : String(answer.value ?? '');
      responsesSheet.addRow({
        surveyId: surveyIdStr,
        title: surveyTitle,
        date,
        question: label,
        answer: value,
      });
    }
  }

  const analyticsSheet = wb.addWorksheet('Analytics');
  analyticsSheet.columns = [
    { header: 'Metric', key: 'metric', width: 30 },
    { header: 'Value', key: 'value', width: 20 },
  ];
  analyticsSheet.getRow(1).font = { bold: true };

  analyticsSheet.addRow({ metric: 'Total Surveys', value: surveys.length });
  analyticsSheet.addRow({
    metric: 'Published Surveys',
    value: surveys.filter((s) => s.status === 'PUBLISHED').length,
  });
  analyticsSheet.addRow({ metric: 'Total Responses', value: responses.length });
  analyticsSheet.addRow({
    metric: 'Response Rate (%)',
    value: surveys.length > 0
      ? ((responses.length / surveys.length) * 100).toFixed(1)
      : '0.0',
  });

  const surveyTypeCounts: Record<string, number> = {};
  for (const s of surveys) {
    const title = ((s.surveyTypeId as unknown as Record<string, unknown>)?.title as string) ?? 'Unknown';
    surveyTypeCounts[title] = (surveyTypeCounts[title] ?? 0) + 1;
  }
  analyticsSheet.addRow({});
  analyticsSheet.addRow({ metric: 'By Survey Type', value: '' });
  analyticsSheet.getRow(analyticsSheet.rowCount).font = { bold: true };
  for (const [type, count] of Object.entries(surveyTypeCounts)) {
    analyticsSheet.addRow({ metric: `  ${type}`, value: count });
  }

  const buf = await wb.xlsx.writeBuffer();

  return new Response(buf, {
    status: 200,
    headers: {
      'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'Content-Disposition': 'attachment; filename="survey-analytics.xlsx"',
    },
  });
}
