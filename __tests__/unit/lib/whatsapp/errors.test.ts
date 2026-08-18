import { describe, it, expect } from 'vitest';
import { OpenWAError, mapOpenWAError } from '@/lib/whatsapp/errors';

describe('OpenWAError', () => {
  it('marks 429 as retryable by default', () => {
    const err = new OpenWAError(429, 'Rate limited');
    expect(err.status).toBe(429);
    expect(err.message).toBe('Rate limited');
    expect(err.retryable).toBe(true);
    expect(err.name).toBe('OpenWAError');
  });

  it('marks 500-range as retryable', () => {
    expect(new OpenWAError(502, 'Bad gateway').retryable).toBe(true);
    expect(new OpenWAError(503, 'Unavailable').retryable).toBe(true);
    expect(new OpenWAError(504, 'Timeout').retryable).toBe(true);
    expect(new OpenWAError(500, 'Server error').retryable).toBe(true);
  });

  it('marks 4xx (except 429) as non-retryable by default', () => {
    expect(new OpenWAError(400, 'Bad request').retryable).toBe(false);
    expect(new OpenWAError(401, 'Unauthorized').retryable).toBe(false);
    expect(new OpenWAError(404, 'Not found').retryable).toBe(false);
  });

  it('allows explicitly overriding retryable', () => {
    expect(new OpenWAError(404, 'Not found', true).retryable).toBe(true);
    expect(new OpenWAError(500, 'Server error', false).retryable).toBe(false);
  });
});

describe('mapOpenWAError', () => {
  it('maps status and message into an OpenWAError', () => {
    const err = mapOpenWAError(429, 'Too many requests');
    expect(err).toBeInstanceOf(OpenWAError);
    expect(err.status).toBe(429);
    expect(err.message).toBe('Too many requests');
    expect(err.retryable).toBe(true);
  });

  it('is retryable for 5xx and 429', () => {
    expect(mapOpenWAError(500, 'err').retryable).toBe(true);
    expect(mapOpenWAError(503, 'err').retryable).toBe(true);
  });

  it('is non-retryable for 4xx (except 429)', () => {
    expect(mapOpenWAError(403, 'forbidden').retryable).toBe(false);
    expect(mapOpenWAError(404, 'missing').retryable).toBe(false);
  });
});
