import connectDB from '@/lib/db';
import Business from '@/models/Business';
import { successResponse } from '@/lib/utils/apiResponse';

export async function GET() {
  await connectDB();
  const distinct = await Business.distinct('categories') as string[];
  const sorted = distinct.filter(Boolean).sort((a, b) =>
    a.localeCompare(b, 'fr', { sensitivity: 'base' })
  );
  return successResponse(sorted);
}
