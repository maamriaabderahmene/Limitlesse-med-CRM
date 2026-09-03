import mongoose, { Schema, Document, Model } from 'mongoose';

export interface IWhatsAppQueueMessageDocument extends Document {
  queueId: string;
  campaignId: string;
  campaignName: string;
  userId: mongoose.Types.ObjectId;
  createdBy: mongoose.Types.ObjectId;
  whatsappSessionId: mongoose.Types.ObjectId;
  contactId: string;
  contactType: 'CLIENT' | 'BUSINESS';
  phone: string;
  message: string;
  templateId: string | null;
  templateName: string | null;
  status: 'PENDING' | 'PROCESSING' | 'SENT' | 'FAILED' | 'CANCELLED';
  scheduledAt: Date;
  processingStartedAt: Date | null;
  processingLeaseUntil: Date | null;
  sentAt: Date | null;
  attempts: number;
  lastAttemptAt: Date | null;
  lastError: string | null;
  engineId: string | null;
  createdAt: Date;
  updatedAt: Date;
}

const WhatsAppQueueMessageSchema = new Schema<IWhatsAppQueueMessageDocument>(
  {
    queueId: { type: String, required: true, unique: true },
    campaignId: { type: String, required: true },
    campaignName: { type: String, default: '' },
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    whatsappSessionId: { type: Schema.Types.ObjectId, ref: 'WhatsAppSession', required: true },
    contactId: { type: String, required: true },
    contactType: {
      type: String,
      enum: ['CLIENT', 'BUSINESS'],
      required: true,
    },
    phone: { type: String, required: true },
    message: { type: String, required: true },
    templateId: { type: String, default: null },
    templateName: { type: String, default: null },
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
    lastAttemptAt: { type: Date, default: null },
    lastError: { type: String, default: null },
    engineId: { type: String, default: null },
  },
  { timestamps: true }
);

// Primary index for engine polling: find PENDING messages due for a specific session
WhatsAppQueueMessageSchema.index({ whatsappSessionId: 1, status: 1, scheduledAt: 1 });
// Unique queue ID
WhatsAppQueueMessageSchema.index({ queueId: 1 }, { unique: true });
// Campaign lookup
WhatsAppQueueMessageSchema.index({ campaignId: 1 });
// User's queue items
WhatsAppQueueMessageSchema.index({ userId: 1 });
// Contact lookup
WhatsAppQueueMessageSchema.index({ contactId: 1 });
// Phone lookup
WhatsAppQueueMessageSchema.index({ phone: 1 });
// Recovery: find stuck PROCESSING messages
WhatsAppQueueMessageSchema.index({ status: 1, processingLeaseUntil: 1 });

const WhatsAppQueueMessage: Model<IWhatsAppQueueMessageDocument> =
  mongoose.models.WhatsAppQueueMessage ||
  mongoose.model<IWhatsAppQueueMessageDocument>('WhatsAppQueueMessage', WhatsAppQueueMessageSchema);

export default WhatsAppQueueMessage;
