import { z } from 'zod';

export const variationOptionSchema = z.object({
  value: z.string().min(1),
  sku: z.string().min(1),
  price: z.number().min(0),
  stock: z.number().int().min(0).default(0),
  barcode: z.string().optional().default(''),
  image: z.string().optional().default(''),
});

export const variationGroupSchema = z.object({
  name: z.string().min(1),
  options: z.array(variationOptionSchema).min(1, 'At least one option required'),
});

export const createProductSchema = z.object({
  name: z.string().min(1).max(200),
  description: z.string().optional().default(''),
  category: z.string().min(1),
  brand: z.string().optional().default(''),
  images: z.array(z.string()).optional().default([]),
  isActive: z.boolean().optional().default(true),
  variationGroups: z.array(variationGroupSchema).optional().default([]),
});

export const updateProductSchema = z.object({
  name: z.string().min(1).max(200).optional(),
  description: z.string().optional(),
  category: z.string().optional(),
  brand: z.string().optional(),
  images: z.array(z.string()).optional(),
  isActive: z.boolean().optional(),
  variationGroups: z.array(variationGroupSchema).optional(),
});

export const productQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  search: z.string().optional(),
  category: z.string().optional(),
  isActive: z.string().optional(),
  sortBy: z.string().default('createdAt'),
  sortOrder: z.enum(['asc', 'desc']).default('desc'),
});
