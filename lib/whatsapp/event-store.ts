import connectDB from '@/lib/db';
import mongoose, { Schema, Document, Model } from 'mongoose';

export interface IWhatsAppSseEvent extends Document {
  eventType: string;
  data: Record<string, unknown>;
  createdAt: Date;
}

const SseEventSchema = new Schema<IWhatsAppSseEvent>(
  {
    eventType: { type: String, required: true, index: true },
    data: { type: Schema.Types.Mixed, required: true },
    createdAt: { type: Date, default: Date.now, expires: 60 },
  },
  { collection: 'whatsapp_sse_events' }
);

SseEventSchema.index({ createdAt: -1 });

function getModel(): Model<IWhatsAppSseEvent> {
  return (
    (mongoose.models.WhatsAppSseEvent as Model<IWhatsAppSseEvent>) ||
    mongoose.model<IWhatsAppSseEvent>('WhatsAppSseEvent', SseEventSchema)
  );
}

export async function persistEvent(eventType: string, data: Record<string, unknown>): Promise<void> {
  try {
    await connectDB();
    await getModel().create({ eventType, data });
  } catch {
    // fail silently — persistence is best-effort for cross-instance delivery
  }
}

export async function getRecentEvents(since?: string): Promise<Array<{ eventType: string; data: Record<string, unknown> }>> {
  try {
    await connectDB();
    const filter: Record<string, unknown> = {};
    if (since) {
      filter.createdAt = { $gt: new Date(since) };
    }
    const docs = await getModel().find(filter).sort({ createdAt: -1 }).limit(50).lean();
    return docs.reverse().map((d) => ({
      eventType: d.eventType as string,
      data: d.data as Record<string, unknown>,
    }));
  } catch {
    return [];
  }
}
