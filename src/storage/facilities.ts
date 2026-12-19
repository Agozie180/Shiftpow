import sql, { type UpdateQueryResponse } from '@forge/sql';
import { z } from 'zod';
import { equipmentSchema, resourceSchema } from '../domain/energy';
import { activitySchema } from '../domain/activity';

export const facilitySchema = z.object({
  id: z.string().regex(/^[a-zA-Z0-9_-]{1,80}$/),
  name: z.string().trim().min(1).max(160),
  currency: z.string().regex(/^[A-Z]{3}$/),
  resources: z.array(resourceSchema).max(8),
  equipment: z.array(equipmentSchema).max(12),
  activities: z.array(activitySchema).max(12),
  alwaysOnEquipmentIds: z.array(z.string().min(1)).max(12),
  operatingProcedures: z.array(z.object({
    pageId: z.string().regex(/^[1-9][0-9]{0,29}$/),
    title: z.string().trim().min(1).max(255),
  })).max(10).optional(),
});
export type Facility = z.infer<typeof facilitySchema>;
type Row = { id: string; config_json: string; revision: number };

export function validateFacility(facility: unknown): Facility {
  const validated = facilitySchema.parse(facility);
  if (validated.resources.some((resource) => resource.facilityId !== validated.id) ||
      validated.equipment.some((equipment) => equipment.facilityId !== validated.id) ||
      new Set(validated.resources.map((resource) => resource.id)).size !== validated.resources.length ||
      new Set(validated.equipment.map((equipment) => equipment.id)).size !== validated.equipment.length ||
      new Set(validated.activities.map((activity) => activity.id)).size !== validated.activities.length ||
      new Set((validated.operatingProcedures ?? []).map((page) => page.pageId)).size !== (validated.operatingProcedures ?? []).length ||
      new Set(validated.activities.map((activity) => activity.jiraIssueKey)).size !== validated.activities.length) {
    throw new Error('Facility has cross-facility records or duplicate IDs.');
  }
  const equipmentIds = new Set(validated.equipment.map((equipment) => equipment.id));
  const activityIds = new Set(validated.activities.map((activity) => activity.id));
  if (validated.activities.some((activity) => !equipmentIds.has(activity.equipmentId) ||
      !activity.jiraIssueKey ||
      activity.dependencyIds.some((id) => id === activity.id || !activityIds.has(id))) ||
      validated.alwaysOnEquipmentIds.some((id) => !equipmentIds.has(id)) ||
      new Set(validated.alwaysOnEquipmentIds).size !== validated.alwaysOnEquipmentIds.length) {
    throw new Error('Facility has missing Jira issue keys or unknown or duplicate equipment or activity references.');
  }
  return validated;
}

export async function listFacilities(): Promise<{ facility: Facility; revision: number }[]> {
  const result = await sql.executeRaw<Row>('SELECT id, config_json, revision FROM facilities ORDER BY name LIMIT 50');
  return result.rows.map((row) => ({ facility: validateFacility(JSON.parse(row.config_json)), revision: row.revision }));
}

export async function getFacility(id: string): Promise<{ facility: Facility; revision: number } | null> {
  const result = await sql.prepare<Row>('SELECT id, config_json, revision FROM facilities WHERE id = ?')
    .bindParams(id).execute();
  const row = result.rows[0];
  return row ? { facility: validateFacility(JSON.parse(row.config_json)), revision: row.revision } : null;
}

export async function saveFacility(facility: Facility, expectedRevision: number | null): Promise<number> {
  const validated = validateFacility(facility);
  const body = JSON.stringify(validated);
  const now = new Date().toISOString();
  if (expectedRevision === null) {
    await sql.prepare<UpdateQueryResponse>('INSERT INTO facilities (id, name, currency, config_json, revision, updated_at) VALUES (?, ?, ?, ?, 1, ?)')
      .bindParams(validated.id, validated.name, validated.currency, body, now).execute();
    return 1;
  }
  if (!Number.isSafeInteger(expectedRevision) || expectedRevision < 1) throw new Error('Invalid revision.');
  const result = await sql.prepare<UpdateQueryResponse>('UPDATE facilities SET name = ?, currency = ?, config_json = ?, revision = revision + 1, updated_at = ? WHERE id = ? AND revision = ?')
    .bindParams(validated.name, validated.currency, body, now, validated.id, expectedRevision).execute();
  if (result.rows.affectedRows !== 1) throw new Error('Facility was changed or removed; reload before saving.');
  return expectedRevision + 1;
}
