import { NextRequest } from 'next/server';
import { requireEngineAuth } from '@/lib/utils/engine-auth';
import { successResponse, errorResponse } from '@/lib/utils/apiResponse';
import connectDB from '@/lib/db';
import AgentWhatsAppSession from '@/models/AgentWhatsAppSession';

export async function GET(req: NextRequest) {
  const { error, valid } = await requireEngineAuth(req);
  if (error || !valid) return error || errorResponse('UNAUTHORIZED', 'Unauthorized', 401);

  try {
    await connectDB();
    const sessions = await AgentWhatsAppSession.find({ status: { $in: ['connected', 'starting'] } }).lean();
    return successResponse(sessions);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Fetch failed';
    return errorResponse('SESSIONS_FETCH_FAILED', message, 500);
  }
}
