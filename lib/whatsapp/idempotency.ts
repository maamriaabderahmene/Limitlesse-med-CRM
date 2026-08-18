import mongoose from 'mongoose';

export interface IdempotencyRecord {
  messageId: string;
  eventType: string;
}

/**
 * Webhook deduplication. Returns true when an event with the same
 * (messageId, eventType) has already been recorded. Real WhatsAppMessage
 * documents are persisted with their `eventType` set, so this query relies on
 * the unique sparse index { openwaMessageId, eventType } defined on the model
 * to detect previously handled events. Concurrent deliveries that both pass
 * this check collide on that same unique index when the message is inserted,
 * which the caller must treat as a duplicate (ignore MongoServerError 11000).
 */
export async function isDuplicateEvent(messageId: string, eventType: string): Promise<boolean> {
  if (!messageId) return false;

  const WhatsAppMessage = (await import('@/models/WhatsAppMessage')).default;

  try {
    const existing = await WhatsAppMessage.findOne({
      openwaMessageId: messageId,
      eventType,
    });
    return !!existing;
  } catch (err) {
    if (err instanceof mongoose.mongo.MongoServerError && err.code === 11000) {
      return true;
    }
    return false;
  }
}
