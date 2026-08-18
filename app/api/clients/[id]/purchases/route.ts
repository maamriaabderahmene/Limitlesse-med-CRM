import { NextRequest } from 'next/server';
import mongoose from 'mongoose';
import connectDB from '@/lib/db';
import Client from '@/models/Client';
import { requireAuth } from '@/lib/utils/roleGuard';
import { successResponse, errorResponse } from '@/lib/utils/apiResponse';
import { addPurchaseSchema } from '@/lib/validators/client';
import { createAuditLog } from '@/lib/audit';
import { genPurchaseId } from '@/lib/utils/idGen';
import { AuditAction, TargetType, Role } from '@/types';

function isValidObjectId(id: string): boolean {
  return mongoose.Types.ObjectId.isValid(id) && new mongoose.Types.ObjectId(id).toString() === id;
}

export async function GET(req: NextRequest, { params }: { params: { id: string } }) {
  const { error } = await requireAuth();
  if (error) return error;

  const { id } = params;
  if (!isValidObjectId(id)) {
    return errorResponse('VALIDATION_ERROR', 'Invalid client ID format', 400);
  }

  await connectDB();
  const client = await Client.findById(id).select('purchases').lean();
  if (!client) {
    return errorResponse('NOT_FOUND', 'Client not found', 404);
  }

  return successResponse(client.purchases || []);
}

export async function POST(req: NextRequest, { params }: { params: { id: string } }) {
  const { error, user } = await requireAuth();
  if (error) return error;

  const { id } = params;
  if (!isValidObjectId(id)) {
    return errorResponse('VALIDATION_ERROR', 'Invalid client ID format', 400);
  }

  const body = await req.json();
  const parsed = addPurchaseSchema.safeParse(body);
  if (!parsed.success) {
    return errorResponse('VALIDATION_ERROR', 'Invalid purchase data', 400);
  }

  await connectDB();

  const filter: Record<string, unknown> = { _id: id };
  if (user!.role === Role.COMMERCIAL) {
    filter.ownerId = new mongoose.Types.ObjectId(user!.id);
  }

  const purchase = {
    purchaseId: genPurchaseId(),
    items: parsed.data.items.map((item) => ({
      ...item,
      productId: new mongoose.Types.ObjectId(item.productId),
    })),
    totalAmount: parsed.data.totalAmount,
    currency: parsed.data.currency,
    date: parsed.data.date,
    recordedBy: new mongoose.Types.ObjectId(user!.id),
  };

  const client = await Client.findOneAndUpdate(
    filter,
    {
      $push: { purchases: purchase },
      $inc: { totalPurchaseAmount: parsed.data.totalAmount },
    },
    { new: true }
  );

  if (!client) {
    return errorResponse('NOT_FOUND', 'Client not found', 404);
  }

  await createAuditLog({
    actorId: user!.id,
    action: AuditAction.PURCHASE_ADD,
    targetType: TargetType.PURCHASE,
    targetId: purchase.purchaseId,
    payload: { clientId: client.clientId, itemsCount: parsed.data.items.length, totalAmount: parsed.data.totalAmount },
  });

  return successResponse(purchase, undefined, 201);
}
