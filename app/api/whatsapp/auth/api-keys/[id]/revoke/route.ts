import { NextRequest } from 'next/server';
import { requireRole } from '@/lib/utils/roleGuard';
import { successResponse, errorResponse } from '@/lib/utils/apiResponse';
import connectDB from '@/lib/db';
import { Role } from '@/types';
import { openwa } from '@/lib/whatsapp/client';
import WhatsAppApiKey from '@/models/WhatsAppApiKey';

export async function POST(_req: NextRequest, { params }: { params: { id: string } }) {
  const { error } = await requireRole(Role.ADMIN);
  if (error) return error;

  try {
    await connectDB();
    const result = await openwa.revokeApiKey(params.id);
    await WhatsAppApiKey.findByIdAndUpdate(params.id, { $set: { isActive: false } });
    return successResponse(result);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to revoke API key';
    return errorResponse('INTERNAL', message, 500);
  }
}
