import mongoose, { Schema, Document, Model } from 'mongoose';

export interface IWhatsAppMessageHistoryDocument extends Document {
  historyId: string;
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
  status: 'SUCCESS' | 'FAILED' | 'CANCELLED';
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
    historyId: { type: String, required: true, unique: true },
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

WhatsAppMessageHistorySchema.index({ whatsappSessionId: 1 });
WhatsAppMessageHistorySchema.index({ userId: 1 });
WhatsAppMessageHistorySchema.index({ queueId: 1 }, { unique: true });
WhatsAppMessageHistorySchema.index({ campaignId: 1 });
WhatsAppMessageHistorySchema.index({ contactId: 1 });
WhatsAppMessageHistorySchema.index({ sentAt: -1 });
WhatsAppMessageHistorySchema.index({ status: 1 });
WhatsAppMessageHistorySchema.index({ createdAt: -1 });

const WhatsAppMessageHistory: Model<IWhatsAppMessageHistoryDocument> =
  mongoose.models.WhatsAppMessageHistory ||
  mongoose.model<IWhatsAppMessageHistoryDocument>('WhatsAppMessageHistory', WhatsAppMessageHistorySchema);

export default WhatsAppMessageHistory;
