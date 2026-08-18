import mongoose, { Schema, Document, Model } from 'mongoose';

export interface IWhatsAppContactDocument extends Document {
  openwaId: string;
  phone: string;
  pushName: string | null;
  profilePicUrl: string | null;
  isBlocked: boolean;
  isBusiness: boolean;
  lastSeen: Date | null;
  sessionId: mongoose.Types.ObjectId;
  customerId: mongoose.Types.ObjectId | null;
}

const WhatsAppContactSchema = new Schema<IWhatsAppContactDocument>(
  {
    openwaId: { type: String, required: true },
    phone: { type: String, required: true },
    pushName: { type: String, default: null },
    profilePicUrl: { type: String, default: null },
    isBlocked: { type: Boolean, default: false },
    isBusiness: { type: Boolean, default: false },
    lastSeen: { type: Date, default: null },
    sessionId: { type: Schema.Types.ObjectId, ref: 'WhatsAppSession', required: true },
    customerId: { type: Schema.Types.ObjectId, ref: 'Client', default: null },
  },
  { timestamps: true }
);

WhatsAppContactSchema.index({ phone: 1 });
WhatsAppContactSchema.index({ sessionId: 1, phone: 1 }, { unique: true });

const WhatsAppContact: Model<IWhatsAppContactDocument> =
  mongoose.models.WhatsAppContact ||
  mongoose.model<IWhatsAppContactDocument>('WhatsAppContact', WhatsAppContactSchema);

export default WhatsAppContact;
