import mongoose, { Schema, Document, Model } from 'mongoose';

export interface IWhatsAppBroadcastDocument extends Document {
  sessionId: mongoose.Types.ObjectId;
  batchId: string;
  totalMessages: number;
  sent: number;
  failed: number;
  options: Record<string, unknown>;
  status: 'PENDING' | 'PROCESSING' | 'COMPLETED' | 'CANCELLED' | 'FAILED';
  startedAt: Date | null;
  finishedAt: Date | null;
  senderId: mongoose.Types.ObjectId;
}

const WhatsAppBroadcastSchema = new Schema<IWhatsAppBroadcastDocument>(
  {
    sessionId: { type: Schema.Types.ObjectId, ref: 'WhatsAppSession', required: true },
    batchId: { type: String, required: true },
    totalMessages: { type: Number, default: 0 },
    sent: { type: Number, default: 0 },
    failed: { type: Number, default: 0 },
    options: { type: Schema.Types.Mixed, default: {} },
    status: {
      type: String,
      enum: ['PENDING', 'PROCESSING', 'COMPLETED', 'CANCELLED', 'FAILED'],
      default: 'PENDING',
    },
    startedAt: { type: Date, default: null },
    finishedAt: { type: Date, default: null },
    senderId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  },
  { timestamps: true }
);

WhatsAppBroadcastSchema.index({ batchId: 1 });

const WhatsAppBroadcast: Model<IWhatsAppBroadcastDocument> =
  mongoose.models.WhatsAppBroadcast ||
  mongoose.model<IWhatsAppBroadcastDocument>('WhatsAppBroadcast', WhatsAppBroadcastSchema);

export default WhatsAppBroadcast;
