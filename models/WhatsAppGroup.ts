import mongoose, { Schema, Document, Model } from 'mongoose';

export interface IWhatsAppGroupDocument extends Document {
  openwaId: string;
  sessionId: mongoose.Types.ObjectId;
  name: string;
  subject: string;
  description: string;
  participants: Array<{
    contactId: string;
    isAdmin: boolean;
    joinedAt: Date;
  }>;
  inviteCode: string;
  createdAt: Date;
}

const WhatsAppGroupSchema = new Schema<IWhatsAppGroupDocument>(
  {
    openwaId: { type: String, required: true },
    sessionId: { type: Schema.Types.ObjectId, ref: 'WhatsAppSession', required: true },
    name: { type: String, default: '' },
    subject: { type: String, default: '' },
    description: { type: String, default: '' },
    participants: {
      type: [
        {
          contactId: { type: String, required: true },
          isAdmin: { type: Boolean, default: false },
          joinedAt: { type: Date, default: Date.now },
        },
      ],
      default: [],
    },
    inviteCode: { type: String, default: '' },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

WhatsAppGroupSchema.index({ sessionId: 1 });

const WhatsAppGroup: Model<IWhatsAppGroupDocument> =
  mongoose.models.WhatsAppGroup ||
  mongoose.model<IWhatsAppGroupDocument>('WhatsAppGroup', WhatsAppGroupSchema);

export default WhatsAppGroup;
