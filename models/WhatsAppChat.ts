import mongoose, { Schema, Document, Model } from 'mongoose';

export interface IWhatsAppChatDocument extends Document {
  chatId: string;
  sessionId: mongoose.Types.ObjectId;
  name: string;
  isGroup: boolean;
  lastMessageBody: string;
  lastMessageTimestamp: Date;
  lastMessageType: string;
  unreadCount: number;
  createdAt: Date;
  updatedAt: Date;
}

const WhatsAppChatSchema = new Schema<IWhatsAppChatDocument>(
  {
    chatId: { type: String, required: true },
    sessionId: { type: Schema.Types.ObjectId, required: true },
    name: { type: String, required: true },
    isGroup: { type: Boolean, required: true },
    lastMessageBody: { type: String, default: '' },
    lastMessageTimestamp: { type: Date, default: Date.now },
    lastMessageType: { type: String, default: 'text' },
    unreadCount: { type: Number, default: 0 },
  },
  { timestamps: true }
);

WhatsAppChatSchema.index({ chatId: 1, sessionId: 1 }, { unique: true });

const WhatsAppChat: Model<IWhatsAppChatDocument> =
  mongoose.models.WhatsAppChat ||
  mongoose.model<IWhatsAppChatDocument>('WhatsAppChat', WhatsAppChatSchema);

export default WhatsAppChat;