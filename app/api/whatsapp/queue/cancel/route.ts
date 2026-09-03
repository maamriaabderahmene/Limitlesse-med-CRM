import { NextRequest } from 'next/server';
import { z } from 'zod';
import { requireAuth } from '@/lib/utils/roleGuard';
import { successResponse, errorResponse } from '@/lib/utils/apiResponse';
import connectDB from '@/lib/db';
import { nanoid } from 'nanoid';
import WhatsAppQueueMessage from '@/models/WhatsAppQueueMessage';
import WhatsAppMessageHistory from '@/models/WhatsAppMessageHistory';

const cancelSchema = z.object({
  queueIds: z.array(z.string()).optional(),
  campaignId: z.string().optional(),
});

export async function POST(req: NextRequest) {
  const { error, user } = await requireAuth();
  if (error) return error;

  try {
    const body = await req.json();
    const parsed = cancelSchema.safeParse(body);
    if (!parsed.success) {
      return errorResponse('VALIDATION_ERROR', 'Invalid request body', 400);
    }

    const { queueIds, campaignId } = parsed.data;
    if (!queueIds?.length && !campaignId) {
      return errorResponse('VALIDATION_ERROR', 'Must provide queueIds or campaignId', 400);
    }

    await connectDB();

    const query: any = { status: 'PENDING' };
    if (queueIds?.length) query.queueId = { $in: queueIds };
    if (campaignId) query.campaignId = campaignId;
    if (user!.role !== 'ADMIN') {
      query.userId = user!.id;
    }

    const toCancel = await WhatsAppQueueMessage.find(query).lean();
    if (!toCancel.length) {
      return successResponse({ cancelled: 0 });
    }

    const historyDocs = toCancel.map(msg => ({
      historyId: nanoid(),
      queueId: msg.queueId,
      campaignId: msg.campaignId,
      campaignName: msg.campaignName,
      userId: msg.userId,
      createdBy: msg.createdBy,
      whatsappSessionId: msg.whatsappSessionId,
      contactId: msg.contactId,
      contactType: msg.contactType,
      phone: msg.phone,
      message: msg.message,
      templateId: msg.templateId,
      templateName: msg.templateName,
      status: 'CANCELLED',
      scheduledAt: msg.scheduledAt,
      sentAt: null,
      attempts: msg.attempts,
      error: 'Cancelled by user',
    }));

    await WhatsAppMessageHistory.insertMany(historyDocs);
    const deleted = await WhatsAppQueueMessage.deleteMany({ _id: { $in: toCancel.map(m => m._id) } });

    return successResponse({ cancelled: deleted.deletedCount });
  } catch (err) {
    console.error('[whatsapp/queue/cancel] Error:', err);
    return errorResponse('INTERNAL', 'Internal server error', 500);
  }
}
