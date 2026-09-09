import crypto from 'crypto';
import mongoose from 'mongoose';
import connectDB from '@/lib/db';
import WhatsAppQueueMessage, {
  type QueueContactType,
  type QueueMessageType,
  type IWhatsAppQueueMessageDocument,
} from '@/models/WhatsAppQueueMessage';
import WhatsAppMessageHistory from '@/models/WhatsAppMessageHistory';
import AgentWhatsAppSession from '@/models/AgentWhatsAppSession';
import { MessageService } from '@/lib/services/openwa.messages';
import { normalizePhone } from '@/lib/whatsapp/message-utils';
import WhatsAppMessage from '@/models/WhatsAppMessage';
import WhatsAppConversation from '@/models/WhatsAppConversation';
import { createAuditLog } from '@/lib/audit';
import { AuditAction, TargetType } from '@/types';
import { AgentSessionService } from '@/lib/services/agent.session.service';

// ============================================================
// Constants
// ============================================================

const INITIAL_DELAY_MS = 30_000; // 30 seconds
const MIN_GAP_MS = 30_000; // 30 seconds
const MAX_GAP_MS = 40_000; // 40 seconds
const PROCESSING_LEASE_MS = 120_000; // 2 minutes
const RETRY_DELAYS_MS = [30_000, 60_000, 120_000]; // 30s, 60s, 120s

// ============================================================
// Types
// ============================================================

export interface CreateQueueInput {
  userId: string;
  createdBy: string;
  whatsappSessionId: string;
  contactType: QueueContactType;
  contacts: Array<{
    contactId: string;
    contactName: string;
    phone: string;
  }>;
  message?: string;
  messageType?: QueueMessageType;
  templateId?: string;
  templateName?: string;
  templateVars?: Record<string, string>;
  mediaUrl?: string;
  mediaCaption?: string;
  mediaFilename?: string;
}

export interface QueueStats {
  sessionId: string;
  openwaSessionId: string;
  phoneNumber: string | null;
  sessionName: string;
  pending: number;
  processing: number;
  failed: number;
  sent: number;
  total: number;
  nextScheduledAt: Date | null;
}

// ============================================================
// Helpers
// ============================================================

function randomGap(): number {
  return MIN_GAP_MS + Math.floor(Math.random() * (MAX_GAP_MS - MIN_GAP_MS + 1));
}

// ============================================================
// Queue Service
// ============================================================

export const QueueService = {
  // ----------------------------------------------------------
  // Validate session access
  // ----------------------------------------------------------
  async validateSessionAccess(
    userId: string,
    userRole: string,
    whatsappSessionId: string
  ): Promise<{ valid: boolean; session: typeof AgentWhatsAppSession.prototype | null; error?: string }> {
    await connectDB();

    const session = await AgentWhatsAppSession.findById(whatsappSessionId).lean();
    if (!session) {
      return { valid: false, session: null, error: 'WhatsApp session not found' };
    }

    // ADMIN can use any session; other roles must own the session
    if (userRole === 'ADMIN' || session.agentId.toString() === userId) {
      return { valid: true, session };
    }

    return { valid: false, session: null, error: 'You do not have permission to use this WhatsApp session' };
  },

  // ----------------------------------------------------------
  // Get the latest scheduled time for a session's queue
  // ----------------------------------------------------------
  async getSessionLatestScheduledAt(whatsappSessionId: string): Promise<Date | null> {
    await connectDB();
    const latest = await WhatsAppQueueMessage.findOne(
      {
        whatsappSessionId: new mongoose.Types.ObjectId(whatsappSessionId),
        status: { $in: ['PENDING', 'PROCESSING'] },
      },
      { scheduledAt: 1 },
      { sort: { scheduledAt: -1 } }
    ).lean();

    return latest?.scheduledAt ?? null;
  },

  // ----------------------------------------------------------
  // Create queued messages with per-session scheduling
  // ----------------------------------------------------------
  async createQueueMessages(input: CreateQueueInput): Promise<{
    campaignId: string;
    count: number;
    firstScheduledAt: Date;
    lastScheduledAt: Date;
  }> {
    await connectDB();
    const campaignId = crypto.randomUUID();
    const now = new Date();

    // Get the latest scheduled message for this session to continue the timeline
    const latestExisting = await this.getSessionLatestScheduledAt(input.whatsappSessionId);

    // Calculate the starting point for scheduling
    let baseTime: Date;
    if (latestExisting && latestExisting.getTime() > now.getTime()) {
      // Continue after existing queue
      baseTime = new Date(latestExisting.getTime() + randomGap());
    } else {
      // First message: 30 seconds from now
      baseTime = new Date(now.getTime() + INITIAL_DELAY_MS);
    }

    // Build queue documents with per-session scheduling
    const docs: Partial<IWhatsAppQueueMessageDocument>[] = [];
    let currentScheduledAt = baseTime;

    for (let i = 0; i < input.contacts.length; i++) {
      const contact = input.contacts[i];

      // Resolve the message for this contact
      const resolvedMessage = input.message || '';
      if (input.templateVars) {
        // Replace {{name}}, {{customer_name}} with contact name if not provided
        const vars = { ...input.templateVars };
        if ((!vars.name || vars.name === '') && contact.contactName) {
          vars.name = contact.contactName;
        }
        if ((!vars.customer_name || vars.customer_name === '') && contact.contactName) {
          vars.customer_name = contact.contactName;
        }
      }

      docs.push({
        queueId: crypto.randomUUID(),
        campaignId,
        userId: new mongoose.Types.ObjectId(input.userId),
        createdBy: input.createdBy,
        whatsappSessionId: new mongoose.Types.ObjectId(input.whatsappSessionId),
        contactId: new mongoose.Types.ObjectId(contact.contactId),
        contactType: input.contactType,
        contactName: contact.contactName,
        phone: contact.phone,
        message: resolvedMessage,
        messageType: input.messageType || 'text',
        templateId: input.templateId || null,
        templateName: input.templateName || null,
        templateVars: input.templateVars || null,
        mediaUrl: input.mediaUrl || null,
        mediaCaption: input.mediaCaption || null,
        mediaFilename: input.mediaFilename || null,
        status: 'PENDING',
        scheduledAt: new Date(currentScheduledAt),
        attempts: 0,
        maxAttempts: 3,
      });

      // Schedule next message with random gap
      if (i < input.contacts.length - 1) {
        currentScheduledAt = new Date(currentScheduledAt.getTime() + randomGap());
      }
    }

    // Bulk insert
    await WhatsAppQueueMessage.insertMany(docs);

    return {
      campaignId,
      count: docs.length,
      firstScheduledAt: docs[0].scheduledAt as Date,
      lastScheduledAt: docs[docs.length - 1].scheduledAt as Date,
    };
  },

  // ----------------------------------------------------------
  // Get queue messages with filters
  // ----------------------------------------------------------
  async getQueueMessages(filters: {
    userId?: string;
    userRole?: string;
    whatsappSessionId?: string;
    status?: string;
    contactType?: string;
    campaignId?: string;
    search?: string;
    page?: number;
    limit?: number;
  }) {
    await connectDB();
    const query: Record<string, unknown> = {};

    // Non-admin users can only see their own queue messages
    if (filters.userRole !== 'ADMIN' && filters.userId) {
      query.userId = new mongoose.Types.ObjectId(filters.userId);
    }

    if (filters.whatsappSessionId) {
      query.whatsappSessionId = new mongoose.Types.ObjectId(filters.whatsappSessionId);
    }
    if (filters.status) {
      query.status = filters.status;
    }
    if (filters.contactType) {
      query.contactType = filters.contactType;
    }
    if (filters.campaignId) {
      query.campaignId = filters.campaignId;
    }
    if (filters.search) {
      query.$or = [
        { contactName: { $regex: filters.search, $options: 'i' } },
        { phone: { $regex: filters.search, $options: 'i' } },
        { message: { $regex: filters.search, $options: 'i' } },
      ];
    }

    const page = filters.page || 1;
    const limit = filters.limit || 50;
    const skip = (page - 1) * limit;

    const [data, total] = await Promise.all([
      WhatsAppQueueMessage.find(query)
        .sort({ scheduledAt: 1 })
        .skip(skip)
        .limit(limit)
        .populate('whatsappSessionId', 'phoneNumber name openwaSessionId')
        .lean(),
      WhatsAppQueueMessage.countDocuments(query),
    ]);

    return { data, total, page, limit };
  },

  // ----------------------------------------------------------
  // Get per-session queue statistics
  // ----------------------------------------------------------
  async getQueueStats(userId?: string, userRole?: string): Promise<QueueStats[]> {
    await connectDB();

    const matchStage: Record<string, unknown> = {};
    if (userRole !== 'ADMIN' && userId) {
      matchStage.userId = new mongoose.Types.ObjectId(userId);
    }

    const stats = await WhatsAppQueueMessage.aggregate([
      { $match: matchStage },
      {
        $group: {
          _id: '$whatsappSessionId',
          pending: { $sum: { $cond: [{ $eq: ['$status', 'PENDING'] }, 1, 0] } },
          processing: { $sum: { $cond: [{ $eq: ['$status', 'PROCESSING'] }, 1, 0] } },
          failed: { $sum: { $cond: [{ $eq: ['$status', 'FAILED'] }, 1, 0] } },
          sent: { $sum: { $cond: [{ $eq: ['$status', 'SENT'] }, 1, 0] } },
          total: { $sum: 1 },
          nextScheduledAt: {
            $min: {
              $cond: [{ $eq: ['$status', 'PENDING'] }, '$scheduledAt', null],
            },
          },
        },
      },
    ]);

    // Enrich with session info
    const sessionIds = stats.map((s) => s._id);
    const sessions = await AgentWhatsAppSession.find(
      { _id: { $in: sessionIds } },
      { phoneNumber: 1, name: 1, openwaSessionId: 1 }
    ).lean();

    const sessionMap = new Map(sessions.map((s) => [s._id.toString(), s]));

    return stats.map((s) => {
      const session = sessionMap.get(s._id.toString());
      return {
        sessionId: s._id.toString(),
        openwaSessionId: session?.openwaSessionId || '',
        phoneNumber: session?.phoneNumber || null,
        sessionName: session?.name || 'Unknown',
        pending: s.pending,
        processing: s.processing,
        failed: s.failed,
        sent: s.sent,
        total: s.total,
        nextScheduledAt: s.nextScheduledAt,
      };
    });
  },

  // ----------------------------------------------------------
  // Cancel a single queue message
  // ----------------------------------------------------------
  async cancelMessage(
    queueId: string,
    userId: string,
    userRole: string
  ): Promise<{ success: boolean; error?: string }> {
    await connectDB();

    const message = await WhatsAppQueueMessage.findOne({ queueId }).lean();
    if (!message) {
      return { success: false, error: 'Queue message not found' };
    }

    // Permission check
    if (userRole !== 'ADMIN' && message.userId.toString() !== userId) {
      return { success: false, error: 'Insufficient permissions' };
    }

    if (message.status !== 'PENDING') {
      return { success: false, error: `Cannot cancel message in ${message.status} status` };
    }

    // Update to CANCELLED
    await WhatsAppQueueMessage.updateOne(
      { queueId, status: 'PENDING' },
      { $set: { status: 'CANCELLED' } }
    );

    // Create history record
    const session = await AgentWhatsAppSession.findById(message.whatsappSessionId).lean();

    await WhatsAppMessageHistory.create({
      queueId: message.queueId,
      campaignId: message.campaignId,
      userId: message.userId,
      createdBy: message.createdBy,
      whatsappSessionId: message.whatsappSessionId,
      openwaSessionId: session?.openwaSessionId || '',
      sessionPhoneNumber: session?.phoneNumber || null,
      contactId: message.contactId,
      contactType: message.contactType,
      contactName: message.contactName,
      phone: message.phone,
      message: message.message,
      messageType: message.messageType,
      templateId: message.templateId,
      templateName: message.templateName,
      status: 'CANCELLED',
      scheduledAt: message.scheduledAt,
      sentAt: null,
      attempts: message.attempts,
      error: 'Cancelled by user',
      engineId: null,
    });

    // Remove from active queue
    await WhatsAppQueueMessage.deleteOne({ queueId });

    return { success: true };
  },

  // ----------------------------------------------------------
  // Cancel all PENDING messages in a campaign
  // ----------------------------------------------------------
  async cancelCampaign(
    campaignId: string,
    userId: string,
    userRole: string
  ): Promise<{ success: boolean; cancelledCount: number; error?: string }> {
    await connectDB();

    const query: Record<string, unknown> = {
      campaignId,
      status: 'PENDING',
    };
    if (userRole !== 'ADMIN') {
      query.userId = new mongoose.Types.ObjectId(userId);
    }

    const pendingMessages = await WhatsAppQueueMessage.find(query).lean();
    if (pendingMessages.length === 0) {
      return { success: true, cancelledCount: 0 };
    }

    // Create history records for all cancelled messages
    const sessionIds = Array.from(new Set(pendingMessages.map((m) => m.whatsappSessionId.toString())));
    const sessions = await AgentWhatsAppSession.find({ _id: { $in: sessionIds } }).lean();
    const sessionMap = new Map(sessions.map((s) => [s._id.toString(), s]));

    const historyDocs = pendingMessages.map((m) => {
      const session = sessionMap.get(m.whatsappSessionId.toString());
      return {
        queueId: m.queueId,
        campaignId: m.campaignId,
        userId: m.userId,
        createdBy: m.createdBy,
        whatsappSessionId: m.whatsappSessionId,
        openwaSessionId: session?.openwaSessionId || '',
        sessionPhoneNumber: session?.phoneNumber || null,
        contactId: m.contactId,
        contactType: m.contactType,
        contactName: m.contactName,
        phone: m.phone,
        message: m.message,
        messageType: m.messageType,
        templateId: m.templateId,
        templateName: m.templateName,
        status: 'CANCELLED' as const,
        scheduledAt: m.scheduledAt,
        sentAt: null,
        attempts: m.attempts,
        error: 'Campaign cancelled by user',
        engineId: null,
      };
    });

    await WhatsAppMessageHistory.insertMany(historyDocs);

    // Remove from active queue
    const queueIds = pendingMessages.map((m) => m.queueId);
    await WhatsAppQueueMessage.deleteMany({ queueId: { $in: queueIds } });

    return { success: true, cancelledCount: pendingMessages.length };
  },

  // ----------------------------------------------------------
  // Atomic claim — used by engine
  // ----------------------------------------------------------
  async claimMessage(
    whatsappSessionId: string,
    engineId: string
  ): Promise<IWhatsAppQueueMessageDocument | null> {
    await connectDB();
    const now = new Date();

    // Atomically claim the next due PENDING message for this session
    const claimed = await WhatsAppQueueMessage.findOneAndUpdate(
      {
        whatsappSessionId: new mongoose.Types.ObjectId(whatsappSessionId),
        status: 'PENDING',
        scheduledAt: { $lte: now },
      },
      {
        $set: {
          status: 'PROCESSING',
          processingStartedAt: now,
          processingLeaseUntil: new Date(now.getTime() + PROCESSING_LEASE_MS),
          engineId,
        },
        $inc: { attempts: 1 },
      },
      {
        new: true,
        sort: { scheduledAt: 1 },
      }
    );

    // Also check: no other message is currently PROCESSING for this session
    // This enforces concurrency=1 per session
    if (claimed) {
      const otherProcessing = await WhatsAppQueueMessage.countDocuments({
        whatsappSessionId: new mongoose.Types.ObjectId(whatsappSessionId),
        status: 'PROCESSING',
        _id: { $ne: claimed._id },
      });

      if (otherProcessing > 0) {
        // Another message is already processing for this session — release our claim
        await WhatsAppQueueMessage.updateOne(
          { _id: claimed._id },
          {
            $set: {
              status: 'PENDING',
              processingStartedAt: null,
              processingLeaseUntil: null,
              engineId: null,
            },
            $inc: { attempts: -1 },
          }
        );
        return null;
      }
    }

    return claimed;
  },

  // ----------------------------------------------------------
  // Send message — used by engine via internal API
  // ----------------------------------------------------------
  async sendMessage(
    queueId: string,
    whatsappSessionId: string,
    engineId: string
  ): Promise<{
    success: boolean;
    status?: string;
    providerMessageId?: string;
    error?: string;
    shouldRetry?: boolean;
  }> {
    await connectDB();

    // 1. Load the queue message
    const message = await WhatsAppQueueMessage.findOne({ queueId });
    if (!message) {
      return { success: false, error: 'Queue message not found' };
    }

    // 2. Verify session ownership
    if (message.whatsappSessionId.toString() !== whatsappSessionId) {
      return { success: false, error: 'Session mismatch — queueId does not belong to this session' };
    }

    // 3. Idempotency — if already SENT, return existing result
    if (message.status === 'SENT') {
      return {
        success: true,
        status: 'SENT',
        providerMessageId: message.providerMessageId || undefined,
      };
    }

    // 4. Must be in PROCESSING state
    if (message.status !== 'PROCESSING') {
      return { success: false, error: `Message is in ${message.status} state, expected PROCESSING` };
    }

    // 5. Get the session details
    const session = await AgentWhatsAppSession.findById(whatsappSessionId).lean();
    if (!session) {
      return { success: false, error: 'WhatsApp session not found', shouldRetry: false };
    }

    // 6. Check if we're in test mode
    if (process.env.QUEUE_TEST_MODE === 'true') {
      return this._simulateSend(message, session, engineId);
    }

    // 7. Check session is connected
    const liveStatus = await AgentSessionService.getLiveStatus(session.agentId.toString());
    if (!liveStatus || liveStatus.status !== 'connected') {
      // Session is offline — do NOT send through another session
      // Mark as failed for this attempt, but allow retry
      await WhatsAppQueueMessage.updateOne(
        { queueId },
        {
          $set: {
            lastAttemptAt: new Date(),
            lastError: 'WhatsApp session offline',
            status: 'PENDING', // Reset to PENDING for retry
            processingStartedAt: null,
            processingLeaseUntil: null,
            engineId: null,
            scheduledAt: new Date(Date.now() + (RETRY_DELAYS_MS[message.attempts - 1] || RETRY_DELAYS_MS[RETRY_DELAYS_MS.length - 1])),
          },
        }
      );
      return { success: false, error: 'WhatsApp session offline', shouldRetry: true };
    }

    // 8. Send the message using existing OpenWA implementation
    try {
      let result: Record<string, unknown> = {};
      const recipientPhone = normalizePhone(message.phone);

      switch (message.messageType) {
        case 'text':
          result = (await MessageService.sendText(
            session.openwaSessionId,
            recipientPhone,
            message.message
          )) as Record<string, unknown>;
          break;

        case 'template':
          if (message.templateName) {
            result = (await MessageService.sendTemplate(
              session.openwaSessionId,
              recipientPhone,
              message.templateName,
              message.templateVars || {}
            )) as Record<string, unknown>;
          }
          break;

        case 'image':
          if (message.mediaUrl) {
            result = (await MessageService.sendImage(
              session.openwaSessionId,
              recipientPhone,
              message.mediaUrl,
              message.mediaCaption || undefined
            )) as Record<string, unknown>;
          }
          break;

        case 'video':
          if (message.mediaUrl) {
            result = (await MessageService.sendVideo(
              session.openwaSessionId,
              recipientPhone,
              message.mediaUrl,
              message.mediaCaption || undefined
            )) as Record<string, unknown>;
          }
          break;

        case 'audio':
          if (message.mediaUrl) {
            result = (await MessageService.sendAudio(
              session.openwaSessionId,
              recipientPhone,
              message.mediaUrl,
              true
            )) as Record<string, unknown>;
          }
          break;

        case 'document':
          if (message.mediaUrl) {
            result = (await MessageService.sendDocument(
              session.openwaSessionId,
              recipientPhone,
              message.mediaUrl,
              message.mediaFilename || 'document',
              message.mediaCaption || undefined
            )) as Record<string, unknown>;
          }
          break;
      }

      const providerMessageId = (result?.messageId || result?.id) as string | undefined;

      // 9. Success — update queue message
      const now = new Date();
      await WhatsAppQueueMessage.updateOne(
        { queueId },
        {
          $set: {
            status: 'SENT',
            sentAt: now,
            lastAttemptAt: now,
            providerMessageId: providerMessageId || null,
          },
        }
      );

      // 10. Create history record
      await WhatsAppMessageHistory.create({
        queueId: message.queueId,
        campaignId: message.campaignId,
        userId: message.userId,
        createdBy: message.createdBy,
        whatsappSessionId: message.whatsappSessionId,
        openwaSessionId: session.openwaSessionId,
        sessionPhoneNumber: session.phoneNumber,
        contactId: message.contactId,
        contactType: message.contactType,
        contactName: message.contactName,
        phone: message.phone,
        message: message.message,
        messageType: message.messageType,
        templateId: message.templateId,
        templateName: message.templateName,
        status: 'SUCCESS',
        scheduledAt: message.scheduledAt,
        sentAt: now,
        attempts: message.attempts,
        providerMessageId: providerMessageId || null,
        providerResponse: result || null,
        engineId,
      });

      // 11. Persist outbound message in conversation (existing CRM behavior)
      try {
        const dbSession = await AgentWhatsAppSession.findById(whatsappSessionId).lean();
        if (dbSession) {
          const chatId = normalizePhone(message.phone);
          const conversation = await WhatsAppConversation.findOneAndUpdate(
            { sessionId: dbSession._id.toString(), chatId },
            {
              $set: {
                lastMessage: { text: message.message, timestamp: now, fromMe: true },
                lastActivityAt: now,
                status: 'active',
              },
              $setOnInsert: { name: chatId.split('@')[0] || chatId },
            },
            { upsert: true, new: true }
          );

          await WhatsAppMessage.create({
            conversationId: conversation._id,
            sessionId: dbSession._id.toString(),
            chatId,
            fromMe: true,
            body: message.message,
            messageType: message.messageType === 'template' ? 'text' : message.messageType,
            mediaUrl: message.mediaUrl || null,
            mediaMimeType: null,
            fileName: message.mediaFilename || null,
            status: 'sent',
            openwaMessageId: providerMessageId || null,
            timestamp: now,
          });
        }
      } catch (err) {
        console.warn('[QueueService] Failed to persist conversation message:', err);
        // Non-critical — the WhatsApp message was already sent
      }

      // 12. Audit log
      try {
        await createAuditLog({
          actorId: message.userId.toString(),
          action: AuditAction.WHATSAPP_MESSAGE_SEND,
          targetType: TargetType.WHATSAPP_MESSAGE,
          targetId: providerMessageId || message.queueId,
          payload: {
            queueId: message.queueId,
            campaignId: message.campaignId,
            phone: message.phone,
            contactType: message.contactType,
            via: 'queue',
          },
        });
      } catch {
        // Non-critical
      }

      // 13. Remove from active queue
      await WhatsAppQueueMessage.deleteOne({ queueId });

      return {
        success: true,
        status: 'SENT',
        providerMessageId: providerMessageId || undefined,
      };
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Unknown send error';

      // Check if we should retry
      if (message.attempts < message.maxAttempts) {
        const retryDelay = RETRY_DELAYS_MS[message.attempts - 1] || RETRY_DELAYS_MS[RETRY_DELAYS_MS.length - 1];
        await WhatsAppQueueMessage.updateOne(
          { queueId },
          {
            $set: {
              status: 'PENDING',
              lastAttemptAt: new Date(),
              lastError: errorMessage,
              processingStartedAt: null,
              processingLeaseUntil: null,
              engineId: null,
              scheduledAt: new Date(Date.now() + retryDelay),
            },
          }
        );
        return { success: false, error: errorMessage, shouldRetry: true };
      }

      // Permanently failed
      return { success: false, error: errorMessage, shouldRetry: false };
    }
  },

  // ----------------------------------------------------------
  // Mark message as permanently failed
  // ----------------------------------------------------------
  async failMessage(
    queueId: string,
    whatsappSessionId: string,
    engineId: string,
    error: string
  ): Promise<{ success: boolean }> {
    await connectDB();

    const message = await WhatsAppQueueMessage.findOne({ queueId }).lean();
    if (!message) {
      return { success: false };
    }

    const session = await AgentWhatsAppSession.findById(message.whatsappSessionId).lean();

    // Create FAILED history
    await WhatsAppMessageHistory.create({
      queueId: message.queueId,
      campaignId: message.campaignId,
      userId: message.userId,
      createdBy: message.createdBy,
      whatsappSessionId: message.whatsappSessionId,
      openwaSessionId: session?.openwaSessionId || '',
      sessionPhoneNumber: session?.phoneNumber || null,
      contactId: message.contactId,
      contactType: message.contactType,
      contactName: message.contactName,
      phone: message.phone,
      message: message.message,
      messageType: message.messageType,
      templateId: message.templateId,
      templateName: message.templateName,
      status: 'FAILED',
      scheduledAt: message.scheduledAt,
      sentAt: null,
      attempts: message.attempts,
      error,
      engineId,
    });

    // Remove from active queue
    await WhatsAppQueueMessage.deleteOne({ queueId });

    return { success: true };
  },

  // ----------------------------------------------------------
  // Recover stale PROCESSING messages (lease expired)
  // ----------------------------------------------------------
  async recoverStaleMessages(engineId: string): Promise<number> {
    await connectDB();
    const now = new Date();

    const result = await WhatsAppQueueMessage.updateMany(
      {
        status: 'PROCESSING',
        processingLeaseUntil: { $lt: now },
      },
      {
        $set: {
          status: 'PENDING',
          processingStartedAt: null,
          processingLeaseUntil: null,
          engineId: null,
          lastError: `Recovered from stale PROCESSING by ${engineId}`,
        },
      }
    );

    return result.modifiedCount;
  },

  // ----------------------------------------------------------
  // Get history with filters
  // ----------------------------------------------------------
  async getHistory(filters: {
    userId?: string;
    userRole?: string;
    whatsappSessionId?: string;
    status?: string;
    contactType?: string;
    campaignId?: string;
    search?: string;
    startDate?: string;
    endDate?: string;
    page?: number;
    limit?: number;
  }) {
    await connectDB();
    const query: Record<string, unknown> = {};

    if (filters.userRole !== 'ADMIN' && filters.userId) {
      query.userId = new mongoose.Types.ObjectId(filters.userId);
    }

    if (filters.whatsappSessionId) {
      query.whatsappSessionId = new mongoose.Types.ObjectId(filters.whatsappSessionId);
    }
    if (filters.status) {
      query.status = filters.status;
    }
    if (filters.contactType) {
      query.contactType = filters.contactType;
    }
    if (filters.campaignId) {
      query.campaignId = filters.campaignId;
    }
    if (filters.search) {
      query.$or = [
        { contactName: { $regex: filters.search, $options: 'i' } },
        { phone: { $regex: filters.search, $options: 'i' } },
        { message: { $regex: filters.search, $options: 'i' } },
      ];
    }
    if (filters.startDate || filters.endDate) {
      const dateFilter: Record<string, unknown> = {};
      if (filters.startDate) dateFilter.$gte = new Date(filters.startDate);
      if (filters.endDate) dateFilter.$lte = new Date(filters.endDate);
      query.createdAt = dateFilter;
    }

    const page = filters.page || 1;
    const limit = filters.limit || 50;
    const skip = (page - 1) * limit;

    const [data, total] = await Promise.all([
      WhatsAppMessageHistory.find(query)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      WhatsAppMessageHistory.countDocuments(query),
    ]);

    return { data, total, page, limit };
  },

  // ----------------------------------------------------------
  // Get history stats for today
  // ----------------------------------------------------------
  async getHistoryStats(userId?: string, userRole?: string) {
    await connectDB();
    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);

    const match: Record<string, unknown> = { createdAt: { $gte: todayStart } };
    if (userRole !== 'ADMIN' && userId) {
      match.userId = new mongoose.Types.ObjectId(userId);
    }

    const stats = await WhatsAppMessageHistory.aggregate([
      { $match: match },
      {
        $group: {
          _id: null,
          sentToday: { $sum: { $cond: [{ $eq: ['$status', 'SUCCESS'] }, 1, 0] } },
          failedToday: { $sum: { $cond: [{ $eq: ['$status', 'FAILED'] }, 1, 0] } },
          cancelledToday: { $sum: { $cond: [{ $eq: ['$status', 'CANCELLED'] }, 1, 0] } },
          totalToday: { $sum: 1 },
        },
      },
    ]);

    return stats[0] || { sentToday: 0, failedToday: 0, cancelledToday: 0, totalToday: 0 };
  },

  // ----------------------------------------------------------
  // Re-queue a failed/cancelled message from history
  // ----------------------------------------------------------
  async requeueFromHistory(
    historyId: string,
    userId: string,
    userRole: string
  ): Promise<{ success: boolean; queueId?: string; scheduledAt?: Date; error?: string }> {
    await connectDB();

    const historyRecord = await WhatsAppMessageHistory.findOne({ historyId }).lean();
    if (!historyRecord) {
      return { success: false, error: 'History record not found' };
    }

    // Only FAILED and CANCELLED messages can be re-queued
    if (historyRecord.status !== 'FAILED' && historyRecord.status !== 'CANCELLED') {
      return { success: false, error: `Cannot re-queue a message with status ${historyRecord.status}` };
    }

    // Permission check
    if (userRole !== 'ADMIN' && historyRecord.userId.toString() !== userId) {
      return { success: false, error: 'Insufficient permissions' };
    }

    // Validate the session still exists and is accessible
    const access = await this.validateSessionAccess(
      userId,
      userRole,
      historyRecord.whatsappSessionId.toString()
    );
    if (!access.valid) {
      return { success: false, error: access.error || 'Session access denied' };
    }

    // Schedule: append to end of session's existing queue
    const latestExisting = await this.getSessionLatestScheduledAt(
      historyRecord.whatsappSessionId.toString()
    );
    const now = new Date();
    let scheduledAt: Date;
    if (latestExisting && latestExisting.getTime() > now.getTime()) {
      scheduledAt = new Date(latestExisting.getTime() + randomGap());
    } else {
      scheduledAt = new Date(now.getTime() + INITIAL_DELAY_MS);
    }

    const newQueueId = crypto.randomUUID();

    await WhatsAppQueueMessage.create({
      queueId: newQueueId,
      campaignId: historyRecord.campaignId,
      userId: historyRecord.userId,
      createdBy: historyRecord.createdBy,
      whatsappSessionId: historyRecord.whatsappSessionId,
      contactId: historyRecord.contactId,
      contactType: historyRecord.contactType,
      contactName: historyRecord.contactName,
      phone: historyRecord.phone,
      message: historyRecord.message,
      messageType: historyRecord.messageType,
      templateId: historyRecord.templateId,
      templateName: historyRecord.templateName,
      templateVars: null,
      mediaUrl: null,
      mediaCaption: null,
      mediaFilename: null,
      status: 'PENDING',
      scheduledAt,
      attempts: 0,
      maxAttempts: 3,
    });

    return { success: true, queueId: newQueueId, scheduledAt };
  },

  // ----------------------------------------------------------
  // Bulk re-queue multiple failed/cancelled messages from history
  // ----------------------------------------------------------
  async bulkRequeueFromHistory(
    historyIds: string[],
    userId: string,
    userRole: string
  ): Promise<{ success: boolean; requeuedCount: number; errors: string[] }> {
    const errors: string[] = [];
    let requeuedCount = 0;

    for (const historyId of historyIds) {
      const result = await this.requeueFromHistory(historyId, userId, userRole);
      if (result.success) {
        requeuedCount++;
      } else {
        errors.push(`${historyId}: ${result.error}`);
      }
    }

    return { success: requeuedCount > 0, requeuedCount, errors };
  },

  // ----------------------------------------------------------
  // Test mode simulation
  // ----------------------------------------------------------
  async _simulateSend(
    message: IWhatsAppQueueMessageDocument,
    session: { openwaSessionId: string; phoneNumber: string | null },
    engineId: string
  ): Promise<{
    success: boolean;
    status?: string;
    providerMessageId?: string;
    error?: string;
    shouldRetry?: boolean;
  }> {
    // Simulate a random success/failure (90% success rate in test mode)
    const willSucceed = Math.random() < 0.9;

    if (willSucceed) {
      const providerMessageId = `test_${crypto.randomUUID().slice(0, 8)}`;
      const now = new Date();

      await WhatsAppQueueMessage.updateOne(
        { queueId: message.queueId },
        {
          $set: {
            status: 'SENT',
            sentAt: now,
            lastAttemptAt: now,
            providerMessageId,
          },
        }
      );

      await WhatsAppMessageHistory.create({
        queueId: message.queueId,
        campaignId: message.campaignId,
        userId: message.userId,
        createdBy: message.createdBy,
        whatsappSessionId: message.whatsappSessionId,
        openwaSessionId: session.openwaSessionId,
        sessionPhoneNumber: session.phoneNumber,
        contactId: message.contactId,
        contactType: message.contactType,
        contactName: message.contactName,
        phone: message.phone,
        message: message.message,
        messageType: message.messageType,
        templateId: message.templateId,
        templateName: message.templateName,
        status: 'SUCCESS',
        scheduledAt: message.scheduledAt,
        sentAt: now,
        attempts: message.attempts,
        providerMessageId,
        providerResponse: { test: true },
        engineId,
      });

      await WhatsAppQueueMessage.deleteOne({ queueId: message.queueId });

      return { success: true, status: 'SENT', providerMessageId };
    }

    // Simulate failure
    return { success: false, error: 'Test mode simulated failure', shouldRetry: message.attempts < message.maxAttempts };
  },
};
