import { NextRequest } from 'next/server';
import mongoose from 'mongoose';
import connectDB from '@/lib/db';
import Client from '@/models/Client';
import Business from '@/models/Business';
import { requireAuth, requireRole } from '@/lib/utils/roleGuard';
import { successResponse, errorResponse } from '@/lib/utils/apiResponse';
import { updateClientSchema } from '@/lib/validators/client';
import { createAuditLog } from '@/lib/audit';
import { AuditAction, TargetType, Role } from '@/types';

void Business;

function isValidObjectId(id: string): boolean {
  return mongoose.Types.ObjectId.isValid(id) && new mongoose.Types.ObjectId(id).toString() === id;
}

export async function GET(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const { error, user } = await requireAuth();
    if (error) return error;

    const { id } = params;
    if (!isValidObjectId(id)) {
      return errorResponse('VALIDATION_ERROR', 'Invalid client ID format', 400);
    }

    await connectDB();

    const filter: Record<string, unknown> = { _id: id };
    if (user!.role === Role.COMMERCIAL) {
      filter.ownerId = new mongoose.Types.ObjectId(user!.id);
    }

    const client = await Client.findOne(filter)
      .populate('assignedTo', 'fullName userId role email')
      .populate('ownerId', 'fullName userId role')
      .populate('businessId', 'bizId businessName')
      .lean();

    if (!client) {
      return errorResponse('NOT_FOUND', 'Client not found', 404);
    }

    return successResponse(client);
  } catch (err) {
    return errorResponse('INTERNAL', err instanceof Error ? err.message : 'Failed to load client', 500);
  }
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  const { error, user } = await requireAuth();
  if (error) return error;

  const { id } = params;
  if (!isValidObjectId(id)) {
    return errorResponse('VALIDATION_ERROR', 'Invalid client ID format', 400);
  }

  const body = await req.json();
  const parsed = updateClientSchema.safeParse(body);
  if (!parsed.success) {
    return errorResponse('VALIDATION_ERROR', 'Invalid update data', 400);
  }

  await connectDB();

  const filter: Record<string, unknown> = { _id: id };
  if (user!.role === Role.COMMERCIAL) {
    filter.ownerId = new mongoose.Types.ObjectId(user!.id);
  }

  const client = await Client.findOne(filter);
  if (!client) {
    return errorResponse('NOT_FOUND', 'Client not found', 404);
  }

  const updated = await Client.findByIdAndUpdate(id, { $set: parsed.data }, { new: true })
    .populate('assignedTo', 'fullName userId role email');

  await createAuditLog({
    actorId: user!.id,
    action: AuditAction.CLIENT_UPDATE,
    targetType: TargetType.CLIENT,
    targetId: client.clientId,
    payload: { updates: parsed.data },
  });

  return successResponse(updated);
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  const { error, user } = await requireRole(Role.ADMIN);
  if (error) return error;

  const { id } = params;
  if (!isValidObjectId(id)) {
    return errorResponse('VALIDATION_ERROR', 'Invalid client ID format', 400);
  }

  await connectDB();
  const client = await Client.findByIdAndUpdate(id, { $set: { isActive: false } }, { new: true });
  if (!client) {
    return errorResponse('NOT_FOUND', 'Client not found', 404);
  }

  await createAuditLog({
    actorId: user!.id,
    action: AuditAction.CLIENT_UPDATE,
    targetType: TargetType.CLIENT,
    targetId: client.clientId,
    payload: { action: 'soft-delete' },
  });

  return successResponse({ message: 'Client archived' });
}
