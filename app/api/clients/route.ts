import { NextRequest } from 'next/server';
import mongoose from 'mongoose';
import connectDB from '@/lib/db';
import Client from '@/models/Client';
import { requireAuth, requireRole } from '@/lib/utils/roleGuard';
import { successResponse, errorResponse, paginatedResponse } from '@/lib/utils/apiResponse';
import { clientQuerySchema, createClientSchema } from '@/lib/validators/client';
import { createAuditLog } from '@/lib/audit';
import { genClientId } from '@/lib/utils/idGen';
import { AuditAction, TargetType, Role } from '@/types';

function isValidObjectId(id: string): boolean {
  return mongoose.Types.ObjectId.isValid(id) && new mongoose.Types.ObjectId(id).toString() === id;
}

export async function GET(req: NextRequest) {
  try {
    const { error, user } = await requireAuth();
    if (error) return error;

    const params = Object.fromEntries(req.nextUrl.searchParams);
    const parsed = clientQuerySchema.safeParse(params);
    if (!parsed.success) {
      return errorResponse('VALIDATION_ERROR', 'Invalid query parameters', 400);
    }

    await connectDB();
    const { page, limit, search, wilayaCode, assignedTo, sortBy, sortOrder } = parsed.data;

    const filter: Record<string, unknown> = { isActive: true };

    // COMMERCIAL users only see their own clients
    if (user!.role === Role.COMMERCIAL) {
      filter.ownerId = new mongoose.Types.ObjectId(user!.id);
    }

    if (search) {
      filter.$or = [
        { fullName: { $regex: search, $options: 'i' } },
        { phoneNumbers: { $regex: search, $options: 'i' } },
        { companyName: { $regex: search, $options: 'i' } },
      ];
    }
    if (wilayaCode) filter.wilayaCode = wilayaCode;
    if (assignedTo) {
      if (!isValidObjectId(assignedTo)) {
        return errorResponse('VALIDATION_ERROR', 'Invalid assignedTo ID format', 400);
      }
      filter.assignedTo = new mongoose.Types.ObjectId(assignedTo);
    }

    const skip = (page - 1) * limit;
    const sortObj: Record<string, 1 | -1> = {
      [sortBy]: sortOrder === 'asc' ? 1 : -1,
    };

    const [clients, total] = await Promise.all([
      Client.find(filter)
        .populate('assignedTo', 'fullName userId role')
        .populate('ownerId', 'fullName userId role')
        .sort(sortObj)
        .skip(skip)
        .limit(limit)
        .lean(),
      Client.countDocuments(filter),
    ]);

    return paginatedResponse(clients, total, page, limit);
  } catch (err) {
    console.error('[clients] GET error:', err);
    return errorResponse('INTERNAL', err instanceof Error ? err.message : 'Failed to load clients', 500);
  }
}

export async function POST(req: NextRequest) {
  try {
    const { error, user } = await requireRole(Role.ADMIN, Role.CC, Role.COMMERCIAL);
    if (error) return error;

    const body = await req.json();
    const parsed = createClientSchema.safeParse(body);
    if (!parsed.success) {
      return errorResponse('VALIDATION_ERROR', 'Invalid client data', 400, parsed.error.flatten().fieldErrors as Record<string, string>);
    }

    await connectDB();

    const clientData: Record<string, unknown> = {
      ...parsed.data,
      clientId: genClientId(),
      createdBy: user!.id,
    };
    if (user!.role === Role.COMMERCIAL) {
      clientData.ownerId = user!.id;
    }
    if (!clientData.assignedTo && user!.role === Role.COMMERCIAL) {
      clientData.assignedTo = user!.id;
    }

    const client = await Client.create(clientData);

    await createAuditLog({
      actorId: user!.id,
      action: AuditAction.CLIENT_CREATE,
      targetType: TargetType.CLIENT,
      targetId: client.clientId,
      payload: { fullName: client.fullName, phoneNumbers: client.phoneNumbers },
    });

    return successResponse(client, undefined, 201);
  } catch (err) {
    console.error('[clients] POST error:', err);
    return errorResponse('INTERNAL', err instanceof Error ? err.message : 'Failed to create client', 500);
  }
}
