import { NextRequest } from 'next/server';
import { requireAuth } from '@/lib/utils/roleGuard';
import { successResponse, errorResponse } from '@/lib/utils/apiResponse';
import connectDB from '@/lib/db';
import { openwa } from '@/lib/whatsapp/client';
import WhatsAppInstalledPlugin from '@/models/WhatsAppInstalledPlugin';

export async function GET() {
  const { error } = await requireAuth();
  if (error) return error;

  try {
    await connectDB();
    const plugins = await openwa.listPlugins();
    const data = Array.isArray(plugins) ? plugins : [];

    for (const p of data) {
      await WhatsAppInstalledPlugin.updateOne(
        { openwaId: p.id },
        {
          $set: {
            name: p.name || '',
            version: p.version || '',
            status: p.status || 'ACTIVE',
            scope: p.scope || '',
            sessions: p.sessions || [],
            config: p.config || {},
            lastHealthAt: p.lastHealthAt ? new Date(p.lastHealthAt) : null,
          },
        },
        { upsert: true }
      );
    }
    return successResponse(data);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to load plugins';
    return errorResponse('INTERNAL', message, 500);
  }
}

export async function POST(req: NextRequest) {
  const { error } = await requireAuth();
  if (error) return error;

  try {
    const body = await req.json();
    if (!body.name) return errorResponse('VALIDATION_ERROR', 'name is required', 400);

    const result = await openwa.installPlugin({
      name: body.name,
      source: body.source,
      config: body.config,
      sessions: body.sessions,
    });
    return successResponse(result, undefined, 201);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to install plugin';
    return errorResponse('INTERNAL', message, 500);
  }
}
