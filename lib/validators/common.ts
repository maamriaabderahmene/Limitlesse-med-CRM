import { z } from 'zod';

export const paginationSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export const objectIdSchema = z.string().regex(/^[0-9a-fA-F]{24}$/, 'Invalid ObjectId');

export const dateRangeSchema = z.object({
  dateFrom: z.coerce.date().optional(),
  dateTo: z.coerce.date().optional(),
});

export const wilayaCodeSchema = z.string().regex(/^(0[1-9]|[1-4][0-9]|5[0-8])$/, 'Invalid wilaya code (01-58)');

export const sortOrderSchema = z.enum(['asc', 'desc']).default('desc');
