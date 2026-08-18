import { describe, it, expect, vi, beforeEach } from 'vitest';
import mongoose from 'mongoose';

vi.mock('@/models/WhatsAppMessage', () => ({
  __esModule: true,
  default: {
    findOne: vi.fn(),
  },
}));

import { isDuplicateEvent } from '@/lib/whatsapp/idempotency';
import WhatsAppMessage from '@/models/WhatsAppMessage';

describe('isDuplicateEvent', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('returns false when messageId is empty', async () => {
    expect(await isDuplicateEvent('', 'message.received')).toBe(false);
    expect(WhatsAppMessage.findOne).not.toHaveBeenCalled();
  });

  it('returns true when an existing record is found', async () => {
    vi.mocked(WhatsAppMessage.findOne).mockResolvedValue({ _id: 'msg-1' } as never);
    expect(await isDuplicateEvent('msg-123', 'message.received')).toBe(true);
    expect(WhatsAppMessage.findOne).toHaveBeenCalledWith({
      openwaMessageId: 'msg-123',
      eventType: 'message.received',
    });
  });

  it('returns false when no existing record is found', async () => {
    vi.mocked(WhatsAppMessage.findOne).mockResolvedValue(null as never);
    expect(await isDuplicateEvent('msg-123', 'message.received')).toBe(false);
  });

  it('returns true when a duplicate-key (11000) error is thrown', async () => {
    const dupErr = new mongoose.mongo.MongoServerError({ code: 11000, message: 'dup' });
    vi.mocked(WhatsAppMessage.findOne).mockRejectedValue(dupErr as never);
    expect(await isDuplicateEvent('msg-123', 'message.received')).toBe(true);
  });

  it('returns false for other DB errors', async () => {
    vi.mocked(WhatsAppMessage.findOne).mockRejectedValue(new Error('connection lost') as never);
    expect(await isDuplicateEvent('msg-123', 'message.received')).toBe(false);
  });
});
