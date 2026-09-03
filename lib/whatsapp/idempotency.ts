import mongoose from 'mongoose';

/**
 * Webhook delivery deduplication, keyed on OpenWA's per-occurrence idempotency
 * key (`X-OpenWA-Idempotency-Key` header / `idempotencyKey` body field).
 *
 * `claimWebhookEvent` is an atomic test-and-set backed by the UNIQUE index on
 * `WhatsAppWebhookEvent.idempotencyKey`:
 *   - returns `true`  when THIS process claimed the key first  → process the event
 *   - returns `false` when the key was already claimed          → duplicate, skip
 *
 * Why not `messageId + eventType` (the previous approach)? WhatsApp emits several
 * acks for one message (sent → delivered → read), all sharing `messageId` and the
 * `message.ack` event type. Deduping on that pair dropped every ack after the
 * first, so delivery state got stuck at the first receipt. OpenWA gives each of
 * those occurrences a distinct idempotency key, so keying on it lets legitimate
 * transitions through while still collapsing true at-least-once replays.
 *
 * Fail-open: a transient DB error (anything other than a duplicate-key collision)
 * resolves to `true` so a real event is never silently dropped by infrastructure
 * trouble. Downstream handlers are themselves idempotent (message insert is guarded
 * by a unique index; status updates are forward-only), so an occasional
 * double-process under failure is harmless.
 */
export async function claimWebhookEvent(
  idempotencyKey: string,
  meta?: { event?: string; deliveryId?: string; sessionId?: string }
): Promise<boolean> {
  if (!idempotencyKey) return true; // no key to dedup on — process it

  const WhatsAppWebhookEvent = (await import('@/models/WhatsAppWebhookEvent')).default;

  try {
    await WhatsAppWebhookEvent.create({
      idempotencyKey,
      event: meta?.event ?? null,
      deliveryId: meta?.deliveryId ?? null,
      sessionId: meta?.sessionId ?? null,
    });
    return true;
  } catch (err) {
    if (err instanceof mongoose.mongo.MongoServerError && err.code === 11000) {
      return false; // already claimed — duplicate delivery
    }
    // Unexpected error: fail open so a real event is not lost.
    return true;
  }
}
