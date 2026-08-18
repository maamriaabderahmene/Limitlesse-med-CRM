import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import crypto from 'crypto';

describe('verifyWebhookSignature', async () => {
  beforeEach(() => {
    vi.stubEnv('OPENWA_API_KEY', 'test_openwa_key');
    vi.stubEnv('MONGODB_URI', 'mongodb://localhost:27017/test');
    vi.stubEnv('WEBHOOK_SIGNING_SECRET', 'sup3r-secret');
    vi.stubEnv('OPENWA_WEBHOOK_SECRET', '');
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  async function getModule() {
    vi.resetModules();
    return (await import('@/lib/whatsapp/webhooks')) as typeof import('@/lib/whatsapp/webhooks');
  }

  it('passes for a valid bare-hex signature', async () => {
    const { verifyWebhookSignature } = await getModule();
    const body = '{"eventType":"message.received"}';
    const sig = crypto.createHmac('sha256', 'sup3r-secret').update(body).digest('hex');
    expect(verifyWebhookSignature(body, sig)).toBe(true);
  });

  it('passes for a valid sha256= prefixed signature', async () => {
    const { verifyWebhookSignature } = await getModule();
    const body = '{"eventType":"message.received"}';
    const sig = crypto.createHmac('sha256', 'sup3r-secret').update(body).digest('hex');
    expect(verifyWebhookSignature(body, `sha256=${sig}`)).toBe(true);
  });

  it('fails for a tampered body', async () => {
    const { verifyWebhookSignature } = await getModule();
    const sig = crypto.createHmac('sha256', 'sup3r-secret').update('original').digest('hex');
    expect(verifyWebhookSignature('tampered-body', sig)).toBe(false);
  });

  it('fails for an invalid (wrong) signature', async () => {
    const { verifyWebhookSignature } = await getModule();
    expect(verifyWebhookSignature('payload', 'deadbeef')).toBe(false);
  });

  it('fails when no signature provided', async () => {
    const { verifyWebhookSignature } = await getModule();
    expect(verifyWebhookSignature('payload', null)).toBe(false);
  });

  it('skips verification when no secret is configured', async () => {
    vi.stubEnv('WEBHOOK_SIGNING_SECRET', '');
    vi.stubEnv('OPENWA_WEBHOOK_SECRET', '');
    const { verifyWebhookSignature } = await getModule();
    expect(verifyWebhookSignature('payload', 'whatever')).toBe(true);
    expect(verifyWebhookSignature('payload', null)).toBe(true);
  });

  it('getWebhookSignature reads known header names', async () => {
    const { getWebhookSignature } = await getModule();
    expect(getWebhookSignature(new Headers({ 'x-webhook-signature': 'a' }))).toBe('a');
    expect(getWebhookSignature(new Headers({ 'x-openwa-signature': 'b' }))).toBe('b');
    expect(getWebhookSignature(new Headers({ 'x-hub-signature-256': 'c' }))).toBe('c');
    expect(getWebhookSignature(new Headers({}))).toBeNull();
  });

  it('signWebhookBody produces a verifiable signature', async () => {
    const { signWebhookBody, verifyWebhookSignature } = await getModule();
    const body = 'hello-world';
    const sig = signWebhookBody(body);
    expect(sig).toBe(crypto.createHmac('sha256', 'sup3r-secret').update(body).digest('hex'));
    expect(verifyWebhookSignature(body, sig)).toBe(true);
  });
});
