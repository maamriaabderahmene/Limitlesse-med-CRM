import { z } from 'zod';

export const clientQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  search: z.string().optional(),
  wilayaCode: z.string().optional(),
  assignedTo: z.string().optional(),
  sortBy: z.string().default('createdAt'),
  sortOrder: z.enum(['asc', 'desc']).default('desc'),
});

export const createClientSchema = z.object({
  fullName: z.string().min(1).max(200),
  email: z.string().email().optional().or(z.literal('')),
  phoneNumbers: z.array(z.string().min(1)).min(1, 'At least one phone number is required'),
  wilayaCode: z.string().min(1),
  address: z.string().optional().default(''),
  companyName: z.string().optional().default(''),
  notes: z.string().optional().default(''),
  businessId: z.string().optional(),
  assignedTo: z.string().optional(),
  ownerId: z.string().optional(),
});

export const updateClientSchema = z.object({
  fullName: z.string().min(1).max(200).optional(),
  email: z.string().email().optional().or(z.literal('')),
  phoneNumbers: z.array(z.string().min(1)).optional(),
  wilayaCode: z.string().optional(),
  address: z.string().optional(),
  companyName: z.string().optional(),
  notes: z.string().optional(),
  assignedTo: z.string().optional().nullable(),
});

export const purchaseItemSchema = z.object({
  productId: z.string().min(1),
  productName: z.string().min(1),
  variationGroup: z.string().optional().default(''),
  variationValue: z.string().optional().default(''),
  sku: z.string().optional().default(''),
  quantity: z.number().int().min(1),
  unitPrice: z.number().min(0),
  subtotal: z.number().min(0),
});

export const addPurchaseSchema = z.object({
  items: z.array(purchaseItemSchema).min(1, 'At least one item is required'),
  totalAmount: z.number().min(0),
  currency: z.string().optional().default('DZD'),
  date: z.coerce.date().optional().default(() => new Date()),
});

export const updatePurchaseSchema = z.object({
  items: z.array(purchaseItemSchema).optional(),
  totalAmount: z.number().min(0).optional(),
  currency: z.string().optional(),
  date: z.coerce.date().optional(),
});

export const promoteToClientSchema = z.object({
  businessId: z.string().min(1),
  assignedTo: z.string().optional(),
});
