import { describe, it, expect, vi } from 'vitest';

describe('Environment Config', () => {
  it('throws when OPENWA_API_KEY is missing', async () => {
    vi.stubEnv('OPENWA_API_KEY', '');
    vi.stubEnv('MONGODB_URI', '');
    vi.resetModules();
    await expect(import('@/lib/whatsapp/env')).rejects.toThrow('Missing required environment variable: OPENWA_API_KEY');
  });

  it('throws when MONGODB_URI is missing', async () => {
    vi.stubEnv('OPENWA_API_KEY', 'test_key_123');
    vi.stubEnv('MONGODB_URI', '');
    vi.resetModules();
    await expect(import('@/lib/whatsapp/env')).rejects.toThrow('Missing required environment variable: MONGODB_URI');
  });

  it('parses valid environment', async () => {
    vi.stubEnv('OPENWA_API_KEY', 'test_key_123');
    vi.stubEnv('MONGODB_URI', 'mongodb://localhost:27017/test');
    vi.resetModules();
    const { env } = await import('@/lib/whatsapp/env');
    expect(env.openwaBaseUrl).toBe('https://whatsapp.mmpharma.dev/api');
    expect(env.openwaApiKey).toBe('test_key_123');
    expect(env.mongodbUri).toBe('mongodb://localhost:27017/test');
    expect(env.webhookSigningSecret).toBe('');
  });
});
