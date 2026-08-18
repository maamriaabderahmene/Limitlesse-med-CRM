import mongoose, { Schema, Document, Model } from 'mongoose';

export interface IWhatsAppMessageDocument extends Document {
  conversationId: mongoose.Types.ObjectId;
  sessionId: mongoose.Types.ObjectId;
  chatId: string;
  fromMe: boolean;
  body: string;
  messageType: 'text' | 'image' | 'video' | 'document' | 'audio' | 'sticker' | 'location';
  mediaUrl: string | null;
  mediaCaption: string | null;
  mediaMimeType: string | null;
  fileName: string | null;
  quotedMessageId: mongoose.Types.ObjectId | null;
  status: 'pending' | 'sent' | 'delivered' | 'read' | 'failed';
  openwaMessageId: string | null;
  eventType: string | null;
  timestamp: Date;
  metadata: Map<string, unknown>;
  createdAt: Date;
  updatedAt: Date;
}

const WhatsAppMessageSchema = new Schema<IWhatsAppMessageDocument>(
  {
    conversationId: { type: Schema.Types.ObjectId, ref: 'WhatsAppConversation', required: true },
    sessionId: { type: Schema.Types.ObjectId, ref: 'AgentWhatsAppSession', required: true },
    chatId: { type: String, required: true },
    fromMe: { type: Boolean, required: true },
    body: { type: String, default: '' },
    messageType: {
      type: String,
      enum: ['text', 'image', 'video', 'document', 'audio', 'sticker', 'location'],
      default: 'text',
    },
    mediaUrl: { type: String, default: null },
    mediaCaption: { type: String, default: null },
    mediaMimeType: { type: String, default: null },
    fileName: { type: String, default: null },
    quotedMessageId: { type: Schema.Types.ObjectId, ref: 'WhatsAppMessage', default: null },
    status: {
      type: String,
      enum: ['pending', 'sent', 'delivered', 'read', 'failed'],
      default: 'pending',
    },
    openwaMessageId: { type: String, default: null },
    eventType: { type: String, default: null },
    timestamp: { type: Date, required: true },
    metadata: { type: Map, of: Schema.Types.Mixed, default: {} },
  },
  { timestamps: true }
);

WhatsAppMessageSchema.index({ conversationId: 1, timestamp: -1 });
WhatsAppMessageSchema.index({ sessionId: 1, chatId: 1, timestamp: -1 });
WhatsAppMessageSchema.index({ openwaMessageId: 1 }, { sparse: true });
WhatsAppMessageSchema.index({ openwaMessageId: 1, eventType: 1 }, { unique: true, sparse: true });

const WhatsAppMessage: Model<IWhatsAppMessageDocument> =
  mongoose.models.WhatsAppMessage ||
  mongoose.model<IWhatsAppMessageDocument>('WhatsAppMessage', WhatsAppMessageSchema);

export default WhatsAppMessage;
