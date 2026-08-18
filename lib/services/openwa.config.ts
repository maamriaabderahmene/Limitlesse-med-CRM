export const openwaConfig = {
  baseUrl: process.env.OPENWA_BASE_URL || 'https://whatsapp.mmpharma.dev/api',
  apiKey: process.env.OPENWA_API_KEY || '',
  webhookSecret: process.env.OPENWA_WEBHOOK_SECRET || '',
  webhookUrl: process.env.OPENWA_WEBHOOK_URL || '',
  defaultDelayMs: Number(process.env.OPENWA_DEFAULT_DELAY_MS) || 2000,
  bulkDelayMs: Number(process.env.OPENWA_BULK_DELAY_MS) || 2000,
  maxBulkSize: Number(process.env.OPENWA_MAX_BULK_SIZE) || 100,
  maxRetries: 3,
};
