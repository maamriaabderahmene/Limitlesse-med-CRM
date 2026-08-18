import { requireAuth } from '@/lib/utils/roleGuard';
import { successResponse, errorResponse } from '@/lib/utils/apiResponse';
import { AgentSessionService } from '@/lib/services/agent.session.service';

export async function POST() {
  const { error, user } = await requireAuth();
  if (error) return error;

  try {
    const result = await AgentSessionService.pauseSession(user!.id);
    return successResponse(result);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to pause session';
    return errorResponse('INTERNAL', message, 500);
  }
}
