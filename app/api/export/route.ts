import { NextRequest, NextResponse } from 'next/server';
import connectDB from '@/lib/db';
import Business from '@/models/Business';
import { requireRole } from '@/lib/utils/roleGuard';
import { errorResponse } from '@/lib/utils/apiResponse';
import { createAuditLog } from '@/lib/audit';
import { AuditAction, TargetType, Role } from '@/types';
import ExcelJS from 'exceljs';

export async function POST(req: NextRequest) {
  const { error, user } = await requireRole(Role.ADMIN);
  if (error) return error;

  const body = await req.json();
  const { fields, filters } = body;

  if (!fields || !Array.isArray(fields) || fields.length === 0) {
    return errorResponse('VALIDATION_ERROR', 'At least one field must be selected', 400);
  }

  await connectDB();

  // Build filter from the passed filters object
  const query: Record<string, unknown> = {};
  if (filters?.wilayaCode) query.wilayaCode = filters.wilayaCode;
  if (filters?.status) query.status = filters.status;
  if (filters?.assignedTo) query.assignedTo = filters.assignedTo;

  const businesses = await Business.find(query)
    .populate('assignedTo', 'fullName')
    .lean();

  const workbook = new ExcelJS.Workbook();
  const worksheet = workbook.addWorksheet('Businesses');

  // Field mapping
  const fieldMap: Record<string, string> = {
    bizId: 'BIZ ID',
    businessName: 'Business Name',
    phoneNumbers: 'Phone',
    wilayaCode: 'Wilaya',
    district: 'District',
    fullAddress: 'Address',
    categories: 'Categories',
    googleRating: 'Rating',
    status: 'Status',
    leadScore: 'Lead Score',
    lastCallAt: 'Last Call',
    assignedTo: 'Assigned To',
  };

  // Add headers
  const headerRow = fields.map((f: string) => fieldMap[f] || f);
  worksheet.addRow(headerRow);

  // Style header row
  const header = worksheet.getRow(1);
  header.font = { bold: true };
  header.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1a1a2e' } };
  header.font = { bold: true, color: { argb: 'FFFFFFFF' } };

  // Add data rows
  for (const biz of businesses) {
    const row = fields.map((field: string) => {
      const val = (biz as Record<string, unknown>)[field];
      if (field === 'categories' && Array.isArray(val)) return val.join(', ');
      if (field === 'phoneNumbers' && Array.isArray(val)) return val.join(', ');
      if (field === 'assignedTo' && val && typeof val === 'object') return (val as Record<string, string>).fullName;
      if (val instanceof Date) return val.toISOString();
      return val ?? '';
    });
    worksheet.addRow(row);
  }

  // Auto-fit columns
  worksheet.columns.forEach(col => {
    col.width = 20;
  });

  const buffer = await workbook.xlsx.writeBuffer();

  await createAuditLog({
    actorId: user!.id,
    action: AuditAction.EXPORT,
    targetType: TargetType.BUSINESS,
    targetId: 'bulk-export',
    payload: { fields, recordCount: businesses.length },
  });

  return new NextResponse(new Uint8Array(buffer as ArrayBuffer), {
    status: 200,
    headers: {
      'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'Content-Disposition': `attachment; filename="limitlessemed-export-${Date.now()}.xlsx"`,
    },
  });
}
