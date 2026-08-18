import { requireAuth } from '@/lib/utils/roleGuard';
import { successResponse, errorResponse } from '@/lib/utils/apiResponse';
import { AgentSessionService } from '@/lib/services/agent.session.service';

export async function GET() {
  const { error, user } = await requireAuth();
  if (error) return error;

  try {
    const qr = await AgentSessionService.getQR(user!.id);
    return successResponse(qr || { qrCode: null, status: 'none' });
  } catch {
    return errorResponse('INTERNAL', 'Failed to get QR code', 500);
  }
}
