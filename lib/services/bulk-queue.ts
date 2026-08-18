import mongoose from 'mongoose';
import { Queue } from 'bullmq';
import connectDB from '@/lib/db';
import WhatsAppBroadcast from '@/models/WhatsAppBroadcast';
import WhatsAppMessageLog from '@/models/WhatsAppMessageLog';
import { createAuditLog } from '@/lib/audit';
import { AuditAction, TargetType, WhatsAppMessageStatus } from '@/types';
import { MessageService } from './openwa.messages';
import { env } from '@/lib/whatsapp/env';

export const BULK_QUEUE_NAME = 'whatsapp-bulk-send';

export interface BulkJobData {
  batchId: string;
  sessionId: string;
  agentId: string;
  to: string;
  message: string;
  type: 'text' | 'image' | 'video' | 'audio' | 'document' | 'template';
  mediaUrl?: string;
  templateName?: string;
  vars?: Record<string, string>;
  delayMs: number;
}

interface QueuedJob {
  id: string;
  data: BulkJobData;
  status: 'pending' | 'processing' | 'completed' | 'failed' | 'cancelled';
  attempts: number;
  maxAttempts: number;
  error?: string;
}

let bullQueue: Queue<BulkJobData> | null = null;

function getBullQueue(): Queue<BulkJobData> | null {
  if (bullQueue) return bullQueue;
  if (!env.redisUrl) return null;
  try {
    bullQueue = new Queue<BulkJobData>(BULK_QUEUE_NAME, { connection: { url: env.redisUrl } });
    return bullQueue;
  } catch {
    return null;
  }
}

class InMemoryBulkQueue {
  private jobs = new Map<string, QueuedJob>();
  private processing = false;
  private queue: QueuedJob[] = [];

  async add(id: string, data: BulkJobData, options?: { attempts?: number }): Promise<string> {
    const q = getBullQueue();
    if (q) {
      await q.add(id, data, {
        attempts: options?.attempts || 3,
        backoff: { type: 'exponential', delay: 2000 },
      });
      return id;
    }
    const job: QueuedJob = {
      id,
      data,
      status: 'pending',
      attempts: 0,
      maxAttempts: options?.attempts || 3,
    };
    this.jobs.set(id, job);
    this.queue.push(job);
    this.processNext();
    return id;
  }

  private async processNext(): Promise<void> {
    if (this.processing) return;
    this.processing = true;
    while (this.queue.length > 0) {
      const job = this.queue.shift()!;
      if (job.status === 'cancelled') continue;
      await connectDB();
      const broadcast = await WhatsAppBroadcast.findOne({ batchId: job.data.batchId }).lean();
      if (broadcast?.status === 'CANCELLED') { job.status = 'cancelled'; continue; }
      job.status = 'processing';
      job.attempts++;
      try {
        await new Promise(r => setTimeout(r, job.data.delayMs));
        let result: { messageId?: string } = {};
        const { sessionId, to, message, type, mediaUrl, templateName, vars } = job.data;
        if (type === 'template' && templateName) {
          result = await MessageService.sendTemplate(sessionId, to, templateName, vars || {}) as { messageId?: string };
        } else if (type === 'image' && mediaUrl) {
          result = await MessageService.sendImage(sessionId, to, mediaUrl, message) as { messageId?: string };
        } else if (type === 'video' && mediaUrl) {
          result = await MessageService.sendVideo(sessionId, to, mediaUrl, message) as { messageId?: string };
        } else if (type === 'audio' && mediaUrl) {
          result = await MessageService.sendAudio(sessionId, to, mediaUrl) as { messageId?: string };
        } else if (type === 'document' && mediaUrl) {
          result = await MessageService.sendDocument(sessionId, to, mediaUrl, message) as { messageId?: string };
        } else {
          result = await MessageService.sendText(sessionId, to, message) as { messageId?: string };
        }
        const messageId = result?.messageId as string | undefined;
        await WhatsAppBroadcast.findOneAndUpdate({ batchId: job.data.batchId }, { $inc: { sent: 1 } });
        await WhatsAppMessageLog.create({
          agentId: new mongoose.Types.ObjectId(job.data.agentId),
          sessionId: job.data.sessionId,
          recipientType: 'bulk', recipientId: job.data.to, recipientPhone: job.data.to,
          templateName: null, templateId: null, messageBody: job.data.message,
          status: WhatsAppMessageStatus.SENT, openwaMessageId: messageId, batchId: job.data.batchId,
        });
        await createAuditLog({
          actorId: job.data.agentId, action: AuditAction.WHATSAPP_MESSAGE_SEND,
          targetType: TargetType.WHATSAPP_MESSAGE, targetId: messageId || job.id,
          payload: { batchId: job.data.batchId, chatId: job.data.to, type: job.data.type },
        });
        job.status = 'completed';
      } catch (err) {
        const errorMsg = err instanceof Error ? err.message : 'Unknown error';
        await WhatsAppBroadcast.findOneAndUpdate({ batchId: job.data.batchId }, { $inc: { failed: 1 } });
        await WhatsAppMessageLog.create({
          agentId: new mongoose.Types.ObjectId(job.data.agentId), sessionId: job.data.sessionId,
          recipientType: 'bulk', recipientId: job.data.to, recipientPhone: job.data.to,
          templateName: null, templateId: null, messageBody: job.data.message,
          status: WhatsAppMessageStatus.FAILED, errorMessage: errorMsg, batchId: job.data.batchId,
        });
        await createAuditLog({
          actorId: job.data.agentId, action: AuditAction.WHATSAPP_MESSAGE_SEND,
          targetType: TargetType.WHATSAPP_MESSAGE, targetId: job.id,
          payload: { batchId: job.data.batchId, chatId: job.data.to, error: errorMsg },
        });
        if (job.attempts < job.maxAttempts) {
          job.status = 'pending';
          this.queue.push(job);
        } else {
          job.status = 'failed';
          job.error = errorMsg;
        }
      }
    }
    this.processing = false;
  }

  async cancel(batchId: string): Promise<void> {
    const q = getBullQueue();
    if (q) {
      const jobs = await q.getJobs(['waiting', 'delayed']);
      for (const j of jobs) {
        if (j.data?.batchId === batchId) await j.remove();
      }
      return;
    }
    this.jobs.forEach((job) => {
      if (job.data.batchId === batchId && job.status === 'pending') job.status = 'cancelled';
    });
    this.queue = this.queue.filter(j => !(j.data.batchId === batchId && j.status === 'pending'));
  }

  getBatchStatus(batchId: string) {
    const q = getBullQueue();
    if (q) {
      return this.getBullBatchStatus(q, batchId);
    }
    const jobs = Array.from(this.jobs.values()).filter(j => j.data.batchId === batchId);
    return {
      total: jobs.length,
      completed: jobs.filter(j => j.status === 'completed').length,
      failed: jobs.filter(j => j.status === 'failed').length,
      pending: jobs.filter(j => j.status === 'pending' || j.status === 'processing').length,
      cancelled: jobs.filter(j => j.status === 'cancelled').length,
    };
  }

  private async getBullBatchStatus(q: Queue<BulkJobData>, batchId: string) {
    try {
      const jobs = await q.getJobs(['waiting', 'active', 'completed', 'failed', 'delayed']);
      const matching = jobs.filter(j => j.data?.batchId === batchId);
      return {
        total: matching.length,
        completed: matching.filter(j => j.finishedOn).length,
        failed: matching.filter(j => j.failedReason).length,
        pending: matching.filter(j => !j.finishedOn && !j.failedReason).length,
        cancelled: 0,
      };
    } catch {
      return { total: 0, completed: 0, failed: 0, pending: 0, cancelled: 0 };
    }
  }

  async close(): Promise<void> {
    const q = getBullQueue();
    if (q) {
      await q.close();
      bullQueue = null;
    }
  }
}

export const bulkSendQueue = new InMemoryBulkQueue();

export async function startBulkWorker(): Promise<void> {
  if (!env.redisUrl) {
    console.warn('[BulkWorker] REDIS_URL not set — worker not started');
    return;
  }
  const { Worker } = await import('bullmq');
  const worker = new Worker<BulkJobData>(
    BULK_QUEUE_NAME,
    async (job) => {
      const { sessionId, to, message, type, mediaUrl, templateName, vars } = job.data;
      let result: { messageId?: string } = {};
      if (type === 'template' && templateName) {
        result = await MessageService.sendTemplate(sessionId, to, templateName, vars || {}) as { messageId?: string };
      } else if (type === 'image' && mediaUrl) {
        result = await MessageService.sendImage(sessionId, to, mediaUrl, message) as { messageId?: string };
      } else if (type === 'video' && mediaUrl) {
        result = await MessageService.sendVideo(sessionId, to, mediaUrl, message) as { messageId?: string };
      } else if (type === 'audio' && mediaUrl) {
        result = await MessageService.sendAudio(sessionId, to, mediaUrl) as { messageId?: string };
      } else if (type === 'document' && mediaUrl) {
        result = await MessageService.sendDocument(sessionId, to, mediaUrl, message) as { messageId?: string };
      } else {
        result = await MessageService.sendText(sessionId, to, message) as { messageId?: string };
      }
      return result;
    },
    { connection: { url: env.redisUrl }, concurrency: 5 }
  );
  worker.on('completed', async (job) => {
    if (!job) return;
    const { batchId, agentId, to, message, type, sessionId } = job.data;
    const messageId = (job.returnvalue as { messageId?: string })?.messageId;
    await connectDB();
    await WhatsAppBroadcast.findOneAndUpdate({ batchId }, { $inc: { sent: 1 } });
    await WhatsAppMessageLog.create({
      agentId: new mongoose.Types.ObjectId(agentId), sessionId,
      recipientType: 'bulk', recipientId: to, recipientPhone: to,
      templateName: null, templateId: null, messageBody: message,
      status: WhatsAppMessageStatus.SENT, openwaMessageId: messageId, batchId,
    });
    await createAuditLog({
      actorId: agentId, action: AuditAction.WHATSAPP_MESSAGE_SEND,
      targetType: TargetType.WHATSAPP_MESSAGE, targetId: messageId || job.id!,
      payload: { batchId, chatId: to, type },
    });
  });
  worker.on('failed', async (job, error) => {
    if (!job) return;
    const { batchId, agentId, to, message, sessionId } = job.data;
    await connectDB();
    await WhatsAppBroadcast.findOneAndUpdate({ batchId }, { $inc: { failed: 1 } });
    await WhatsAppMessageLog.create({
      agentId: new mongoose.Types.ObjectId(agentId), sessionId,
      recipientType: 'bulk', recipientId: to, recipientPhone: to,
      templateName: null, templateId: null, messageBody: message,
      status: WhatsAppMessageStatus.FAILED, errorMessage: error.message, batchId,
    });
    await createAuditLog({
      actorId: agentId, action: AuditAction.WHATSAPP_MESSAGE_SEND,
      targetType: TargetType.WHATSAPP_MESSAGE, targetId: job.id!,
      payload: { batchId, chatId: to, error: error.message },
    });
  });
  worker.on('error', (err) => console.warn('[BulkWorker] error:', err.message));
}
