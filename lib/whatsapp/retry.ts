import { OpenWAError } from './errors';

export interface RetryOptions {
  maxRetries?: number;
  baseMs?: number;
  jitter?: boolean;
}

const RETRYABLE_STATUSES = [429, 500, 502, 503, 504];

function isRetryableError(err: unknown): boolean {
  if (err instanceof OpenWAError) return err.retryable;
  if (err && typeof err === 'object' && 'status' in err) {
    const status = (err as { status?: number }).status;
    if (typeof status === 'number' && RETRYABLE_STATUSES.includes(status)) return true;
  }
  if (err instanceof TypeError || err instanceof Error) {
    const name = err.name;
    if (name === 'TypeError' || name === 'FetchError' || name === 'AbortError' || name === 'NetworkError') {
      return true;
    }
    const msg = err.message.toLowerCase();
    if (msg.includes('network') || msg.includes('fetch failed') || msg.includes('econnreset') || msg.includes('etimedout')) {
      return true;
    }
  }
  return false;
}

export async function retryWithBackoff<T>(
  fn: () => Promise<T>,
  options: RetryOptions = {}
): Promise<T> {
  const { maxRetries = 5, baseMs = 1000, jitter = true } = options;

  let lastError: Error | undefined;

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await fn();
    } catch (err) {
      lastError = err instanceof Error ? err : new Error(String(err));
      if (!isRetryableError(err)) throw err;
      if (attempt >= maxRetries) break;

      const delay = baseMs * Math.pow(2, attempt) * (jitter ? 0.5 + Math.random() : 1);
      await new Promise((resolve) => setTimeout(resolve, delay));
    }
  }

  throw lastError!;
}
