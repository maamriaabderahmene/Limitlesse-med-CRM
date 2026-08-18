import crypto from 'crypto';
import { env } from './env';

/**
 * Header names OpenWA (and common proxies) may use to carry the HMAC signature.
 * Checked in priority order. OpenWA documents `X-Webhook-Signature` as the
 * raw HMAC-SHA256 hex value.
 */
const SIGNATURE_HEADER_CANDIDATES = [
  'x-webhook-signature',
  'x-openwa-signature',
  'x-hub-signature-256',
];

export function getWebhookSignature(headers: Headers): string | null {
  for (const name of SIGNATURE_HEADER_CANDIDATES) {
    const value = headers.get(name);
    if (value) return value;
  }
  return null;
}

/**
 * Verify the HMAC-SHA256 signature of a webhook body.
 *
 * Both the GitHub-style `sha256=<hex>` form and a bare hex digest are accepted
 * (OpenWA sends the bare digest via `X-Webhook-Signature`).
 *
 * If no signing secret is configured the check is skipped (returns true) so
 * local/test environments without a secret still function. Production MUST set
 * WEBHOOK_SIGNING_SECRET / OPENWA_WEBHOOK_SECRET.
 */
export function verifyWebhookSignature(rawBody: string, signature: string | null): boolean {
  const secret = env.webhookSigningSecret;
  if (!secret) return true;
  if (!signature) return false;

  const expected = crypto.createHmac('sha256', secret).update(rawBody).digest('hex');

  let provided = signature.trim();
  if (provided.startsWith('sha256=')) {
    provided = provided.slice('sha256='.length);
  }

  const providedBuf = Buffer.from(provided);
  const expectedBuf = Buffer.from(expected);
  if (providedBuf.length !== expectedBuf.length) return false;

  return crypto.timingSafeEqual(providedBuf, expectedBuf);
}

/** Build a signature for a body (used in tests / replay tooling). */
export function signWebhookBody(rawBody: string): string {
  const secret = env.webhookSigningSecret;
  if (!secret) return '';
  return crypto.createHmac('sha256', secret).update(rawBody).digest('hex');
}
