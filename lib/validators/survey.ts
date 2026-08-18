import { z } from 'zod';
import { QuestionType } from '@/types';

const questionStepSchema = z.object({
  stepNumber: z.number().int().min(1),
  stepTitle: z.string().min(1).max(200),
});

const questionSchema = z.object({
  questionId: z.string(),
  label: z.string().min(1).max(500),
  type: z.nativeEnum(QuestionType),
  required: z.boolean(),
  order: z.number().int().min(0),
  options: z.array(z.string().max(200)).max(20).optional(),
  placeholder: z.string().max(200).optional(),
  minValue: z.number().optional(),
  maxValue: z.number().optional(),
  step: questionStepSchema.optional(),
});

export const surveyTypeSchema = z.object({
  title: z.string().min(1).max(200),
  description: z.string().max(1000).optional().default(''),
  questions: z.array(questionSchema).min(1).max(20),
  steps: z.array(questionStepSchema).optional().default([]),
});
