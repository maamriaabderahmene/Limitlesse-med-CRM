import { z } from 'zod';
import { BusinessStatus } from '@/types';

export const businessQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  search: z.string().optional(),
  wilayaCode: z.string().optional(),
  status: z.nativeEnum(BusinessStatus).optional(),
  assignedTo: z.string().optional(),
  category: z.string().optional(),
  ratingMin: z.coerce.number().min(1).max(5).optional(),
  ratingMax: z.coerce.number().min(1).max(5).optional(),
  district: z.string().optional(),
  hasCallLogs: z.coerce.boolean().optional(),
  dateFrom: z.coerce.date().optional(),
  dateTo: z.coerce.date().optional(),
  importBatchId: z.string().optional(),
  leadScoreMin: z.coerce.number().min(1).max(10).optional(),
  leadScoreMax: z.coerce.number().min(1).max(10).optional(),
  sortBy: z.string().default('createdAt'),
  sortOrder: z.enum(['asc', 'desc']).default('desc'),
});

export const updateBusinessSchema = z.object({
  status: z.nativeEnum(BusinessStatus).optional(),
  assignedTo: z.string().optional(),
  district: z.string().optional(),
  fullAddress: z.string().optional(),
  categories: z.array(z.string()).max(10).optional(),
});
