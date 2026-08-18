import mongoose, { Schema, Document, Model } from 'mongoose';

export interface IWhatsAppTemplateDocument extends Document {
  openwaId: string;
  sessionId: mongoose.Types.ObjectId;
  name: string;
  body: string;
  header: string;
  footer: string;
  varsSchema: Record<string, unknown>;
  category: string;
  language: string;
  isActive: boolean;
  usageCount: number;
  createdBy: mongoose.Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const WhatsAppTemplateSchema = new Schema<IWhatsAppTemplateDocument>(
  {
    openwaId: { type: String, required: true },
    sessionId: { type: Schema.Types.ObjectId, ref: 'WhatsAppSession', required: true },
    name: { type: String, required: true },
    body: { type: String, default: '' },
    header: { type: String, default: '' },
    footer: { type: String, default: '' },
    varsSchema: { type: Schema.Types.Mixed, default: {} },
    category: { type: String, default: 'UTILITY' },
    language: { type: String, default: 'en' },
    isActive: { type: Boolean, default: true },
    usageCount: { type: Number, default: 0 },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  },
  { timestamps: true }
);

WhatsAppTemplateSchema.index({ name: 1 });

const WhatsAppTemplate: Model<IWhatsAppTemplateDocument> =
  mongoose.models.WhatsAppTemplate ||
  mongoose.model<IWhatsAppTemplateDocument>('WhatsAppTemplate', WhatsAppTemplateSchema);

export default WhatsAppTemplate;
