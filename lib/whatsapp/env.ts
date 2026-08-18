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
