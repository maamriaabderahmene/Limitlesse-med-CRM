import { z } from 'zod';
import { SocialPostStatus } from '@/types';

export const createSocialPostSchema = z.object({
  title: z.string().max(200).nullable().optional(),
  caption: z.string().max(5000).optional().default(''),
  images: z.array(z.string()).max(10, 'Maximum 10 images').optional().default([]),
}).refine((data) => data.caption.trim().length > 0 || data.images.length > 0, {
  message: 'Provide a caption or at least one image',
  path: ['caption'],
});

export const updateSocialPostSchema = z.object({
  title: z.string().max(200).nullable().optional(),
  caption: z.string().max(5000).optional(),
  images: z.array(z.string()).max(10).optional(),
}).refine((data) => {
  const captionProvided = data.caption !== undefined;
  const imagesProvided = data.images !== undefined;
  if (!captionProvided && !imagesProvided) return true;
  if (captionProvided && data.caption && data.caption.trim().length > 0) return true;
  if (imagesProvided && data.images && data.images.length > 0) return true;
  return false;
}, {
  message: 'Provide a caption or at least one image',
  path: ['caption'],
});

export const reviewSocialPostSchema = z.object({
  action: z.enum(['approve', 'reject']),
  facebookUrl: z.string().url().optional().or(z.literal('')),
  facebookPostId: z.string().max(200).optional().or(z.literal('')),
  reviewNote: z.string().max(1000).optional().or(z.literal('')),
});

export const commentSchema = z.object({
  text: z.string().min(1).max(2000),
});

export const socialPostQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  status: z.nativeEnum(SocialPostStatus).optional(),
});