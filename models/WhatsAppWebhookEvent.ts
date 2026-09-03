import mongoose, { Schema, Document, Model } from 'mongoose';

/**
 * Durable dedup ledger for inbound OpenWA webhook deliveries.
 *
 * OpenWA delivers at-least-once and stamps every event occurrence with a stable
 * `X-OpenWA-Idempotency-Key` (also mirrored in the JSON body as `idempotencyKey`).
 * Retries of the SAME occurrence reuse that key, while genuinely distinct
 * occurrences (e.g. a message's `delivered` ack vs. its later `read` ack) get
 * DIFFERENT keys. Deduping on this key — rather than on `messageId + eventType`
 * — is therefore both correct (drops true replays) and safe (never collapses the
 * delivered→read transition, which the old approach silently dropped).
 *
 * The unique index makes `claimWebhookEvent` an atomic test-and-set: the first
 * delivery inserts and wins; a concurrent/duplicate delivery collides on the
 * index and is reported as already-seen. Rows self-expire via a TTL index so the
 * ledger never grows unbounded (retry/reconcile windows are far shorter).
 */
export interface IWhatsAppWebhookEventDocument extends Document {
  idempotencyKey: string;
  event: string | null;
  deliveryId: string | null;
  sessionId: string | null;
  receivedAt: Date;
}

// Keep the dedup window comfortably longer than OpenWA's delivery retry +
// reconciliation window, but bounded so the collection self-prunes.
const DEDUP_TTL_SECONDS = 7 * 24 * 60 * 60; // 7 days

const WhatsAppWebhookEventSchema = new Schema<IWhatsAppWebhookEventDocument>(
  {
    idempotencyKey: { type: String, required: true, unique: true },
    event: { type: String, default: null },
    deliveryId: { type: String, default: null },
    sessionId: { type: String, default: null },
    receivedAt: { type: Date, default: Date.now, expires: DEDUP_TTL_SECONDS },
  },
  { collection: 'whatsapp_webhook_events' }
);

const WhatsAppWebhookEvent: Model<IWhatsAppWebhookEventDocument> =
  (mongoose.models.WhatsAppWebhookEvent as Model<IWhatsAppWebhookEventDocument>) ||
  mongoose.model<IWhatsAppWebhookEventDocument>('WhatsAppWebhookEvent', WhatsAppWebhookEventSchema);

export default WhatsAppWebhookEvent;
