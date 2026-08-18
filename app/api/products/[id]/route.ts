import { NextRequest } from 'next/server';
import mongoose from 'mongoose';
import connectDB from '@/lib/db';
import Product from '@/models/Product';
import { requireAuth } from '@/lib/utils/roleGuard';
import { successResponse, errorResponse } from '@/lib/utils/apiResponse';
import { updateProductSchema } from '@/lib/validators/product';

function isValidObjectId(id: string): boolean {
  return mongoose.Types.ObjectId.isValid(id) && new mongoose.Types.ObjectId(id).toString() === id;
}

export async function GET(req: NextRequest, { params }: { params: { id: string } }) {
  const { error } = await requireAuth();
  if (error) return error;

  try {
    const { id } = params;
    if (!isValidObjectId(id)) {
      return errorResponse('VALIDATION_ERROR', 'Invalid product ID format', 400);
    }

    await connectDB();
    const product = await Product.findById(id).lean();
    if (!product) {
      return errorResponse('NOT_FOUND', 'Product not found', 404);
    }

    return successResponse(product);
  } catch (err) {
    return errorResponse('INTERNAL', err instanceof Error ? err.message : 'Failed to load product', 500);
  }
}

export async function PATCH(req: NextRequest, { params }: { params: { id: string } }) {
  const { error, user } = await requireAuth();
  if (error) return error;

  try {
    const { id } = params;
    if (!isValidObjectId(id)) {
      return errorResponse('VALIDATION_ERROR', 'Invalid product ID format', 400);
    }

    const body = await req.json();
    const parsed = updateProductSchema.safeParse(body);
    if (!parsed.success) {
      return errorResponse('VALIDATION_ERROR', 'Invalid product data', 400);
    }

    await connectDB();
    const product = await Product.findByIdAndUpdate(
      id,
      { $set: { ...parsed.data, updatedBy: user!.id } },
      { new: true }
    ).lean();

    if (!product) {
      return errorResponse('NOT_FOUND', 'Product not found', 404);
    }

    return successResponse(product);
  } catch (err) {
    return errorResponse('INTERNAL', err instanceof Error ? err.message : 'Failed to update product', 500);
  }
}

export async function DELETE(req: NextRequest, { params }: { params: { id: string } }) {
  const { error } = await requireAuth();
  if (error) return error;

  try {
    const { id } = params;
    if (!isValidObjectId(id)) {
      return errorResponse('VALIDATION_ERROR', 'Invalid product ID format', 400);
    }

    await connectDB();
    const product = await Product.findByIdAndDelete(id).lean();
    if (!product) {
      return errorResponse('NOT_FOUND', 'Product not found', 404);
    }

    return successResponse({ message: 'Product deleted' });
  } catch (err) {
    return errorResponse('INTERNAL', err instanceof Error ? err.message : 'Failed to delete product', 500);
  }
}
