import mongoose, { Schema, Document, Model } from 'mongoose';
import { WhatsAppSessionStatus } from '@/types';

export interface IAgentWhatsAppSessionDocument extends Document {
  agentId: mongoose.Types.ObjectId;
  openwaSessionId: string;
  name: string;
  phoneNumber: string | null;
  pushName: string | null;
  status: WhatsAppSessionStatus;
  qrCode: string | null;
  connectedAt: Date | null;
  lastActiveAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

const AgentWhatsAppSessionSchema = new Schema<IAgentWhatsAppSessionDocument>(
  {
    agentId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    openwaSessionId: { type: String, required: true },
    name: { type: String, required: true, maxlength: 100 },
    phoneNumber: { type: String, default: null },
    pushName: { type: String, default: null },
    status: {
      type: String,
      enum: Object.values(WhatsAppSessionStatus),
      default: WhatsAppSessionStatus.STOPPED,
    },
    qrCode: { type: String, default: null },
    connectedAt: { type: Date, default: null },
    lastActiveAt: { type: Date, default: null },
  },
  { timestamps: true }
);

AgentWhatsAppSessionSchema.index({ agentId: 1 }, { unique: true });
AgentWhatsAppSessionSchema.index({ openwaSessionId: 1 }, { unique: true });
AgentWhatsAppSessionSchema.index({ status: 1 });

const AgentWhatsAppSession: Model<IAgentWhatsAppSessionDocument> =
  mongoose.models.AgentWhatsAppSession ||
  mongoose.model<IAgentWhatsAppSessionDocument>('AgentWhatsAppSession', AgentWhatsAppSessionSchema);

export default AgentWhatsAppSession;
