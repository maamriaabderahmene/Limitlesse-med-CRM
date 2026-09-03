import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

vi.mock('next/server', () => ({
  NextRequest: class NextRequest {
    headers: Headers;
    private bodyText: string;
    constructor(url: string, init?: RequestInit) {
      this.headers = new Headers(init?.headers || {});
      this.bodyText = typeof init?.body === 'string' ? init.body : JSON.stringify(init?.body || {});
    }
    async text(): Promise<string> {
      return this.bodyText;
    }
  },
  NextResponse: {
    json: (data: unknown, init?: { status?: number }) => ({
      status: init?.status || 200,
      json: async () => data,
    }),
  },
}));

vi.mock('next-auth', () => ({
  default: vi.fn(() => ({
    handlers: {},
    auth: vi.fn(),
    signIn: vi.fn(),
    signOut: vi.fn(),
  })),
}));

vi.mock('@/lib/db', () => ({
  default: vi.fn().mockResolvedValue({}),
  connectDB: vi.fn().mockResolvedValue({}),
}));

// Mongoose-Query-like chainable so `.findOne(...).lean()` / `.populate()` work.
const chain = (value: unknown) => {
  const q: Record<string, unknown> = {
    lean: () => Promise.resolve(value),
    populate: () => q,
    sort: () => q,
    skip: () => q,
    limit: () => q,
  };
  return q;
};

vi.mock('@/models/WhatsAppMessage', () => ({
  __esModule: true,
  default: {
    findOne: vi.fn().mockReturnValue(chain(null)),
    findOneAndUpdate: vi.fn().mockResolvedValue({ _id: 'msg' }),
    create: vi.fn().mockResolvedValue({ _id: 'msg-1' }),
    updateOne: vi.fn().mockResolvedValue({}),
    countDocuments: vi.fn().mockResolvedValue(0),
  },
}));

vi.mock('@/models/AgentWhatsAppSession', () => {
  const sessionStub = {
    _id: 'session-1',
    openwaSessionId: 'test-session',
    name: 'Test',
    phoneNumber: '213555123456',
    status: 'connected',
  };
  return {
    __esModule: true,
    default: {
      findById: vi.fn().mockResolvedValue(sessionStub),
      findOne: vi.fn().mockReturnValue(chain(sessionStub)),
      findOneAndUpdate: vi.fn().mockResolvedValue(sessionStub),
      updateOne: vi.fn().mockResolvedValue({}),
      countDocuments: vi.fn().mockResolvedValue(0),
    },
  };
});

vi.mock('@/models/WhatsAppConversation', () => ({
  __esModule: true,
  default: {
    findOne: vi.fn().mockReturnValue(chain({ _id: 'conv-1' })),
    findOneAndUpdate: vi.fn().mockResolvedValue({ _id: 'conv-1' }),
    create: vi.fn().mockResolvedValue({ _id: 'conv-1' }),
    updateOne: vi.fn().mockResolvedValue({}),
    countDocuments: vi.fn().mockResolvedValue(0),
  },
}));

vi.mock('@/models/WhatsAppWebhook', () => ({
  __esModule: true,
  default: {
    find: vi.fn(),
    countDocuments: vi.fn().mockResolvedValue(0),
  },
}));

vi.mock('@/models/WhatsAppContact', () => ({
  __esModule: true,
  default: {
    updateOne: vi.fn(),
  },
}));

vi.mock('@/models/WhatsAppGroup', () => ({
  __esModule: true,
  default: {
    updateOne: vi.fn(),
  },
}));

vi.mock('@/lib/whatsapp/idempotency', () => ({
  __esModule: true,
  // New dedup primitive: returns true when THIS delivery is the first to claim
  // the OpenWA idempotency key (i.e. process it), false for a replay.
  claimWebhookEvent: vi.fn(),
}));

vi.mock('@/lib/whatsapp/audit', () => ({
  __esModule: true,
  auditAction: vi.fn().mockResolvedValue(undefined),
}));

vi.mock('@/lib/whatsapp/sse', () => ({
  broadcastEvent: vi.fn(),
}));

vi.mock('@/lib/workflows', () => ({
  __esModule: true,
  routeInboundMessage: vi.fn().mockResolvedValue(undefined),
  autoReconnectSession: vi.fn().mockResolvedValue(undefined),
}));

// The signature-verifying inbound receiver OpenWA delivers to. (Distinct from the
// CRM-authenticated management CRUD at /api/whatsapp/webhooks.)
const RECEIVER = '@/app/api/webhook/route';

describe('POST /api/webhook (OpenWA inbound receiver)', () => {
  beforeEach(() => {
    vi.stubEnv('NODE_ENV', 'test');
    process.env.WEBHOOK_SIGNING_SECRET = 'test_secret_123';
    process.env.OPENWA_API_KEY = 'test_openwa_key';
    process.env.MONGODB_URI = 'mongodb://localhost:27017/test';
    vi.clearAllMocks();
  });

  afterEach(() => {
    delete process.env.WEBHOOK_SIGNING_SECRET;
    delete process.env.OPENWA_API_KEY;
    delete process.env.MONGODB_URI;
  });

  function signBody(body: string): string {
    const crypto = require('crypto');
    return crypto.createHmac('sha256', 'test_secret_123').update(body).digest('hex');
  }

  // Builds a request that mirrors a real OpenWA delivery: HMAC signature plus the
  // X-OpenWA-* headers (event + idempotency key) the receiver reads.
  async function buildRequest(
    body: Record<string, unknown>,
    opts?: { signature?: string; event?: string; idempotencyKey?: string }
  ): Promise<Request> {
    const url = 'http://localhost/api/webhook';
    const raw = JSON.stringify(body);
    const signature = opts?.signature ?? `sha256=${signBody(raw)}`;
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      'X-OpenWA-Signature': signature,
    };
    if (opts?.event) headers['X-OpenWA-Event'] = opts.event;
    if (opts?.idempotencyKey) headers['X-OpenWA-Idempotency-Key'] = opts.idempotencyKey;
    return new Request(url, { method: 'POST', headers, body: raw });
  }

  it('rejects webhook with invalid signature', async () => {
    const req = await buildRequest(
      { event: 'message.received', data: {} },
      { signature: 'sha256=invalid_signature' }
    );
    const { POST } = await import(RECEIVER);
    const res = await POST(req as never);
    const json = (await res.json()) as { error: string };

    expect(res.status).toBe(401);
    expect(json).toEqual({ error: 'Invalid signature' });
  });

  it('accepts a valid inbound message with correct signature', async () => {
    const idempotency = await import('@/lib/whatsapp/idempotency');
    vi.mocked(idempotency.claimWebhookEvent).mockResolvedValue(true);

    const WhatsAppMessage = (await import('@/models/WhatsAppMessage')).default;
    vi.mocked(WhatsAppMessage.findOne).mockReturnValue(chain(null) as never);
    vi.mocked(WhatsAppMessage.create).mockResolvedValue({ _id: 'msg-1' } as never);

    const WhatsAppConversation = (await import('@/models/WhatsAppConversation')).default;
    vi.mocked(WhatsAppConversation.findOneAndUpdate).mockResolvedValue({ _id: 'conv-1' } as never);

    const payload = {
      event: 'message.received',
      sessionId: 'test-session',
      idempotencyKey: 'idem-abc',
      data: { id: 'msg-123', chatId: '213555123456@c.us', from: '213555123456@c.us', body: 'Hello', timestamp: 1735000000 },
    };
    const req = await buildRequest(payload, { event: 'message.received', idempotencyKey: 'idem-abc' });
    const { POST } = await import(RECEIVER);
    const res = await POST(req as never);
    const json = (await res.json()) as { received: boolean };

    expect(res.status).toBe(200);
    expect(json.received).toBe(true);
  });

  it('drops a duplicate delivery of the same idempotency key', async () => {
    const idempotency = await import('@/lib/whatsapp/idempotency');
    // Second delivery of the same key -> claim returns false -> treated as duplicate.
    vi.mocked(idempotency.claimWebhookEvent).mockResolvedValue(false);

    const payload = {
      event: 'message.received',
      sessionId: 'test-session',
      idempotencyKey: 'dupe-key',
      data: { id: 'duplicate-msg', chatId: '213555123456@c.us', body: 'Test', timestamp: 1735000000 },
    };
    const req = await buildRequest(payload, { event: 'message.received', idempotencyKey: 'dupe-key' });
    const { POST } = await import(RECEIVER);
    const res = await POST(req as never);
    const json = (await res.json()) as { received: boolean; duplicate?: boolean };

    expect(res.status).toBe(200);
    expect(json.received).toBe(true);
    expect(json.duplicate).toBe(true);
  });

  it('does NOT drop successive acks for the same message (delivered then read)', async () => {
    // Regression for the old messageId+eventType dedup that collapsed every ack
    // after the first. Distinct occurrences carry distinct idempotency keys, so
    // both must be processed and both must advance the stored status.
    const idempotency = await import('@/lib/whatsapp/idempotency');
    vi.mocked(idempotency.claimWebhookEvent).mockResolvedValue(true);

    const WhatsAppMessage = (await import('@/models/WhatsAppMessage')).default;
    vi.mocked(WhatsAppMessage.updateOne).mockResolvedValue({} as never);

    const { POST } = await import(RECEIVER);

    const deliveredReq = await buildRequest(
      { event: 'message.ack', sessionId: 'test-session', idempotencyKey: 'ack-1', data: { id: 'm1', status: 'delivered' } },
      { event: 'message.ack', idempotencyKey: 'ack-1' }
    );
    await POST(deliveredReq as never);

    const readReq = await buildRequest(
      { event: 'message.ack', sessionId: 'test-session', idempotencyKey: 'ack-2', data: { id: 'm1', status: 'read' } },
      { event: 'message.ack', idempotencyKey: 'ack-2' }
    );
    const res2 = await POST(readReq as never);

    expect(res2.status).toBe(200);
    // Both acks reached the DB update (neither was dropped as a "duplicate").
    expect(WhatsAppMessage.updateOne).toHaveBeenCalledTimes(2);
    // The read ack advances status to 'read'.
    const lastCall = vi.mocked(WhatsAppMessage.updateOne).mock.calls.at(-1);
    expect(JSON.stringify(lastCall)).toContain('read');
  });

  it('responds within 5 seconds on unhandled event type', async () => {
    const idempotency = await import('@/lib/whatsapp/idempotency');
    vi.mocked(idempotency.claimWebhookEvent).mockResolvedValue(true);

    const payload = { event: 'unknown.event', sessionId: 'session-1', idempotencyKey: 'unk-1', data: {} };
    const req = await buildRequest(payload, { event: 'unknown.event', idempotencyKey: 'unk-1' });

    const start = Date.now();
    const { POST } = await import(RECEIVER);
    const res = await POST(req as never);
    const duration = Date.now() - start;

    expect(res.status).toBe(200);
    expect(duration).toBeLessThan(5000);
  }, 10000);
});
