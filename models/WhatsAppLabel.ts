import mongoose, { Schema, Document, Model } from 'mongoose';

export interface IWhatsAppLabelDocument extends Document {
  openwaId: string;
  name: string;
  colorHex: string;
  sessionId: mongoose.Types.ObjectId;
}

const WhatsAppLabelSchema = new Schema<IWhatsAppLabelDocument>(
  {
    openwaId: { type: String, required: true },
    name: { type: String, required: true },
    colorHex: { type: String, default: '' },
    sessionId: { type: Schema.Types.ObjectId, ref: 'WhatsAppSession', required: true },
  },
  { timestamps: true }
);

const WhatsAppLabel: Model<IWhatsAppLabelDocument> =
  mongoose.models.WhatsAppLabel ||
  mongoose.model<IWhatsAppLabelDocument>('WhatsAppLabel', WhatsAppLabelSchema);

export default WhatsAppLabel;
