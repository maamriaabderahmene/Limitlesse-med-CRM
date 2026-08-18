import { NextRequest } from 'next/server';
import connectDB from '@/lib/db';
import Business from '@/models/Business';
import { requireAuth } from '@/lib/utils/roleGuard';
import { successResponse } from '@/lib/utils/apiResponse';

export async function GET(req: NextRequest) {
  const { error } = await requireAuth();
  if (error) return error;

  await connectDB();

  const search = req.nextUrl.searchParams.get('search')?.toLowerCase() || '';

  const catMatch: Record<string, unknown> = { $ne: '' };
  if (search) catMatch.$regex = search;
  if (search) (catMatch as Record<string, unknown>).$options = 'i';

  const results = await Business.aggregate([
    { $match: { categories: { $exists: true, $ne: [] } } },
    { $unwind: '$categories' },
    { $match: { categories: catMatch } },
    { $group: { _id: '$categories' } },
    { $sort: { _id: 1 } },
  ]);

  const categories = results.map(r => r._id as string);

  return successResponse(categories);
}
