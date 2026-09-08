import { NextRequest } from 'next/server';
import { z } from 'zod';
import { requireAuth } from '@/lib/utils/roleGuard';
import { successResponse, errorResponse } from '@/lib/utils/apiResponse';
import { QueueService } from '@/lib/services/queue.service';

const cancelCampaignSchema = z.object({
  campaignId: z.string().min(1),
});

export async function POST(req: NextRequest) {
  const { error, user } = await requireAuth();
  if (error) return error;

  try {
    const body = await req.json();
    const parsed = cancelCampaignSchema.safeParse(body);
    if (!parsed.success) {
      return errorResponse('VALIDATION_ERROR', 'Invalid request body', 400);
    }

    const count = await QueueService.cancelCampaign(parsed.data.campaignId, user.id, user.role);
    return successResponse({ cancelledCount: count });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Cancel campaign failed';
    return errorResponse('CANCEL_CAMPAIGN_FAILED', message, 500);
  }
}
