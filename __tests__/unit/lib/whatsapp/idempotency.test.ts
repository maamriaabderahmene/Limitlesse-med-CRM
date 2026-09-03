import { describe, it, expect, vi, beforeEach } from 'vitest';
import mongoose from 'mongoose';

vi.mock('@/models/WhatsAppWebhookEvent', () => ({
  __esModule: true,
  default: {
    create: vi.fn(),
  },
}));

import { claimWebhookEvent } from '@/lib/whatsapp/idempotency';
import WhatsAppWebhookEvent from '@/models/WhatsAppWebhookEvent';

describe('claimWebhookEvent', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('returns true (process) when idempotencyKey is empty — nothing to dedup on', async () => {
    expect(await claimWebhookEvent('')).toBe(true);
    expect(WhatsAppWebhookEvent.create).not.toHaveBeenCalled();
  });

  it('returns true when the key is claimed for the first time', async () => {
    vi.mocked(WhatsAppWebhookEvent.create).mockResolvedValue({ _id: 'e1' } as never);
    expect(await claimWebhookEvent('idem-1', { event: 'message.ack' })).toBe(true);
    expect(WhatsAppWebhookEvent.create).toHaveBeenCalledWith(
      expect.objectContaining({ idempotencyKey: 'idem-1', event: 'message.ack' })
    );
  });

  it('returns false when the key was already claimed (duplicate-key 11000)', async () => {
    const dupErr = new mongoose.mongo.MongoServerError({ code: 11000, message: 'dup' });
    vi.mocked(WhatsAppWebhookEvent.create).mockRejectedValue(dupErr as never);
    expect(await claimWebhookEvent('idem-dupe')).toBe(false);
  });

  it('fails open (returns true) on non-duplicate DB errors so real events are not lost', async () => {
    vi.mocked(WhatsAppWebhookEvent.create).mockRejectedValue(new Error('connection lost') as never);
    expect(await claimWebhookEvent('idem-2')).toBe(true);
  });
});
