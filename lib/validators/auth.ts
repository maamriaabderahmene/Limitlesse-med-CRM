import { z } from 'zod';
import { Role } from '@/types';

export const loginSchema = z.object({
  email: z.string().email('Invalid email address'),
  password: z.string().min(1, 'Password is required'),
});

export const createUserSchema = z.object({
  username: z.string().min(3).max(50),
  email: z.string().email(),
  password: z.string().min(8, 'Password must be at least 8 characters'),
  fullName: z.string().min(2).max(100),
  role: z.nativeEnum(Role).refine(v => v !== Role.ADMIN, 'Cannot create admin users'),
  wilayaScope: z.array(z.string().regex(/^(0[1-9]|[1-4][0-9]|5[0-8])$/)).optional().default([]),
});

export const updateUserSchema = z.object({
  username: z.string().min(3).max(50).optional(),
  email: z.string().email().optional(),
  fullName: z.string().min(2).max(100).optional(),
  wilayaScope: z.array(z.string().regex(/^(0[1-9]|[1-4][0-9]|5[0-8])$/)).optional(),
  isActive: z.boolean().optional(),
  password: z.string().min(8).optional(),
});
