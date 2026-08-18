import mongoose, { Schema, Document, Model } from 'mongoose';

export interface IWhatsAppSessionDocument extends Document {
  openwaId: string;
  name: string;
  status: 'CREATED' | 'STARTING' | 'QR_READY' | 'PAIRING_CODE_READY' | 'CONNECTING' | 'READY' | 'ERROR' | 'DISCONNECTED';
  phone: string;
  pushName: string;
  connectedAt: Date | null;
  lastActive: Date | null;
  lastError: string | null;
  proxyUrl: string | null;
  proxyType: string | null;
  createdBy: mongoose.Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const WhatsAppSessionSchema = new Schema<IWhatsAppSessionDocument>(
  {
    openwaId: { type: String, required: true, unique: true },
    name: { type: String, required: true },
    status: {
      type: String,
      enum: ['CREATED', 'STARTING', 'QR_READY', 'PAIRING_CODE_READY', 'CONNECTING', 'READY', 'ERROR', 'DISCONNECTED'],
      default: 'CREATED',
    },
    phone: { type: String, default: '' },
    pushName: { type: String, default: '' },
    connectedAt: { type: Date, default: null },
    lastActive: { type: Date, default: null },
    lastError: { type: String, default: null },
    proxyUrl: { type: String, default: null },
    proxyType: { type: String, default: null },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  },
  { timestamps: true }
);

WhatsAppSessionSchema.index({ name: 1 }, { unique: true });
WhatsAppSessionSchema.index({ status: 1 });

const WhatsAppSession: Model<IWhatsAppSessionDocument> =
  mongoose.models.WhatsAppSession ||
  mongoose.model<IWhatsAppSessionDocument>('WhatsAppSession', WhatsAppSessionSchema);

export default WhatsAppSession;
