import { NextRequest } from 'next/server';
import connectDB from '@/lib/db';
import Business from '@/models/Business';
import ImportBatch from '@/models/ImportBatch';
import { requireRole } from '@/lib/utils/roleGuard';
import { successResponse, errorResponse } from '@/lib/utils/apiResponse';
import { createAuditLog } from '@/lib/audit';
import { notifyImportComplete } from '@/lib/notifications';
import { genBizId, genBatchId } from '@/lib/utils/idGen';
import { AuditAction, TargetType, Role, BusinessStatus } from '@/types';
import { ImportRequestSchema } from '@/lib/validators/import';
import * as XLSX from 'xlsx';

const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10MB
const ALLOWED_TYPES = [
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'application/vnd.ms-excel',
];

export async function GET(req: NextRequest) {
  const { error } = await requireRole(Role.ADMIN);
  if (error) return error;

  await connectDB();

  const pageParam = Number(req.nextUrl.searchParams.get('page') || '1');
  const limitParam = Number(req.nextUrl.searchParams.get('limit') || '20');
  const page = Number.isFinite(pageParam) && pageParam > 0 ? Math.trunc(pageParam) : 1;
  const limit = Number.isFinite(limitParam) && limitParam > 0
    ? Math.min(100, Math.trunc(limitParam))
    : 20;
  const skip = (page - 1) * limit;

  const wilayaCode = req.nextUrl.searchParams.get('wilayaCode');
  const uploadedBy = req.nextUrl.searchParams.get('uploadedBy');
  const dateFrom = req.nextUrl.searchParams.get('dateFrom');
  const dateTo = req.nextUrl.searchParams.get('dateTo');

  const parsedDateFrom = dateFrom ? new Date(dateFrom) : null;
  const parsedDateTo = dateTo ? new Date(dateTo) : null;
  if (parsedDateFrom && Number.isNaN(parsedDateFrom.getTime())) {
    return errorResponse('VALIDATION_ERROR', 'Invalid dateFrom parameter', 400);
  }
  if (parsedDateTo && Number.isNaN(parsedDateTo.getTime())) {
    return errorResponse('VALIDATION_ERROR', 'Invalid dateTo parameter', 400);
  }

  const filter: Record<string, unknown> = {};
  if (wilayaCode) filter.wilayaCode = wilayaCode;
  if (uploadedBy) filter.uploadedBy = uploadedBy;
  if (parsedDateFrom || parsedDateTo) {
    filter.createdAt = {} as Record<string, Date>;
    if (parsedDateFrom) (filter.createdAt as Record<string, Date>).$gte = parsedDateFrom;
    if (parsedDateTo) (filter.createdAt as Record<string, Date>).$lte = parsedDateTo;
  }

  const [batches, total] = await Promise.all([
    ImportBatch.find(filter)
      .populate('uploadedBy', 'fullName userId email')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    ImportBatch.countDocuments(filter),
  ]);

  return successResponse(
    batches,
    {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    }
  );
}

export async function POST(req: NextRequest) {
  const { error, user } = await requireRole(Role.ADMIN);
  if (error) return error;

  const formData = await req.formData();
  const file = formData.get('file') as File | null;

  const { wilayaCode: selectedWilaya } = ImportRequestSchema.parse({
    wilayaCode: formData.get('wilayaCode'),
  });
  const hasGlobalWilaya = selectedWilaya !== null;

  if (!file) return errorResponse('VALIDATION_ERROR', 'File is required', 400);
  if (file.size > MAX_FILE_SIZE) {
    return errorResponse('VALIDATION_ERROR', 'File exceeds 10MB limit', 400);
  }
  if (!ALLOWED_TYPES.includes(file.type)) {
    return errorResponse('VALIDATION_ERROR', 'Only .xlsx and .xls files are accepted', 400);
  }

  const buffer = Buffer.from(await file.arrayBuffer());
  const workbook = XLSX.read(buffer, { type: 'buffer' });
  const sheetName = workbook.SheetNames[0];
  const sheet = workbook.Sheets[sheetName];

  const rawRows: unknown[][] = XLSX.utils.sheet_to_json(sheet, {
    header: 1,
    defval: null,
    raw: true,
  });

  if (rawRows.length < 2) {
    return errorResponse('VALIDATION_ERROR', 'File is empty or has only a header row', 400);
  }

  const [rawHeader, ...dataRows] = rawRows;

  const headers: string[] = (rawHeader as unknown[]).map(h =>
    String(h ?? '').replace(/^\uFEFF/, '').toLowerCase().trim()
  );

  const col = (name: string): number => headers.indexOf(name);

  const categoryColIndexes: number[] = headers
    .map((h, i) => ({ h, i }))
    .filter(({ h }) => /^categories\/\d+$/.test(h) || h === 'category')
    .map(({ i }) => i);

  function extractCategories(row: unknown[]): string[] {
    const seen: Record<string, boolean> = {};
    const results: string[] = [];
    for (const idx of categoryColIndexes) {
      const raw = String(row[idx] ?? '').trim();
      if (!raw || raw === 'null' || raw === 'undefined') continue;
      const parts = raw.split(/[,;|]/).map(s => s.trim()).filter(Boolean);
      for (const part of parts) {
        if (!seen[part]) {
          seen[part] = true;
          if (results.length < 10) results.push(part);
        }
      }
    }
    return results;
  }

  function resolveWilaya(rowCityValue: string): string {
    if (hasGlobalWilaya) return selectedWilaya!;
    const city = (rowCityValue ?? '').trim();
    return city || 'UNKNOWN';
  }

  function buildFullAddress(street: string, city: string): string {
    const parts = [street, city].map(s => s.trim()).filter(Boolean);
    return parts.join(', ');
  }

  await connectDB();

  let skippedCount = 0;
  let duplicateCount = 0;
  const errorRows: { row: number; field: string; message: string }[] = [];

  const validRows: Array<Record<string, unknown>> = [];
  const seenInBatch = new Set<string>();

  for (let i = 0; i < dataRows.length; i++) {
    const row = dataRows[i] as unknown[];
    const rowNumber = i + 2;

    const rawTitle = String(row[col('title')] ?? '').trim();
    const rawPhone = String(row[col('phone')] ?? '').trim();
    const rawScore = row[col('totalscore')];
    const rawStreet = String(row[col('street')] ?? '').trim();
    const rawCity = String(row[col('city')] ?? '').trim();

    if (!rawTitle) {
      errorRows.push({ row: rowNumber, field: 'title', message: 'Business name is required' });
      skippedCount++;
      continue;
    }
    if (!rawPhone) {
      errorRows.push({ row: rowNumber, field: 'phone', message: 'Phone number is required' });
      skippedCount++;
      continue;
    }

    const wilayaCode = resolveWilaya(rawCity);

    const dedupKey = `${rawPhone}::${wilayaCode}`;
    if (seenInBatch.has(dedupKey)) {
      errorRows.push({
        row: rowNumber,
        field: 'phone',
        message: `Duplicate in file: ${rawPhone} (${wilayaCode})`,
      });
      duplicateCount++;
      continue;
    }
    seenInBatch.add(dedupKey);

    let googleRating: number | null = null;
    if (rawScore != null) {
      const num = Number(rawScore);
      if (!isNaN(num)) {
        googleRating = Math.min(5, Math.max(1, num));
      }
    }

    const categories = extractCategories(row);
    const fullAddress = buildFullAddress(rawStreet, rawCity);
    const district = rawCity;

    validRows.push({
      bizId: genBizId(),
      businessName: rawTitle,
      phoneNumbers: [rawPhone],
      googleRating,
      fullAddress,
      district,
      wilayaCode,
      categories,
      status: BusinessStatus.UNTREATED,
      treatmentStatus: {},
      importBatchId: null,
    });
  }

  // DB duplicate check
  const phoneWilayaPairs = validRows.map(r => ({
    phoneNumbers: r.phoneNumbers as string[],
    wilayaCode: r.wilayaCode as string,
  }));

  const existingRecords = await Business.find({
    $or: phoneWilayaPairs.map(p => ({ phoneNumbers: { $in: p.phoneNumbers }, wilayaCode: p.wilayaCode })),
  }).select('phoneNumbers wilayaCode').lean();

  const existingSet = new Set(
    existingRecords.flatMap(r => r.phoneNumbers.map((p: string) => `${p}::${r.wilayaCode}`))
  );

  const toInsert = validRows.filter(r => {
    const phones = r.phoneNumbers as string[];
    const key = `${phones[0]}::${r.wilayaCode}`;
    if (existingSet.has(key)) {
      duplicateCount++;
      return false;
    }
    return true;
  });

  const batchId = genBatchId();
  const batch = await ImportBatch.create({
    batchId,
    fileName: file.name,
    wilayaCode: hasGlobalWilaya ? selectedWilaya : null,
    uploadedBy: user!.id,
    totalRows: dataRows.length,
    imported: 0,
    skipped: skippedCount,
    duplicates: duplicateCount,
    importErrors: errorRows,
  });

  let insertedCount = 0;
  if (toInsert.length > 0) {
    const docsToInsert = toInsert.map(r => ({ ...r, importBatchId: batch._id }));
    try {
      const result = await Business.insertMany(docsToInsert, { ordered: false });
      insertedCount = result.length;
    } catch (err: unknown) {
      const mongoErr = err as { insertedDocs?: unknown[] };
      insertedCount = mongoErr.insertedDocs?.length ?? 0;
    }
    await ImportBatch.findByIdAndUpdate(batch._id, { $set: { imported: insertedCount } });
  }

  await createAuditLog({
    actorId: user!.id,
    action: AuditAction.IMPORT,
    targetType: TargetType.IMPORT_BATCH,
    targetId: batchId,
    payload: {
      fileName: file.name,
      wilayaCode: hasGlobalWilaya ? selectedWilaya : 'city-per-row',
      imported: insertedCount,
      duplicates: duplicateCount,
      skipped: skippedCount,
      errors: errorRows.length,
    },
  });

  await notifyImportComplete({
    userId: user!.id,
    batchId,
    fileName: file.name,
    imported: insertedCount,
    skipped: skippedCount,
    errors: errorRows.length,
  });

  return successResponse({
    batchId,
    fileName: file.name,
    wilayaCode: hasGlobalWilaya ? selectedWilaya : null,
    wilayaStrategy: hasGlobalWilaya ? 'global' : 'city-per-row',
    totalRows: dataRows.length,
    imported: insertedCount,
    skipped: skippedCount,
    duplicates: duplicateCount,
    errorCount: errorRows.length,
    errors: errorRows.slice(0, 50),
  }, undefined, 201);
}
