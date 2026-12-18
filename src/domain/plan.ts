import { z } from 'zod';
import { allocationSchema } from './feasibility';

export const plannerResultSchema = z.discriminatedUnion('status', [
  z.object({ status: z.literal('OPTIMAL'), activities: z.array(z.object({ activityId: z.string(),
    startSlot: z.number().int().nonnegative(), endSlot: z.number().int().positive() })),
    allocations: z.array(allocationSchema), cost: z.number().finite().nonnegative() }),
  z.object({ status: z.literal('INFEASIBLE'), reason: z.string() }),
  z.object({ status: z.literal('UNKNOWN'), reason: z.string() }),
]);

export type StoredPlannerResult = z.infer<typeof plannerResultSchema>;
