import { NextRequest } from 'next/server';
import { requireRole } from '@/lib/utils/roleGuard';
import { successResponse, errorResponse } from '@/lib/utils/apiResponse';
import connectDB from '@/lib/db';
import { Role } from '@/types';
import { openwa } from '@/lib/whatsapp/client';
import WhatsAppApiKey from '@/models/WhatsAppApiKey';

export async function GET() {
  const { error } = await requireRole(Role.ADMIN);
  if (error) return error;

  try {
    await connectDB();
    const remoteKeys = await openwa.listApiKeys();
    const localKeys = await WhatsAppApiKey.find({}).sort({ createdAt: -1 }).lean();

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

    const maskedRemote = Array.isArray(remoteKeys) ? remoteKeys.map(maskSecret) : maskSecret(remoteKeys);
    const maskedLocal = (localKeys as any[]).map((k) => ({
      ...k,
      hashedKey: typeof k.hashedKey === 'string' && k.hashedKey.length > 8
        ? k.hashedKey.substring(0, 8) + '****'
        : k.hashedKey,
    }));

    return successResponse({ remote: maskedRemote, local: maskedLocal });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to load API keys';
    return errorResponse('INTERNAL', message, 500);
  }
}

export async function POST(req: NextRequest) {
  const { error, user } = await requireRole(Role.ADMIN);
  if (error) return error;

  try {
    const body = await req.json();
    if (!body.name) return errorResponse('VALIDATION_ERROR', 'name is required', 400);

    await connectDB();
    const result = await openwa.createApiKey({
      name: body.name,
      role: body.role || 'operator',
      allowedIps: body.allowedIps || [],
      allowedSessions: body.allowedSessions || [],
      expiresAt: body.expiresAt,
    });

    const apiKey = result.key || result.apiKey || result;
    const prefix = apiKey.substring(0, 8);

    await WhatsAppApiKey.create({
      name: body.name,
      keyPrefix: prefix,
      hashedKey: apiKey,
      role: body.role || 'operator',
      allowedIps: body.allowedIps || [],
      allowedSessions: body.allowedSessions || [],
      isActive: true,
      expiresAt: body.expiresAt ? new Date(body.expiresAt) : null,
      createdBy: user!.id,
    });

    return successResponse({ ...result, prefix }, undefined, 201);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to create API key';
    return errorResponse('INTERNAL', message, 500);
  }
}
