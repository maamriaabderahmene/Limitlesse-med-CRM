import mongoose, { Schema, Document, Model } from 'mongoose';

export interface IWhatsAppDeliveryFailureDocument extends Document {
  webhookId: mongoose.Types.ObjectId;
  sessionId: mongoose.Types.ObjectId;
  eventType: string;
  payload: Record<string, unknown>;
  request: Record<string, unknown>;
  response: Record<string, unknown>;
  retryCount: number;
  lastAttemptAt: Date | null;
  resolved: boolean;
}

const WhatsAppDeliveryFailureSchema = new Schema<IWhatsAppDeliveryFailureDocument>(
  {
    webhookId: { type: Schema.Types.ObjectId, ref: 'WhatsAppWebhook', required: true },
    sessionId: { type: Schema.Types.ObjectId, ref: 'WhatsAppSession', required: true },
    eventType: { type: String, required: true },
    payload: { type: Schema.Types.Mixed, default: {} },
    request: { type: Schema.Types.Mixed, default: {} },
    response: { type: Schema.Types.Mixed, default: {} },
    retryCount: { type: Number, default: 0 },
    lastAttemptAt: { type: Date, default: null },
    resolved: { type: Boolean, default: false },
  },
  { timestamps: true }
);

const WhatsAppDeliveryFailure: Model<IWhatsAppDeliveryFailureDocument> =
  mongoose.models.WhatsAppDeliveryFailure ||
  mongoose.model<IWhatsAppDeliveryFailureDocument>('WhatsAppDeliveryFailure', WhatsAppDeliveryFailureSchema);

export default WhatsAppDeliveryFailure;
