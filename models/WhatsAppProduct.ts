import mongoose, { Schema, Document, Model } from 'mongoose';

export interface IWhatsAppProductDocument extends Document {
  openwaId: string;
  sessionId: mongoose.Types.ObjectId;
  name: string;
  description: string;
  price: number;
  currency: string;
  imageUrl: string;
  url: string;
  availability: string;
}

const WhatsAppProductSchema = new Schema<IWhatsAppProductDocument>(
  {
    openwaId: { type: String, required: true },
    sessionId: { type: Schema.Types.ObjectId, ref: 'WhatsAppSession', required: true },
    name: { type: String, required: true },
    description: { type: String, default: '' },
    price: { type: Number, default: 0 },
    currency: { type: String, default: '' },
    imageUrl: { type: String, default: '' },
    url: { type: String, default: '' },
    availability: { type: String, default: '' },
  },
  { timestamps: true }
);

const WhatsAppProduct: Model<IWhatsAppProductDocument> =
  mongoose.models.WhatsAppProduct ||
  mongoose.model<IWhatsAppProductDocument>('WhatsAppProduct', WhatsAppProductSchema);

export default WhatsAppProduct;
