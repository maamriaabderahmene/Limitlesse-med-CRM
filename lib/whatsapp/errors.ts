export class OpenWAError extends Error {
  constructor(
    public readonly status: number,
    message: string,
    public readonly retryable: boolean = [429, 500, 502, 503, 504].includes(status)
  ) {
    super(message);
    this.name = 'OpenWAError';
  }
}

export function mapOpenWAError(status: number, message: string): OpenWAError {
  const retryable = [429, 500, 502, 503, 504].includes(status);
  return new OpenWAError(status, message, retryable);
}
