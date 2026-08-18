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
  isDuplicateEvent: vi.fn(),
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

describe('POST /api/whatsapp/webhooks', () => {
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

  async function buildRequest(body: Record<string, unknown>, signature?: string): Promise<Request> {
    const url = 'http://localhost/api/whatsapp/webhooks';
    const init: RequestInit = {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(signature ? { 'x-webhook-signature': signature } : {}),
      },
      body: JSON.stringify(body),
    };
    return new Request(url, init);
  }

  function signBody(body: string): string {
    const crypto = require('crypto');
    return crypto.createHmac('sha256', 'test_secret_123').update(body).digest('hex');
  }

  it('rejects webhook with invalid signature', async () => {
    const req = await buildRequest({ eventType: 'message.received' }, 'invalid_signature');
    const { POST } = await import('@/app/api/whatsapp/webhooks/route');
    const res = await POST(req as never);
    const json = (await res.json()) as { error: string };

    expect(res.status).toBe(401);
    expect(json).toEqual({ error: 'Invalid signature' });
  });

  it('accepts valid webhook with correct signature', async () => {
    const idempotency = await import('@/lib/whatsapp/idempotency');
    vi.mocked(idempotency.isDuplicateEvent).mockResolvedValue(false);

    const WhatsAppMessage = (await import('@/models/WhatsAppMessage')).default;
    vi.mocked(WhatsAppMessage.findOne).mockReturnValue(chain(null) as never);
    vi.mocked(WhatsAppMessage.create).mockResolvedValue({ _id: 'msg-1' } as never);

    const WhatsAppConversation = (await import('@/models/WhatsAppConversation')).default;
    vi.mocked(WhatsAppConversation.findOneAndUpdate).mockResolvedValue({ _id: 'conv-1' } as never);

    const payload = {
      eventType: 'message.received',
      sessionId: 'test-session',
      messageId: 'msg-123',
      timestamp: Date.now(),
      data: { from: '213555123456@c.us', body: 'Hello' },
    };
    const rawBody = JSON.stringify(payload);
    const signature = signBody(rawBody);
    const req = await buildRequest(payload, signature);
    const { POST } = await import('@/app/api/whatsapp/webhooks/route');
    const res = await POST(req as never);
    const json = (await res.json()) as { received: boolean };

    expect(res.status).toBe(200);
    expect(json.received).toBe(true);
  });

  it('handles duplicate events idempotently', async () => {
    const idempotency = await import('@/lib/whatsapp/idempotency');
    vi.mocked(idempotency.isDuplicateEvent).mockResolvedValue(true);

    const payload = {
      eventType: 'message.received',
      sessionId: 'test-session',
      messageId: 'duplicate-msg',
      timestamp: Date.now(),
      data: { from: '213555123456@c.us', body: 'Test' },
    };
    const rawBody = JSON.stringify(payload);
    const signature = signBody(rawBody);
    const req = await buildRequest(payload, signature);
    const { POST } = await import('@/app/api/whatsapp/webhooks/route');
    const res = await POST(req as never);
    const json = (await res.json()) as { received: boolean };

    expect(res.status).toBe(200);
    expect(json.received).toBe(true);
  });

  it('responds within 5 seconds on unhandled event type', async () => {
    const idempotency = await import('@/lib/whatsapp/idempotency');
    vi.mocked(idempotency.isDuplicateEvent).mockResolvedValue(false);

    const payload = { eventType: 'unknown.event', sessionId: 'session-1' };
    const rawBody = JSON.stringify(payload);
    const signature = signBody(rawBody);
    const req = await buildRequest(payload, signature);

    const start = Date.now();
    const { POST } = await import('@/app/api/whatsapp/webhooks/route');
    const res = await POST(req as never);
    const duration = Date.now() - start;

    expect(res.status).toBe(200);
    expect(duration).toBeLessThan(5000);
  }, 10000);
});
