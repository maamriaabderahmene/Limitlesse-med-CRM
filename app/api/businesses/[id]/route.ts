import { NextRequest } from 'next/server';
import mongoose from 'mongoose';
import connectDB from '@/lib/db';
import Business from '@/models/Business';
import '@/models/ImportBatch'; // Register schema for populate
import '@/models/User'; // Register schema for populate
import { requireAuth, requireRole } from '@/lib/utils/roleGuard';
import { successResponse, errorResponse } from '@/lib/utils/apiResponse';
import { updateBusinessSchema } from '@/lib/validators/business';
import { createAuditLog } from '@/lib/audit';
import { AuditAction, TargetType, Role } from '@/types';
import { notifyStatusChanged, notifyTaskAssigned } from '@/lib/notifications';

function isValidObjectId(id: string): boolean {
  return mongoose.Types.ObjectId.isValid(id) && new mongoose.Types.ObjectId(id).toString() === id;
}

export async function GET(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const { error } = await requireAuth();
    if (error) return error;

    const { id } = params;
    
    if (!isValidObjectId(id)) {
      return errorResponse('VALIDATION_ERROR', 'Invalid business ID format', 400);
    }

    await connectDB();
    const business = await Business.findById(id)
      .populate('assignedTo', 'fullName userId role email')
      .populate('importBatchId', 'batchId fileName wilayaCode')
      .lean();

    if (!business) {
      return errorResponse('NOT_FOUND', 'Business not found', 404);
    }

    return successResponse(business);
  } catch (err) {
    console.error('GET /api/businesses/[id] error:', err);
    return errorResponse('INTERNAL_ERROR', `Failed to fetch business: ${(err as Error).message}`, 500);
  }
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const { error, user } = await requireRole(Role.ADMIN);
    if (error) return error;

    const { id } = params;
    
    if (!isValidObjectId(id)) {
      return errorResponse('VALIDATION_ERROR', 'Invalid business ID format', 400);
    }

    const body = await req.json();
    const parsed = updateBusinessSchema.safeParse(body);
    if (!parsed.success) {
      return errorResponse('VALIDATION_ERROR', 'Invalid update data', 400);
    }

    await connectDB();
    const business = await Business.findById(id);
    if (!business) {
      return errorResponse('NOT_FOUND', 'Business not found', 404);
    }

    const updates = parsed.data;
    if (updates.status === 'TREATED' && business.status !== 'TREATED') {
      (updates as Record<string, unknown>).treatedAt = new Date();
    }

    if (updates.assignedTo && mongoose.Types.ObjectId.isValid(updates.assignedTo)) {
      (updates as Record<string, unknown>).assignedTo = new mongoose.Types.ObjectId(updates.assignedTo);
    }

    const oldStatus = business.status;

    const updated = await Business.findByIdAndUpdate(id, { $set: updates }, { new: true });

    await createAuditLog({
      actorId: user!.id,
      action: AuditAction.IMPORT,
      targetType: TargetType.BUSINESS,
      targetId: business.bizId,
      payload: { updates },
    });

    const newStatus = updates.status;
    if (newStatus && newStatus !== oldStatus && business.assignedTo) {
      notifyStatusChanged({
        ownerId: business.assignedTo.toString(),
        businessName: business.businessName,
        businessId: business.bizId,
        oldStatus,
        newStatus,
        changedBy: user!.id,
      }).catch(() => {});
    }

    if (updates.assignedTo && updates.assignedTo !== business.assignedTo?.toString()) {
      notifyTaskAssigned({
        assigneeId: updates.assignedTo,
        businessName: business.businessName,
        businessId: business.bizId,
        assignedBy: user!.id,
      }).catch(() => {});
    }

    return successResponse(updated);
  } catch (err) {
    console.error('PATCH /api/businesses/[id] error:', err);
    return errorResponse('INTERNAL_ERROR', `Failed to update business: ${(err as Error).message}`, 500);
  }
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const { error } = await requireRole(Role.ADMIN);
    if (error) return error;

    const { id } = params;
    
    if (!isValidObjectId(id)) {
      return errorResponse('VALIDATION_ERROR', 'Invalid business ID format', 400);
    }

    await connectDB();
    const business = await Business.findByIdAndDelete(id);
    if (!business) {
      return errorResponse('NOT_FOUND', 'Business not found', 404);
    }

    return successResponse({ message: 'Business deleted' });
  } catch (err) {
    console.error('DELETE /api/businesses/[id] error:', err);
    return errorResponse('INTERNAL_ERROR', `Failed to delete business: ${(err as Error).message}`, 500);
  }
}
