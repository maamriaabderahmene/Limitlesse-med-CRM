import mongoose, { Schema, Document, Model } from 'mongoose';

export interface IWhatsAppWebhookDocument extends Document {
  openwaId: string;
  sessionId: mongoose.Types.ObjectId;
  url: string;
  events: string[];
  secret: string;
  headers: Map<string, string>;
  filters: {
    conditions: Array<{
      field: string;
      operator: string;
      value: string;
    }>;
  };
  status: string;
  lastTriggered: Date | null;
  lastFailedCode: string | null;
  failCount: number;
  createdBy: mongoose.Types.ObjectId;
  createdAt?: Date;
  updatedAt?: Date;
}

const WhatsAppWebhookSchema = new Schema<IWhatsAppWebhookDocument>(
  {
    openwaId: { type: String, required: true },
    sessionId: { type: Schema.Types.ObjectId, ref: 'WhatsAppSession', required: true },
    url: { type: String, required: true },
    events: { type: [String], default: [] },
    secret: { type: String, required: true },
    headers: { type: Map, of: String, default: {} },
    filters: {
      type: {
        conditions: {
          type: [
            {
              field: { type: String, required: true },
              operator: { type: String, required: true },
              value: { type: String, required: true },
            },
          ],
          default: [],
        },
      },
      default: { conditions: [] },
    },
    status: { type: String, default: 'active' },
    lastTriggered: { type: Date, default: null },
    lastFailedCode: { type: String, default: null },
    failCount: { type: Number, default: 0 },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  },
  { timestamps: true }
);

WhatsAppWebhookSchema.index({ sessionId: 1 });

const WhatsAppWebhook: Model<IWhatsAppWebhookDocument> =
  mongoose.models.WhatsAppWebhook ||
  mongoose.model<IWhatsAppWebhookDocument>('WhatsAppWebhook', WhatsAppWebhookSchema);

export default WhatsAppWebhook;
