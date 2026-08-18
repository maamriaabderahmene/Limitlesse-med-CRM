import { NextRequest } from 'next/server';
import connectDB from '@/lib/db';
import Product from '@/models/Product';
import { requireAuth } from '@/lib/utils/roleGuard';
import { successResponse, errorResponse, paginatedResponse } from '@/lib/utils/apiResponse';
import { createProductSchema, productQuerySchema } from '@/lib/validators/product';
import { genProductId } from '@/lib/utils/idGen';

export async function GET(req: NextRequest) {
  const { error } = await requireAuth();
  if (error) return error;

  try {
    const params = Object.fromEntries(req.nextUrl.searchParams);
    const parsed = productQuerySchema.safeParse(params);
    if (!parsed.success) {
      return errorResponse('VALIDATION_ERROR', 'Invalid query parameters', 400);
    }

    await connectDB();
    const { page, limit, search, category, isActive, sortBy, sortOrder } = parsed.data;

    const filter: Record<string, unknown> = {};
    if (search) {
      filter.$or = [
        { name: { $regex: search, $options: 'i' } },
        { category: { $regex: search, $options: 'i' } },
        { brand: { $regex: search, $options: 'i' } },
      ];
    }
    if (category) filter.category = category;
    if (isActive !== undefined) filter.isActive = isActive === 'true';

    const skip = (page - 1) * limit;
    const sortObj: Record<string, 1 | -1> = { [sortBy]: sortOrder === 'asc' ? 1 : -1 };

    const [products, total] = await Promise.all([
      Product.find(filter).sort(sortObj).skip(skip).limit(limit).lean(),
      Product.countDocuments(filter),
    ]);

    return paginatedResponse(products, total, page, limit);
  } catch (err) {
    return errorResponse('INTERNAL', err instanceof Error ? err.message : 'Failed to load products', 500);
  }
}

export async function POST(req: NextRequest) {
  const { error, user } = await requireAuth();
  if (error) return error;

  try {
    const body = await req.json();
    const parsed = createProductSchema.safeParse(body);
    if (!parsed.success) {
      return errorResponse('VALIDATION_ERROR', 'Invalid product data', 400, parsed.error.flatten().fieldErrors as Record<string, string>);
    }

    await connectDB();

    const product = await Product.create({
      ...parsed.data,
      productId: genProductId(),
      createdBy: user!.id,
      updatedBy: user!.id,
    });

    return successResponse(product, undefined, 201);
  } catch (err) {
    return errorResponse('INTERNAL', err instanceof Error ? err.message : 'Failed to create product', 500);
  }
}
