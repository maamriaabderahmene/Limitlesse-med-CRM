import { describe, it, expect, vi, beforeEach } from 'vitest';
import { QueueService } from '@/lib/services/queue.service';
import { Role } from '@/types';

// Mock dependencies
vi.mock('@/models/AgentWhatsAppSession', () => ({
  default: {
    findById: vi.fn(),
    find: vi.fn(),
  },
}));

vi.mock('@/models/WhatsAppQueueMessage', () => ({
  default: {
    find: vi.fn(),
    findOne: vi.fn(),
    create: vi.fn(),
    countDocuments: vi.fn(),
    findOneAndUpdate: vi.fn(),
    updateMany: vi.fn(),
  },
}));

vi.mock('@/models/WhatsAppMessageHistory', () => ({
  default: {
    find: vi.fn(),
    create: vi.fn(),
    insertMany: vi.fn(),
    countDocuments: vi.fn(),
  },
}));

describe('QueueService - validateSessionAccess', () => {
  it('allows ADMIN role for any session', async () => {
    const AgentWhatsAppSession = (await import('@/models/AgentWhatsAppSession')).default;
    vi.mocked(AgentWhatsAppSession.findById).mockReturnValue({
      lean: vi.fn().mockResolvedValue({
        _id: 'session-123',
        agentId: 'other-user-456',
        status: 'connected',
        phoneNumber: '+213555000111',
      }),
    } as any);

    const result = await QueueService.validateSessionAccess('admin-user-1', Role.ADMIN, 'session-123');
    expect(result.valid).toBe(true);
    expect(result.session).toBeDefined();
  });

  it('rejects non-admin user if session belongs to another user', async () => {
    const AgentWhatsAppSession = (await import('@/models/AgentWhatsAppSession')).default;
    vi.mocked(AgentWhatsAppSession.findById).mockReturnValue({
      lean: vi.fn().mockResolvedValue({
        _id: 'session-123',
        agentId: 'owner-user-999',
        status: 'connected',
        phoneNumber: '+213555000111',
      }),
    } as any);

    const result = await QueueService.validateSessionAccess('user-123', Role.COMMERCIAL, 'session-123');
    expect(result.valid).toBe(false);
    expect(result.error).toBe('You do not have permission to use this WhatsApp session');
  });

  it('allows non-admin user if session belongs to them', async () => {
    const AgentWhatsAppSession = (await import('@/models/AgentWhatsAppSession')).default;
    vi.mocked(AgentWhatsAppSession.findById).mockReturnValue({
      lean: vi.fn().mockResolvedValue({
        _id: 'session-123',
        agentId: 'user-123',
        status: 'connected',
        phoneNumber: '+213555000111',
      }),
    } as any);

    const result = await QueueService.validateSessionAccess('user-123', Role.COMMERCIAL, 'session-123');
    expect(result.valid).toBe(true);
  });

  it('returns invalid if session does not exist', async () => {
    const AgentWhatsAppSession = (await import('@/models/AgentWhatsAppSession')).default;
    vi.mocked(AgentWhatsAppSession.findById).mockReturnValue({
      lean: vi.fn().mockResolvedValue(null),
    } as any);

    const result = await QueueService.validateSessionAccess('user-123', Role.COMMERCIAL, 'session-nonexistent');
    expect(result.valid).toBe(false);
    expect(result.error).toBe('WhatsApp session not found');
  });
});
