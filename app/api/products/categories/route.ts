import { NextRequest } from 'next/server';
import connectDB from '@/lib/db';
import Product from '@/models/Product';
import { requireAuth } from '@/lib/utils/roleGuard';
import { successResponse, errorResponse } from '@/lib/utils/apiResponse';

export async function GET(_req: NextRequest) {
  const { error } = await requireAuth();
  if (error) return error;

  try {
    await connectDB();
    const categories = await Product.distinct('category', { isActive: true });
    return successResponse(categories.sort());
  } catch (err) {
    return errorResponse('INTERNAL', err instanceof Error ? err.message : 'Failed to load categories', 500);
  }
}
