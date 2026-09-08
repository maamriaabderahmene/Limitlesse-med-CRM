import { NextRequest } from 'next/server';
import { z } from 'zod';
import { requireAuth } from '@/lib/utils/roleGuard';
import { successResponse, errorResponse, paginatedResponse } from '@/lib/utils/apiResponse';
import { QueueService } from '@/lib/services/queue.service';

const createQueueSchema = z.object({
  whatsappSessionId: z.string().min(1),
  contacts: z.array(z.object({
    contactId: z.string().min(1),
    contactName: z.string().min(1),
    phone: z.string().min(1),
  })).min(1),
  contactType: z.enum(['CLIENT', 'BUSINESS']),
  message: z.string().min(1),
  messageType: z.enum(['text', 'template', 'image', 'video', 'audio', 'document']).default('text'),
  templateId: z.string().optional(),
  templateName: z.string().optional(),
  templateVars: z.record(z.any()).optional(),
  mediaUrl: z.string().optional(),
  mediaCaption: z.string().optional(),
  mediaFilename: z.string().optional(),
});

export async function POST(req: NextRequest) {
  const { error, user } = await requireAuth();
  if (error) return error;

  try {
    const body = await req.json();
    const parsed = createQueueSchema.safeParse(body);
    if (!parsed.success) {
      return errorResponse('VALIDATION_ERROR', 'Invalid request body', 400);
    }

    const input = parsed.data;

    // Validate session access
    const access = await QueueService.validateSessionAccess(user.id, user.role, input.whatsappSessionId);
    if (!access.valid) {
      return errorResponse('FORBIDDEN', access.error || 'Session access denied', 403);
    }

    // Create messages
    const result = await QueueService.createQueueMessages({
      userId: user.id,
      createdBy: user.email,
      ...input,
    });

    return successResponse(result);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Queue creation failed';
    return errorResponse('QUEUE_CREATE_FAILED', message, 500);
  }
}

export async function GET(req: NextRequest) {
  const { error, user } = await requireAuth();
  if (error) return error;

  try {
    const { searchParams } = new URL(req.url);
    const params = {
      whatsappSessionId: searchParams.get('whatsappSessionId') || undefined,
      status: searchParams.get('status') || undefined,
      contactType: searchParams.get('contactType') || undefined,
      campaignId: searchParams.get('campaignId') || undefined,
      search: searchParams.get('search') || undefined,
      page: searchParams.get('page') ? parseInt(searchParams.get('page')!, 10) : undefined,
      limit: searchParams.get('limit') ? parseInt(searchParams.get('limit')!, 10) : undefined,
    };

    const { data, total, page, limit } = await QueueService.getQueueMessages({
      userId: user.id,
      userRole: user.role,
      ...params,
    });

    return paginatedResponse(data, total, page, limit);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Fetch failed';
    return errorResponse('QUEUE_FETCH_FAILED', message, 500);
  }
}
