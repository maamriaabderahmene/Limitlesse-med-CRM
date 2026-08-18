import { describe, it, expect, vi } from 'vitest';
import { retryWithBackoff } from '@/lib/whatsapp/retry';
import { OpenWAError } from '@/lib/whatsapp/errors';

describe('retryWithBackoff', () => {
  it('returns result on first try', async () => {
    const fn = vi.fn().mockResolvedValue('success');
    const result = await retryWithBackoff(fn, { maxRetries: 0 });
    expect(result).toBe('success');
    expect(fn).toHaveBeenCalledTimes(1);
  });

  it('retries on OpenWAError with retryable status (429)', async () => {
    const fn = vi.fn()
      .mockRejectedValueOnce(new OpenWAError(429, 'Rate limited'))
      .mockResolvedValueOnce('success');

    const result = await retryWithBackoff(fn, { maxRetries: 1, baseMs: 10 });
    expect(result).toBe('success');
    expect(fn).toHaveBeenCalledTimes(2);
  });

  it('retries on OpenWAError with retryable status (5xx)', async () => {
    const fn = vi.fn()
      .mockRejectedValueOnce(new OpenWAError(502, 'Bad gateway'))
      .mockResolvedValueOnce('success');

    const result = await retryWithBackoff(fn, { maxRetries: 1, baseMs: 10 });
    expect(result).toBe('success');
    expect(fn).toHaveBeenCalledTimes(2);
  });

  it('does NOT retry on non-retryable OpenWAError (404)', async () => {
    const fn = vi.fn().mockRejectedValue(new OpenWAError(404, 'Not found'));

    await expect(retryWithBackoff(fn, { maxRetries: 3, baseMs: 10 })).rejects.toThrow('Not found');
    expect(fn).toHaveBeenCalledTimes(1);
  });

  it('does NOT retry on non-retryable OpenWAError (400)', async () => {
    const fn = vi.fn().mockRejectedValue(new OpenWAError(400, 'Bad request'));

    await expect(retryWithBackoff(fn, { maxRetries: 3, baseMs: 10 })).rejects.toThrow('Bad request');
    expect(fn).toHaveBeenCalledTimes(1);
  });

  it('retries on network-like errors', async () => {
    const fn = vi.fn()
      .mockRejectedValueOnce(new TypeError('fetch failed'))
      .mockResolvedValueOnce('success');

    const result = await retryWithBackoff(fn, { maxRetries: 1, baseMs: 10 });
    expect(result).toBe('success');
    expect(fn).toHaveBeenCalledTimes(2);
  });

  it('retries on errors with network message', async () => {
    const fn = vi.fn()
      .mockRejectedValueOnce(new Error('ECONNRESET'))
      .mockResolvedValueOnce('success');

    const result = await retryWithBackoff(fn, { maxRetries: 1, baseMs: 10 });
    expect(result).toBe('success');
    expect(fn).toHaveBeenCalledTimes(2);
  });

  it('retries on status-coded error object', async () => {
    const fn = vi.fn()
      .mockRejectedValueOnce({ status: 503 } as unknown as Error)
      .mockResolvedValueOnce('success');

    const result = await retryWithBackoff(fn, { maxRetries: 1, baseMs: 10 });
    expect(result).toBe('success');
    expect(fn).toHaveBeenCalledTimes(2);
  });

  it('respects maxRetries', async () => {
    const fn = vi.fn().mockRejectedValue(new OpenWAError(500, 'Server error'));

    await expect(retryWithBackoff(fn, { maxRetries: 2, baseMs: 10 })).rejects.toThrow();
    expect(fn).toHaveBeenCalledTimes(3); // initial + 2 retries
  });

  it('retries exactly maxRetries + 1 times on retryable error', async () => {
    const fn = vi.fn().mockRejectedValue(new OpenWAError(500, 'Server error'));

    await expect(retryWithBackoff(fn, { maxRetries: 1, baseMs: 10 })).rejects.toThrow();
    expect(fn).toHaveBeenCalledTimes(2);
  });
});
