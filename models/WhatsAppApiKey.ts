import mongoose, { Schema, Document, Model } from 'mongoose';

export interface IWhatsAppApiKeyDocument extends Document {
  name: string;
  keyPrefix: string;
  hashedKey: string;
  role: 'admin' | 'operator';
  allowedIps: string[];
  allowedSessions: string[];
  isActive: boolean;
  expiresAt: Date | null;
  lastUsedAt: Date | null;
  usageCount: number;
  createdBy: mongoose.Types.ObjectId;
}

const WhatsAppApiKeySchema = new Schema<IWhatsAppApiKeyDocument>(
  {
    name: { type: String, required: true },
    keyPrefix: { type: String, required: true },
    hashedKey: { type: String, required: true },
    role: {
      type: String,
      enum: ['admin', 'operator'],
      required: true,
    },
    allowedIps: { type: [String], default: [] },
    allowedSessions: { type: [String], default: [] },
    isActive: { type: Boolean, default: true },
    expiresAt: { type: Date, default: null },
    lastUsedAt: { type: Date, default: null },
    usageCount: { type: Number, default: 0 },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  },
  { timestamps: true }
);

WhatsAppApiKeySchema.index({ hashedKey: 1 }, { unique: true });

const WhatsAppApiKey: Model<IWhatsAppApiKeyDocument> =
  mongoose.models.WhatsAppApiKey ||
  mongoose.model<IWhatsAppApiKeyDocument>('WhatsAppApiKey', WhatsAppApiKeySchema);

export default WhatsAppApiKey;
