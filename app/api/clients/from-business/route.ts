import { NextRequest } from 'next/server';
import connectDB from '@/lib/db';
import Client from '@/models/Client';
import Business from '@/models/Business';
import { requireAuth } from '@/lib/utils/roleGuard';
import { successResponse, errorResponse } from '@/lib/utils/apiResponse';
import { promoteToClientSchema } from '@/lib/validators/client';
import { createAuditLog } from '@/lib/audit';
import { genClientId } from '@/lib/utils/idGen';
import { AuditAction, TargetType, BusinessStatus } from '@/types';

export async function POST(req: NextRequest) {
  const { error, user } = await requireAuth();
  if (error) return error;

  const body = await req.json();
  const parsed = promoteToClientSchema.safeParse(body);
  if (!parsed.success) {
    return errorResponse('VALIDATION_ERROR', 'Invalid data', 400);
  }

  await connectDB();

  const business = await Business.findById(parsed.data.businessId);
  if (!business) {
    return errorResponse('NOT_FOUND', 'Business not found', 404);
  }

  if (business.status === BusinessStatus.CLIENT) {
    return errorResponse('CONFLICT', 'Business is already a client', 409);
  }

  if (!business.phoneNumbers || business.phoneNumbers.length === 0) {
    return errorResponse('VALIDATION_ERROR', 'Business has no phone number', 400);
  }

  const client = await Client.create({
    clientId: genClientId(),
    fullName: business.businessName,
    phoneNumbers: [...business.phoneNumbers],
    wilayaCode: business.wilayaCode,
    address: business.fullAddress,
    businessId: business._id,
    assignedTo: parsed.data.assignedTo || business.assignedTo,
  });

  await Business.findByIdAndUpdate(business._id, {
    $set: { status: BusinessStatus.CLIENT },
  });

  await createAuditLog({
    actorId: user!.id,
    action: AuditAction.BUSINESS_PROMOTED_TO_CLIENT,
    targetType: TargetType.CLIENT,
    targetId: client.clientId,
    payload: { businessId: business.bizId, businessName: business.businessName },
  });

  return successResponse(client, undefined, 201);
}
