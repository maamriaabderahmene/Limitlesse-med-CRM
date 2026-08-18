import { NextRequest } from 'next/server';
import { requireAuth } from '@/lib/utils/roleGuard';
import { successResponse, errorResponse } from '@/lib/utils/apiResponse';
import { openwa } from '@/lib/whatsapp/client';
import { AgentSessionService } from '@/lib/services/agent.session.service';

export async function GET(_req: NextRequest, { params }: { params: { productId: string } }) {
  const { error, user } = await requireAuth();
  if (error) return error;

  try {
    const session = await AgentSessionService.getLiveStatus(user!.id);
    if (!session) return errorResponse('NO_SESSION', 'No WhatsApp session found', 400);

    const product = await openwa.getProduct(session.openwaSessionId, params.productId);
    return successResponse(product);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to load product';
    return errorResponse('INTERNAL', message, 500);
  }
}
