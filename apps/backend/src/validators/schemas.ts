import { z } from 'zod';

export const loginSchema = z.object({
  email: z.string().email('Invalid email address'),
  password: z.string().min(6, 'Password must be at least 6 characters long'),
});

export type LoginInput = z.infer<typeof loginSchema>;

export const createClaimSchema = z.object({
  amount: z.number().positive('Amount must be positive').max(1000000, 'Amount cannot exceed ₹1,000,000'),
  category: z.enum(['TRAVEL', 'MEALS', 'EQUIPMENT', 'SERVICES', 'OTHER'], {
    errorMap: () => ({ message: 'Invalid category. Choose from TRAVEL, MEALS, EQUIPMENT, SERVICES, OTHER' }),
  }),
  description: z.string().min(1, 'Description is required').max(500, 'Description cannot exceed 500 characters'),
});

export type CreateClaimInput = z.infer<typeof createClaimSchema>;

export const editClaimSchema = z.object({
  amount: z.number().positive('Amount must be positive').max(1000000, 'Amount cannot exceed ₹1,000,000').optional(),
  category: z.enum(['TRAVEL', 'MEALS', 'EQUIPMENT', 'SERVICES', 'OTHER']).optional(),
  description: z.string().min(1, 'Description is required').max(500, 'Description cannot exceed 500 characters').optional(),
  version: z.number().int().positive('Version must be a positive integer'),
});

export type EditClaimInput = z.infer<typeof editClaimSchema>;

export const transitionClaimSchema = z.object({
  version: z.number().int().positive('Version must be a positive integer'),
  note: z.string().max(300, 'Note cannot exceed 300 characters').optional(),
});

export type TransitionClaimInput = z.infer<typeof transitionClaimSchema>;

export const listClaimsQuerySchema = z.object({
  status: z.enum(['DRAFT', 'SUBMITTED', 'APPROVED', 'REJECTED', 'PAID']).optional(),
  page: z.string().regex(/^\d+$/).transform(Number).default('1'),
  limit: z.string().regex(/^\d+$/).transform(Number).default('20'),
});

export type ListClaimsQuery = z.infer<typeof listClaimsQuerySchema>;

export const claimIdParamsSchema = z.object({
  id: z.string().uuid('Invalid ID format. Must be a valid UUID'),
});

export type ClaimIdParams = z.infer<typeof claimIdParamsSchema>;
