export class NextRequest {
  headers: Headers;
  private bodyText: string;










  constructor(url: string, init?: RequestInit) {
    this.headers = new Headers(init?.headers || {});
    this.bodyText = typeof init?.body === 'string' ? init.body : JSON.stringify(init?.body || {});
  }




























  
  async text(): Promise<string> {
    return this.bodyText;
  }
}

export const NextResponse = {
  json: (data: unknown, init?: { status?: number }) => ({
    status: init?.status || 200,
    json: async () => data,
  }),
};
