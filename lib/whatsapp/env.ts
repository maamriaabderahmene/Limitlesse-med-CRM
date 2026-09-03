function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value || value.trim() === '') {
    throw new Error(
      `Missing required environment variable: ${name}. ` +
        `Set ${name} in your environment before starting the application.`
    );
  }
  return value;
}

requireEnv('OPENWA_API_KEY');
requireEnv('MONGODB_URI');

export const env = {
  openwaBaseUrl: process.env.OPENWA_BASE_URL || 'https://whatsapp.mmpharma.dev/api',
  openwaApiKey: process.env.OPENWA_API_KEY || '',
  openwaAdminKey: process.env.OPENWA_ADMIN_KEY || '',
  webhookSigningSecret: process.env.WEBHOOK_SIGNING_SECRET || process.env.OPENWA_WEBHOOK_SECRET || '',
  webhookUrl: process.env.OPENWA_WEBHOOK_URL || '',
  mongodbUri: process.env.MONGODB_URI || '',
  mediaBucket: process.env.MEDIA_BUCKET || 'mmpharma-whatsapp-media',
  defaultDelayMs: Number(process.env.OPENWA_DEFAULT_DELAY_MS) || 2000,
  bulkDelayMs: Number(process.env.OPENWA_BULK_DELAY_MS) || 2000,
  maxBulkSize: Number(process.env.OPENWA_MAX_BULK_SIZE) || 100,
  maxRetries: 3,
  redisUrl: process.env.REDIS_URL || '',
};

/**
 * The canonical path OpenWA must POST inbound webhook events to. This is the
 * signature-verifying receiver in `app/api/webhook/route.ts` — NOT the
 * CRM-authenticated management CRUD at `/api/whatsapp/webhooks`.
 */
export const WEBHOOK_RECEIVER_PATH = '/api/webhook';

/**
 * Resolve the absolute URL OpenWA should deliver webhooks to, resiliently.
 *
 * `OPENWA_WEBHOOK_URL` is honoured as the primary source and may be supplied as
 * either the full receiver URL (`https://host/api/webhook`) or just an origin/base
 * (`https://host`, or even a stale `https://host/api/whatsapp/webhooks`). Whatever
 * form it takes, this normalizes to `<origin>/api/webhook` so a misconfigured base
 * can never produce a doubled path like `.../api/whatsapp/webhooks/api/webhook`
 * (the bug that left production with no working webhook). Falls back to the app's
 * own public origin when the explicit override is absent.
 */
export function getWebhookReceiverUrl(): string {
  const explicit = (process.env.OPENWA_WEBHOOK_URL || '').trim();
  const base = (process.env.NEXT_PUBLIC_BASE_URL || process.env.NEXTAUTH_URL || '').trim();
  const raw = (explicit || base).replace(/\/+$/, '');
  if (!raw) return '';

  // Already targets the receiver exactly — use verbatim.
  if (raw.endsWith(WEBHOOK_RECEIVER_PATH)) return raw;

  // Otherwise collapse to the origin and append the canonical receiver path, so
  // any base/path variant resolves to the one correct endpoint.
  try {
    const u = new URL(raw);
    return `${u.origin}${WEBHOOK_RECEIVER_PATH}`;
  } catch {
    return `${raw}${WEBHOOK_RECEIVER_PATH}`;
  }
}
