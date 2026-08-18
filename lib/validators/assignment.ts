import { z } from 'zod';

export const bulkAssignSchema = z.object({
  businessIds: z.array(z.string()).min(1, 'At least one business must be selected'),
  assignedTo: z.string().min(1, 'Worker ID is required'),
});
