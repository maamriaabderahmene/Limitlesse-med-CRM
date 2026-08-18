import { requireAuth } from '@/lib/utils/roleGuard';
import { successResponse, errorResponse } from '@/lib/utils/apiResponse';
import { AgentSessionService } from '@/lib/services/agent.session.service';

export async function POST() {
  const { error, user } = await requireAuth();
  if (error) return error;

  try {
    const result = await AgentSessionService.startSession(user!.id);
    return successResponse(result);
  } catch (err) {
    const message = err instanceof Error ? err.message : '';
    if (message.toLowerCase().includes('already') || message.toLowerCase().includes('started')) {
      const live = await AgentSessionService.getLiveStatus(user!.id);
      return successResponse({ ...live, _note: 'Session was already running' });
    }
    return errorResponse('INTERNAL', message || 'Failed to start session', 500);
  }
}
