import mongoose, { Schema, Document, Model } from 'mongoose';

export interface IWhatsAppConversationDocument extends Document {
  sessionId: mongoose.Types.ObjectId;
  chatId: string;
  name: string;
  pushName: string | null;
  lastMessage: {
    text: string;
    timestamp: Date;
    fromMe: boolean;
  } | null;
  unreadCount: number;
  status: 'active' | 'archived';
  lastActivityAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

const WhatsAppConversationSchema = new Schema<IWhatsAppConversationDocument>(
  {
    sessionId: { type: Schema.Types.ObjectId, ref: 'AgentWhatsAppSession', required: true },
    chatId: { type: String, required: true },
    name: { type: String, default: '' },
    pushName: { type: String, default: null },
    lastMessage: {
      type: {
        text: { type: String, required: true },
        timestamp: { type: Date, required: true },
        fromMe: { type: Boolean, required: true },
      },
      default: null,
    },
    unreadCount: { type: Number, default: 0 },
    status: { type: String, enum: ['active', 'archived'], default: 'active' },
    lastActivityAt: { type: Date, default: null },
  },
  { timestamps: true }
);

WhatsAppConversationSchema.index({ sessionId: 1, chatId: 1 }, { unique: true });
WhatsAppConversationSchema.index({ sessionId: 1, lastActivityAt: -1 });
WhatsAppConversationSchema.index({ sessionId: 1, status: 1 });

const WhatsAppConversation: Model<IWhatsAppConversationDocument> =
  mongoose.models.WhatsAppConversation ||
  mongoose.model<IWhatsAppConversationDocument>('WhatsAppConversation', WhatsAppConversationSchema);

export default WhatsAppConversation;
