import mongoose, { Schema, Document, Model } from 'mongoose';
import { WhatsAppMessageStatus } from '@/types';

export interface IWhatsAppMessageLogDocument extends Document {
  agentId: mongoose.Types.ObjectId;
  sessionId: string;
  recipientType: 'client' | 'business' | 'bulk';
  recipientId: string;
  recipientPhone: string;
  templateId: string | null;
  templateName: string | null;
  messageBody: string;
  status: WhatsAppMessageStatus;
  openwaMessageId: string | null;
  batchId: string | null;
  errorMessage: string | null;
  sentAt: Date | null;
  createdAt: Date;
}

const WhatsAppMessageLogSchema = new Schema<IWhatsAppMessageLogDocument>(
  {
    agentId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    sessionId: { type: String, required: true },
    recipientType: {
      type: String,
      enum: ['client', 'business', 'bulk'],
      required: true,
    },
    recipientId: { type: String, required: true },
    recipientPhone: { type: String, required: true },
    templateId: { type: String, default: null },
    templateName: { type: String, default: null },
    messageBody: { type: String, required: true },
    status: {
      type: String,
      enum: Object.values(WhatsAppMessageStatus),
      default: WhatsAppMessageStatus.PENDING,
    },
    openwaMessageId: { type: String, default: null },
    batchId: { type: String, default: null },
    errorMessage: { type: String, default: null },
    sentAt: { type: Date, default: null },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

WhatsAppMessageLogSchema.index({ agentId: 1 });
WhatsAppMessageLogSchema.index({ sentAt: -1 });
WhatsAppMessageLogSchema.index({ status: 1 });
WhatsAppMessageLogSchema.index({ recipientType: 1, recipientId: 1 });
WhatsAppMessageLogSchema.index({ batchId: 1 });

const WhatsAppMessageLog: Model<IWhatsAppMessageLogDocument> =
  mongoose.models.WhatsAppMessageLog ||
  mongoose.model<IWhatsAppMessageLogDocument>('WhatsAppMessageLog', WhatsAppMessageLogSchema);

export default WhatsAppMessageLog;
