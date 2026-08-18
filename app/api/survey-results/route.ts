import { NextRequest } from 'next/server';
import connectDB from '@/lib/db';
import SurveyResponse from '@/models/SurveyResponse';
import Survey from '@/models/Survey';
import SurveyType from '@/models/SurveyType';
import Client from '@/models/Client';
import { requireAuth } from '@/lib/utils/roleGuard';
import { paginatedResponse } from '@/lib/utils/apiResponse';
import { Role } from '@/types';

void SurveyType;
void Client;

export async function GET(req: NextRequest) {
  const { error, user } = await requireAuth();
  if (error) return error;

  await connectDB();

  const { searchParams } = new URL(req.url);
  const page         = Math.max(1, parseInt(searchParams.get('page')   ?? '1', 10));
  const limit        = Math.min(100, parseInt(searchParams.get('limit') ?? '20', 10));
  const surveyTypeId = searchParams.get('surveyTypeId');
  const workerId     = searchParams.get('workerId');
  const clientId     = searchParams.get('clientId');
  const dateFrom     = searchParams.get('dateFrom');
  const dateTo       = searchParams.get('dateTo');

  const surveyFilter: Record<string, unknown> = {};
  if (user!.role !== Role.ADMIN) surveyFilter.createdBy = user!.id;
  if (surveyTypeId)              surveyFilter.surveyTypeId = surveyTypeId;
  if (workerId && user!.role === Role.ADMIN) surveyFilter.createdBy = workerId;
  if (clientId)                  surveyFilter.$or = [{ clientId }, { clientId: null }];

  const surveys = await Survey.find(surveyFilter).select('_id').lean();
  const surveyIds = surveys.map(s => s._id);

  const responseFilter: Record<string, unknown> = { surveyId: { $in: surveyIds } };
  if (dateFrom || dateTo) {
    responseFilter.submittedAt = {} as Record<string, unknown>;
    if (dateFrom) (responseFilter.submittedAt as Record<string, unknown>).$gte = new Date(dateFrom);
    if (dateTo)   (responseFilter.submittedAt as Record<string, unknown>).$lte = new Date(dateTo);
  }

  const [data, total] = await Promise.all([
    SurveyResponse.find(responseFilter)
      .populate({
        path:     'surveyId',
        select:   'surveyId clientId createdBy surveyTypeId',
        populate: [
          { path: 'clientId',     select: 'fullName email' },
          { path: 'createdBy',    select: 'firstName lastName' },
          { path: 'surveyTypeId', select: 'title' },
        ],
      })
      .populate({
        path:   'clientId',
        select: 'fullName phoneNumbers clientId',
      })
      .sort({ submittedAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
    SurveyResponse.countDocuments(responseFilter),
  ]);

  return paginatedResponse(data, total, page, limit);
}
