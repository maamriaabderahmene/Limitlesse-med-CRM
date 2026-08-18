import mongoose, { Schema, Document, Model } from 'mongoose';

export interface IWhatsAppStatusDocument extends Document {
  openwaId: string;
  sessionId: mongoose.Types.ObjectId;
  contactId: string;
  type: string;
  text: string;
  mediaUrl: string | null;
  timestamp: Date;
  createdAt: Date;
}

const WhatsAppStatusSchema = new Schema<IWhatsAppStatusDocument>(
  {
    openwaId: { type: String, required: true },
    sessionId: { type: Schema.Types.ObjectId, ref: 'WhatsAppSession', required: true },
    contactId: { type: String, required: true },
    type: { type: String, default: '' },
    text: { type: String, default: '' },
    mediaUrl: { type: String, default: null },
    timestamp: { type: Date, default: Date.now },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

const WhatsAppStatus: Model<IWhatsAppStatusDocument> =
  mongoose.models.WhatsAppStatus ||
  mongoose.model<IWhatsAppStatusDocument>('WhatsAppStatus', WhatsAppStatusSchema);

export default WhatsAppStatus;
