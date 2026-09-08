import mongoose, { Schema, Document, Model } from 'mongoose';
import crypto from 'crypto';

// ============================================================
// WhatsApp Queue Message — Active queue for pending messages
// ============================================================

export type QueueContactType = 'CLIENT' | 'BUSINESS';
export type QueueMessageStatus = 'PENDING' | 'PROCESSING' | 'SENT' | 'FAILED' | 'CANCELLED';
export type QueueMessageType = 'text' | 'template' | 'image' | 'video' | 'audio' | 'document';

export interface IWhatsAppQueueMessageDocument extends Document {
  queueId: string;
  campaignId: string;
  userId: mongoose.Types.ObjectId;
  createdBy: string;
  whatsappSessionId: mongoose.Types.ObjectId;
  contactId: mongoose.Types.ObjectId;
  contactType: QueueContactType;
  contactName: string;
  phone: string;
  message: string;
  messageType: QueueMessageType;
  templateId: string | null;
  templateName: string | null;
  templateVars: Record<string, string> | null;
  mediaUrl: string | null;
  mediaCaption: string | null;
  mediaFilename: string | null;
  status: QueueMessageStatus;
  scheduledAt: Date;
  processingStartedAt: Date | null;
  processingLeaseUntil: Date | null;
  sentAt: Date | null;
  attempts: number;
  maxAttempts: number;
  lastAttemptAt: Date | null;
  lastError: string | null;
  engineId: string | null;
  providerMessageId: string | null;
  createdAt: Date;
  updatedAt: Date;
}

const WhatsAppQueueMessageSchema = new Schema<IWhatsAppQueueMessageDocument>(
  {
    queueId: {
      type: String,
      required: true,
      unique: true,
      default: () => crypto.randomUUID(),
    },
    campaignId: { type: String, required: true },
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    createdBy: { type: String, required: true },
    whatsappSessionId: {
      type: Schema.Types.ObjectId,
      ref: 'AgentWhatsAppSession',
      required: true,
    },
    contactId: { type: Schema.Types.ObjectId, required: true },
    contactType: {
      type: String,
      enum: ['CLIENT', 'BUSINESS'],
      required: true,
    },
    contactName: { type: String, required: true },
    phone: { type: String, required: true },
    message: { type: String, required: true },
    messageType: {
      type: String,
      enum: ['text', 'template', 'image', 'video', 'audio', 'document'],
      default: 'text',
    },
    templateId: { type: String, default: null },
    templateName: { type: String, default: null },
    templateVars: { type: Schema.Types.Mixed, default: null },
    mediaUrl: { type: String, default: null },
    mediaCaption: { type: String, default: null },
    mediaFilename: { type: String, default: null },
    status: {
      type: String,
      enum: ['PENDING', 'PROCESSING', 'SENT', 'FAILED', 'CANCELLED'],
      default: 'PENDING',
    },
    scheduledAt: { type: Date, required: true },
    processingStartedAt: { type: Date, default: null },
    processingLeaseUntil: { type: Date, default: null },
    sentAt: { type: Date, default: null },
    attempts: { type: Number, default: 0 },
    maxAttempts: { type: Number, default: 3 },
    lastAttemptAt: { type: Date, default: null },
    lastError: { type: String, default: null },
    engineId: { type: String, default: null },
    providerMessageId: { type: String, default: null },
  },
  { timestamps: true }
);

// Primary query index for engine polling — claim due messages per session
WhatsAppQueueMessageSchema.index(
  { whatsappSessionId: 1, status: 1, scheduledAt: 1 },
  { name: 'idx_session_status_scheduled' }
);

// Campaign-level operations (cancel campaign, list by campaign)
WhatsAppQueueMessageSchema.index({ campaignId: 1 }, { name: 'idx_campaignId' });

// User-scoped queries
WhatsAppQueueMessageSchema.index({ userId: 1 }, { name: 'idx_userId' });

// Contact lookup
WhatsAppQueueMessageSchema.index({ contactId: 1 }, { name: 'idx_contactId' });

// Status filter
WhatsAppQueueMessageSchema.index({ status: 1 }, { name: 'idx_status' });

// Session timeline lookup — finding latest scheduled message for a session
WhatsAppQueueMessageSchema.index(
  { whatsappSessionId: 1, scheduledAt: -1 },
  { name: 'idx_session_schedule_desc' }
);

const WhatsAppQueueMessage: Model<IWhatsAppQueueMessageDocument> =
  mongoose.models.WhatsAppQueueMessage ||
  mongoose.model<IWhatsAppQueueMessageDocument>('WhatsAppQueueMessage', WhatsAppQueueMessageSchema);

export default WhatsAppQueueMessage;
