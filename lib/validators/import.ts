import { z } from 'zod';

const commaSeparatedToArray = z
  .string()
  .optional()
  .default('')
  .transform(val =>
    val
      .split(/[,;|]/)
      .map(c => c.trim())
      .filter(Boolean)
      .slice(0, 10)
  );

export const importRowSchema = z.object({
  businessName: z.string().min(1, 'Business name is required').max(200),
  phoneNumber: z.string().min(1, 'Phone number is required'),
  googleRating: z.coerce.number().min(1).max(5).nullable().optional(),
  fullAddress: z.string().optional().default(''),
  categories: commaSeparatedToArray,
  district: z.string().optional().default(''),
  wilayaCode: z.string().min(1),
});

export const importUploadSchema = z.object({
  wilayaCode: z.string().regex(/^(0[1-9]|[1-4][0-9]|5[0-8])$/, 'Invalid wilaya code'),
});

export const ImportRequestSchema = z.object({
  wilayaCode: z
    .string()
    .optional()
    .nullable()
    .transform(v => {
      if (!v || v.trim() === '' || v === 'null' || v === 'undefined') return null;
      return v.trim();
    }),
});
