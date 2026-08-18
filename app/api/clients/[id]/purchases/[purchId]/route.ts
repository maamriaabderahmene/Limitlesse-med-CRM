import { NextRequest } from 'next/server';
import mongoose from 'mongoose';
import connectDB from '@/lib/db';
import Client from '@/models/Client';
import { requireAuth } from '@/lib/utils/roleGuard';
import { successResponse, errorResponse } from '@/lib/utils/apiResponse';
import { updatePurchaseSchema } from '@/lib/validators/client';
import { createAuditLog } from '@/lib/audit';
import { AuditAction, TargetType, Role } from '@/types';

function isValidObjectId(id: string): boolean {
  return mongoose.Types.ObjectId.isValid(id) && new mongoose.Types.ObjectId(id).toString() === id;
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: { id: string; purchId: string } }
) {
  const { error, user } = await requireAuth();
  if (error) return error;

  const { id, purchId } = params;
  if (!isValidObjectId(id)) {
    return errorResponse('VALIDATION_ERROR', 'Invalid client ID format', 400);
  }

  const body = await req.json();
  const parsed = updatePurchaseSchema.safeParse(body);
  if (!parsed.success) {
    return errorResponse('VALIDATION_ERROR', 'Invalid purchase data', 400);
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

  const purchaseIdx = client.purchases.findIndex((p) => p.purchaseId === purchId);
  if (purchaseIdx === -1) {
    return errorResponse('NOT_FOUND', 'Purchase not found', 404);
  }

  const oldTotal = client.purchases[purchaseIdx].totalAmount;
  const setFields: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(parsed.data)) {
    setFields[`purchases.$.${key}`] = value;
  }

  const amountDiff = parsed.data.totalAmount !== undefined ? parsed.data.totalAmount - oldTotal : 0;

  await Client.findOneAndUpdate(
    { _id: id, 'purchases.purchaseId': purchId },
    { $set: setFields }
  );

  if (amountDiff !== 0) {
    await Client.findByIdAndUpdate(id, { $inc: { totalPurchaseAmount: amountDiff } });
  }

  await createAuditLog({
    actorId: user!.id,
    action: AuditAction.CLIENT_UPDATE,
    targetType: TargetType.PURCHASE,
    targetId: purchId,
    payload: { updates: parsed.data },
  });

  return successResponse({ message: 'Purchase updated' });
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: { id: string; purchId: string } }
) {
  const { error, user } = await requireAuth();
  if (error) return error;

  const { id, purchId } = params;
  if (!isValidObjectId(id)) {
    return errorResponse('VALIDATION_ERROR', 'Invalid client ID format', 400);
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

  const purchase = client.purchases.find((p) => p.purchaseId === purchId);
  if (!purchase) {
    return errorResponse('NOT_FOUND', 'Purchase not found', 404);
  }

  await Client.findByIdAndUpdate(id, {
    $pull: { purchases: { purchaseId: purchId } },
    $inc: { totalPurchaseAmount: -purchase.totalAmount },
  });

  await createAuditLog({
    actorId: user!.id,
    action: AuditAction.PURCHASE_DELETE,
    targetType: TargetType.PURCHASE,
    targetId: purchId,
    payload: { clientId: client.clientId, totalAmount: purchase.totalAmount },
  });

  return successResponse({ message: 'Purchase deleted' });
}
