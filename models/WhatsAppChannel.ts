import mongoose, { Schema, Document, Model } from 'mongoose';

export interface IWhatsAppChannelDocument extends Document {
  openwaId: string;
  name: string;
  handle: string;
  subscriberCount: number;
  lastMessageAt: Date | null;
  sessionId: mongoose.Types.ObjectId;
}

const WhatsAppChannelSchema = new Schema<IWhatsAppChannelDocument>(
  {
    openwaId: { type: String, required: true },
    name: { type: String, default: '' },
    handle: { type: String, default: '' },
    subscriberCount: { type: Number, default: 0 },
    lastMessageAt: { type: Date, default: null },
    sessionId: { type: Schema.Types.ObjectId, ref: 'WhatsAppSession', required: true },
  },
  { timestamps: true }
);

const WhatsAppChannel: Model<IWhatsAppChannelDocument> =
  mongoose.models.WhatsAppChannel ||
  mongoose.model<IWhatsAppChannelDocument>('WhatsAppChannel', WhatsAppChannelSchema);

export default WhatsAppChannel;
