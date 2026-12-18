import { z } from 'zod';

export const activitySchema = z.object({
  id: z.string().min(1),
  jiraIssueKey: z.string().regex(/^[A-Z][A-Z0-9_]*-[1-9][0-9]*$/).optional(),
  equipmentId: z.string().min(1),
  customerOrder: z.string().trim().min(1).max(120).optional(),
  responsibleTeam: z.string().trim().min(1).max(120).optional(),
  durationSlots: z.number().int().positive(),
  earliestSlot: z.number().int().nonnegative(),
  deadlineSlot: z.number().int().positive(),
  mandatory: z.boolean(),
  value: z.number().finite().nonnegative(),
  dependencyIds: z.array(z.string().min(1)),
});

export type Activity = z.infer<typeof activitySchema>;
