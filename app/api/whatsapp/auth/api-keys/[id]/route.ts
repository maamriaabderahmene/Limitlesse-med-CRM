import { NextRequest } from 'next/server';
import { requireRole } from '@/lib/utils/roleGuard';
import { successResponse, errorResponse } from '@/lib/utils/apiResponse';
import connectDB from '@/lib/db';
import { Role } from '@/types';
import { openwa } from '@/lib/whatsapp/client';
import WhatsAppApiKey from '@/models/WhatsAppApiKey';

export async function GET(_req: NextRequest, { params }: { params: { id: string } }) {
  const { error } = await requireRole(Role.ADMIN);
  if (error) return error;

  try {
    await connectDB();
    const remote = await openwa.getApiKey(params.id);
    const local = await WhatsAppApiKey.findById(params.id).lean();

    const maskSecret = (obj: any) => {
      if (!obj || typeof obj !== 'object') return obj;
      const next: any = { ...obj };
      for (const field of ['key', 'apiKey', 'token', 'secret']) {
        if (typeof next[field] === 'string' && next[field].length > 8) {
          next[field] = next[field].substring(0, 8) + '****';
        }
      }
      return next;
    };

    const maskedRemote = maskSecret(remote);
    const maskedLocal = local
      ? {
          ...local,
          hashedKey: typeof local.hashedKey === 'string' && local.hashedKey.length > 8
            ? local.hashedKey.substring(0, 8) + '****'
            : local.hashedKey,
        }
      : local;

    return successResponse({ remote: maskedRemote, local: maskedLocal });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to load API key';
    return errorResponse('INTERNAL', message, 500);
  }
}

export async function PUT(req: NextRequest, { params }: { params: { id: string } }) {
  const { error } = await requireRole(Role.ADMIN);
  if (error) return error;

  try {
    const body = await req.json();
    await connectDB();

    const result = await openwa.updateApiKey(params.id, {
      name: body.name,
      role: body.role,
      allowedIps: body.allowedIps,
      allowedSessions: body.allowedSessions,
      enabled: body.enabled,
      expiresAt: body.expiresAt,
    });

    await WhatsAppApiKey.findByIdAndUpdate(params.id, {
      $set: {
        name: body.name,
        role: body.role,
        allowedIps: body.allowedIps,
        allowedSessions: body.allowedSessions,
        isActive: body.enabled,
        expiresAt: body.expiresAt ? new Date(body.expiresAt) : null,
      },
    });

    return successResponse(result);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to update API key';
    return errorResponse('INTERNAL', message, 500);
  }
}

export async function DELETE(_req: NextRequest, { params }: { params: { id: string } }) {
  const { error } = await requireRole(Role.ADMIN);
  if (error) return error;

  try {
    await connectDB();
    const result = await openwa.deleteApiKey(params.id);
    await WhatsAppApiKey.findByIdAndDelete(params.id);
    return successResponse(result);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to delete API key';
    return errorResponse('INTERNAL', message, 500);
  }
}
