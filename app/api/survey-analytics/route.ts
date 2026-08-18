import { NextRequest } from 'next/server';
import connectDB from '@/lib/db';
import { requireAuth } from '@/lib/utils/roleGuard';
import { successResponse } from '@/lib/utils/apiResponse';
import { Role } from '@/types';
import { getSurveyAnalytics } from '@/lib/services/surveyAnalytics';

export async function GET(req: NextRequest) {
  const { error, user } = await requireAuth();
  if (error) return error;

  await connectDB();

  const { searchParams } = new URL(req.url);
  const surveyTypeId = searchParams.get('surveyTypeId') || undefined;
  const workerId = searchParams.get('workerId') || undefined;
  const clientId = searchParams.get('clientId') || undefined;
  const dateFrom = searchParams.get('dateFrom') || undefined;
  const dateTo = searchParams.get('dateTo') || undefined;

  const result = await getSurveyAnalytics({
    surveyTypeId,
    workerId,
    clientId,
    dateFrom,
    dateTo,
    userId: user!.id,
    isAdmin: user!.role === Role.ADMIN,
  });

  return successResponse(result);
}
