import { z } from 'zod';
import { facilitySchema } from '../storage/facilities';

export const incidentTypeSchema = z.enum(['grid_outage', 'generator_failure', 'fuel_shortage', 'reduced_solar',
  'battery_depletion', 'maintenance', 'demand_increase', 'other']);

export const issueSnapshotSchema = z.object({
  id: z.string().min(1),
  key: z.string().min(1),
  updatedAt: z.string().min(1),
  dueDate: z.string().nullable(),
  status: z.string().min(1),
});

export const incidentSnapshotSchema = z.object({
  facility: facilitySchema,
  facilityRevision: z.number().int().positive(),
  type: incidentTypeSchema,
  description: z.string().trim().min(1).max(1000),
  issues: z.array(issueSnapshotSchema),
});

export type IncidentSnapshot = z.infer<typeof incidentSnapshotSchema>;
