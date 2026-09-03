import { NextRequest } from 'next/server';
import { z } from 'zod';
import { requireAuth } from '@/lib/utils/roleGuard';
import { successResponse, errorResponse, paginatedResponse } from '@/lib/utils/apiResponse';
import connectDB from '@/lib/db';
import { nanoid } from 'nanoid';
import WhatsAppSession from '@/models/WhatsAppSession';
import AgentWhatsAppSession from '@/models/AgentWhatsAppSession';
import WhatsAppQueueMessage from '@/models/WhatsAppQueueMessage';

const postSchema = z.object({
  whatsappSessionId: z.string().min(1),
  contacts: z.array(z.object({
    id: z.string().min(1),
    name: z.string().optional(),
    phone: z.string().min(1),
  })).min(1),
  message: z.string().optional(),
  templateId: z.string().optional(),
  templateName: z.string().optional(),
  contactType: z.enum(['CLIENT', 'BUSINESS']),
  campaignName: z.string().optional(),
});

export async function POST(req: NextRequest) {
  const { error, user } = await requireAuth();
  if (error) return error;

  try {
    const body = await req.json();
    const parsed = postSchema.safeParse(body);
    if (!parsed.success) {
      return errorResponse('VALIDATION_ERROR', 'Invalid request body', 400);
    }

    const { whatsappSessionId, contacts, message, templateId, templateName, contactType, campaignName } = parsed.data;
    if (!message && !templateName) {
      return errorResponse('VALIDATION_ERROR', 'Either message or templateName is required', 400);
    }

    await connectDB();
    
    const session = await WhatsAppSession.findById(whatsappSessionId);
    if (!session) {
      return errorResponse('NOT_FOUND', 'WhatsApp session not found', 404);
    }

    let hasPermission = false;
    if (user!.role === 'ADMIN') {
      hasPermission = true;
    } else if (session.createdBy.toString() === user!.id) {
      hasPermission = true;
    } else {
      const agentSession = await AgentWhatsAppSession.findOne({ agentId: user!.id, openwaSessionId: session.openwaId });
      if (agentSession) {
        hasPermission = true;
      }
    }

    if (!hasPermission) {
      return errorResponse('FORBIDDEN', 'No permission for this session', 403);
    }

    const campaignId = nanoid();

    // Find the latest scheduled message for this session
    const latestQueue = await WhatsAppQueueMessage.findOne({
      whatsappSessionId,
      status: { $in: ['PENDING', 'PROCESSING'] }
    }).sort({ scheduledAt: -1 }).lean();

    let nextScheduleTime = Date.now() + 30000; // start 30s from now
    if (latestQueue && latestQueue.scheduledAt.getTime() > Date.now()) {
      nextScheduleTime = latestQueue.scheduledAt.getTime();
    }
    
    // Add randomness for the very first message
    nextScheduleTime += Math.floor(Math.random() * 10000) + 30000; // 30-40s

    const docs = contacts.map(contact => {
      const scheduledAt = new Date(nextScheduleTime);
      nextScheduleTime += Math.floor(Math.random() * 10000) + 30000; // 30-40s gap

      return {
        queueId: nanoid(),
        campaignId,
        campaignName: campaignName || '',
        userId: user!.id,
        createdBy: user!.id,
        whatsappSessionId,
        contactId: contact.id,
        contactType,
        phone: contact.phone,
        message: message || '',
        templateId: templateId || null,
        templateName: templateName || null,
        status: 'PENDING',
        scheduledAt,
      };
    });

    await WhatsAppQueueMessage.insertMany(docs);

    return successResponse({ queued: docs.length, campaignId, sessionPhone: session.phone });
  } catch (err) {
    console.error('[whatsapp/queue/post] Error:', err);
    return errorResponse('INTERNAL', 'Internal server error', 500);
  }
}

export async function GET(req: NextRequest) {
  const { error, user } = await requireAuth();
  if (error) return error;

  try {
    const { searchParams } = new URL(req.url);
    const whatsappSessionId = searchParams.get('whatsappSessionId');
    const status = searchParams.get('status');
    const contactType = searchParams.get('contactType');
    const campaignId = searchParams.get('campaignId');
    const page = parseInt(searchParams.get('page') || '1');
    const limit = parseInt(searchParams.get('limit') || '10');

    await connectDB();

    const query: any = {};
    if (user!.role !== 'ADMIN') {
      query.userId = user!.id;
    }
    if (whatsappSessionId) query.whatsappSessionId = whatsappSessionId;
    if (status) query.status = status;
    if (contactType) query.contactType = contactType;
    if (campaignId) query.campaignId = campaignId;

    const skip = (page - 1) * limit;

    const [data, total] = await Promise.all([
      WhatsAppQueueMessage.find(query)
        .sort({ scheduledAt: 1 })
        .skip(skip)
        .limit(limit)
        .populate('whatsappSessionId', 'phone name')
        .lean(),
      WhatsAppQueueMessage.countDocuments(query)
    ]);

    return paginatedResponse(data, total, page, limit, req);
  } catch (err) {
    console.error('[whatsapp/queue/get] Error:', err);
    return errorResponse('INTERNAL', 'Internal server error', 500);
  }
}
