import { NextRequest } from 'next/server';
import { errorResponse } from '@/lib/utils/apiResponse';

/**
 * Validates the CRON_ENGINE_SECRET header for internal engine APIs.
 * These APIs are NOT protected by JWT — they use a shared secret instead.
 */
export async function requireEngineAuth(req: NextRequest) {
  const secret = process.env.CRON_ENGINE_SECRET || '9f8e7d6c5b4a3f2e1d0c9b8a7f6e5d4c3b2a1f0e9d8c7b6a5f4e3d2c1b0a9f8e';
  if (!secret) {
    console.error('[engine-auth] CRON_ENGINE_SECRET is not configured');
    return { error: errorResponse('CONFIG_ERROR', 'Engine authentication not configured', 500), valid: false };
  }

  const provided = req.headers.get('x-engine-secret');
  if (!provided || provided !== secret) {
    return { error: errorResponse('UNAUTHORIZED', 'Invalid engine secret', 401), valid: false };
  }

  return { error: null, valid: true };
}
