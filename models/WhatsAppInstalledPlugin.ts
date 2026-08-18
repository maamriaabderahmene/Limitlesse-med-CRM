import mongoose, { Schema, Document, Model } from 'mongoose';

export interface IWhatsAppInstalledPluginDocument extends Document {
  openwaId: string;
  name: string;
  version: string;
  status: 'ACTIVE' | 'INACTIVE' | 'ERROR';
  scope: string;
  sessions: string[];
  config: Record<string, unknown>;
  lastHealthAt: Date | null;
}

const WhatsAppInstalledPluginSchema = new Schema<IWhatsAppInstalledPluginDocument>(
  {
    openwaId: { type: String, required: true },
    name: { type: String, required: true },
    version: { type: String, required: true },
    status: {
      type: String,
      enum: ['ACTIVE', 'INACTIVE', 'ERROR'],
      default: 'ACTIVE',
    },
    scope: { type: String, default: '' },
    sessions: { type: [String], default: [] },
    config: { type: Schema.Types.Mixed, default: {} },
    lastHealthAt: { type: Date, default: null },
  },
  { timestamps: true }
);

const WhatsAppInstalledPlugin: Model<IWhatsAppInstalledPluginDocument> =
  mongoose.models.WhatsAppInstalledPlugin ||
  mongoose.model<IWhatsAppInstalledPluginDocument>('WhatsAppInstalledPlugin', WhatsAppInstalledPluginSchema);

export default WhatsAppInstalledPlugin;
