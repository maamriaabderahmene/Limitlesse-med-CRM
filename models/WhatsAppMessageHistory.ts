import mongoose, { Schema, Document, Model } from 'mongoose';
import crypto from 'crypto';

// ============================================================
// WhatsApp Message History — Permanent audit trail
// ============================================================

export type HistoryStatus = 'SUCCESS' | 'FAILED' | 'CANCELLED';
export type HistoryContactType = 'CLIENT' | 'BUSINESS';

export interface IWhatsAppMessageHistoryDocument extends Document {
  historyId: string;
  queueId: string;
  campaignId: string;
  userId: mongoose.Types.ObjectId;
  createdBy: string;
  whatsappSessionId: mongoose.Types.ObjectId;
  openwaSessionId: string;
  sessionPhoneNumber: string | null;
  contactId: mongoose.Types.ObjectId;
  contactType: HistoryContactType;
  contactName: string;
  phone: string;
  message: string;
  messageType: string;
  templateId: string | null;
  templateName: string | null;
  status: HistoryStatus;
  scheduledAt: Date;
  sentAt: Date | null;
  attempts: number;
  error: string | null;
  providerMessageId: string | null;
  providerResponse: Record<string, unknown> | null;
  engineId: string | null;
  createdAt: Date;
  updatedAt: Date;
}

const WhatsAppMessageHistorySchema = new Schema<IWhatsAppMessageHistoryDocument>(
  {
    historyId: {
      type: String,
      required: true,
      unique: true,
      default: () => crypto.randomUUID(),
    },
    queueId: { type: String, required: true },
    campaignId: { type: String, required: true },
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    createdBy: { type: String, required: true },
    whatsappSessionId: {
      type: Schema.Types.ObjectId,
      ref: 'AgentWhatsAppSession',
      required: true,
    },
    openwaSessionId: { type: String, required: true },
    sessionPhoneNumber: { type: String, default: null },
    contactId: { type: Schema.Types.ObjectId, required: true },
    contactType: {
      type: String,
      enum: ['CLIENT', 'BUSINESS'],
      required: true,
    },
    contactName: { type: String, required: true },
    phone: { type: String, required: true },
    message: { type: String, required: true },
    messageType: { type: String, default: 'text' },
    templateId: { type: String, default: null },
    templateName: { type: String, default: null },
    status: {
      type: String,
      enum: ['SUCCESS', 'FAILED', 'CANCELLED'],
      required: true,
    },
    scheduledAt: { type: Date, required: true },
    sentAt: { type: Date, default: null },
    attempts: { type: Number, default: 0 },
    error: { type: String, default: null },
    providerMessageId: { type: String, default: null },
    providerResponse: { type: Schema.Types.Mixed, default: null },
    engineId: { type: String, default: null },
  },
  { timestamps: true }
);

// Unique reference to the original queue message
WhatsAppMessageHistorySchema.index({ queueId: 1 }, { unique: true, name: 'idx_queueId_unique' });

// Session-level audit queries
WhatsAppMessageHistorySchema.index({ whatsappSessionId: 1 }, { name: 'idx_history_sessionId' });

// User-scoped queries
WhatsAppMessageHistorySchema.index({ userId: 1 }, { name: 'idx_history_userId' });

// Campaign tracking
WhatsAppMessageHistorySchema.index({ campaignId: 1 }, { name: 'idx_history_campaignId' });

// Contact lookup
WhatsAppMessageHistorySchema.index({ contactId: 1 }, { name: 'idx_history_contactId' });

// Time-based queries (most recent first)
WhatsAppMessageHistorySchema.index({ sentAt: -1 }, { name: 'idx_history_sentAt' });

// Status filter
WhatsAppMessageHistorySchema.index({ status: 1 }, { name: 'idx_history_status' });

const WhatsAppMessageHistory: Model<IWhatsAppMessageHistoryDocument> =
  mongoose.models.WhatsAppMessageHistory ||
  mongoose.model<IWhatsAppMessageHistoryDocument>('WhatsAppMessageHistory', WhatsAppMessageHistorySchema);

export default WhatsAppMessageHistory;
