import sql, { type UpdateQueryResponse } from '@forge/sql';
import { createHash } from 'node:crypto';
import { incidentSnapshotSchema, type IncidentSnapshot } from '../domain/incident';

type Row = { id: string; facility_id: string; reported_by: string; reported_at: string;
  snapshot_json: string; status: string };
export type IncidentRecord = { id: string; facilityId: string; reportedBy: string; reportedAt: string;
  snapshot: IncidentSnapshot; status: 'OPEN' | 'CLOSED' };

function fromRow(row: Row): IncidentRecord {
  return { id: row.id, facilityId: row.facility_id, reportedBy: row.reported_by,
    reportedAt: row.reported_at, snapshot: incidentSnapshotSchema.parse(JSON.parse(row.snapshot_json)),
    status: row.status === 'CLOSED' ? 'CLOSED' : 'OPEN' };
}

export async function getIncident(id: string): Promise<IncidentRecord | null> {
  const result = await sql.prepare<Row>('SELECT id, facility_id, reported_by, reported_at, snapshot_json, status FROM incidents WHERE id = ?')
    .bindParams(id).execute();
  return result.rows[0] ? fromRow(result.rows[0]) : null;
}

export async function listIncidents(facilityId: string): Promise<IncidentRecord[]> {
  const result = await sql.prepare<Row>('SELECT id, facility_id, reported_by, reported_at, snapshot_json, status FROM incidents WHERE facility_id = ? ORDER BY reported_at DESC LIMIT 50')
    .bindParams(facilityId).execute();
  return result.rows.map(fromRow);
}

export async function reportIncident(record: IncidentRecord): Promise<IncidentRecord> {
  const snapshot = incidentSnapshotSchema.parse(record.snapshot);
  const existing = await getIncident(record.id);
  if (existing) {
    if (existing.reportedBy !== record.reportedBy || existing.facilityId !== record.facilityId ||
        JSON.stringify(existing.snapshot) !== JSON.stringify(snapshot)) throw new Error('Incident ID already belongs to different input.');
  } else {
    await sql.prepare<UpdateQueryResponse>('INSERT INTO incidents (id, facility_id, reported_by, reported_at, snapshot_json, status) VALUES (?, ?, ?, ?, ?, ?)')
      .bindParams(record.id, record.facilityId, record.reportedBy, record.reportedAt, JSON.stringify(snapshot), 'OPEN').execute();
  }
  const auditId = `reported-${record.id}`;
  const audit = await sql.prepare<{ id: string }>('SELECT id FROM audit_events WHERE id = ?').bindParams(auditId).execute();
  if (!audit.rows.length) {
    await sql.prepare<UpdateQueryResponse>('INSERT INTO audit_events (id, incident_id, actor_id, action, at_time, detail_json) VALUES (?, ?, ?, ?, ?, ?)')
      .bindParams(auditId, record.id, record.reportedBy, 'REPORTED', record.reportedAt,
        JSON.stringify({ type: snapshot.type, facilityRevision: snapshot.facilityRevision })).execute();
  }
  return (await getIncident(record.id))!;
}

export type IncidentOutcome = { resolution: 'RECOVERED' | 'ESCALATED';
  actualCost: number | null; actualHours: number | null; lessons: string };

export async function getIncidentOutcome(id: string): Promise<IncidentOutcome | null> {
  const result = await sql.prepare<{ outcome_json: string }>('SELECT outcome_json FROM incident_outcomes WHERE incident_id = ?')
    .bindParams(id).execute();
  return result.rows[0] ? JSON.parse(result.rows[0].outcome_json) as IncidentOutcome : null;
}

export async function closeIncident(id: string, actor: string, outcome: IncidentOutcome): Promise<IncidentRecord> {
  const incident = await getIncident(id);
  if (!incident) throw new Error('Incident was not found.');
  const canonical = JSON.stringify(outcome);
  const storedOutcome = await sql.prepare<{ outcome_json: string }>('SELECT outcome_json FROM incident_outcomes WHERE incident_id = ?')
    .bindParams(id).execute();
  if (storedOutcome.rows.length) {
    if (storedOutcome.rows[0].outcome_json !== canonical) throw new Error('Incident has a different recorded outcome.');
  } else {
    await sql.prepare<UpdateQueryResponse>('INSERT INTO incident_outcomes (incident_id, outcome_json, actor_id, recorded_at) VALUES (?, ?, ?, ?)')
      .bindParams(id, canonical, actor, new Date().toISOString()).execute();
  }
  const auditId = `closed-${id}`;
  const existing = await sql.prepare<{ detail_json: string }>('SELECT detail_json FROM audit_events WHERE id = ?')
    .bindParams(auditId).execute();
  if (existing.rows.length) {
    if (existing.rows[0].detail_json !== canonical) throw new Error('Incident has a different recorded outcome.');
    return (await getIncident(id))!;
  }
  if (incident.status === 'OPEN') {
    const update = await sql.prepare<UpdateQueryResponse>('UPDATE incidents SET status = ? WHERE id = ? AND status = ?')
      .bindParams('CLOSED', id, 'OPEN').execute();
    if (update.rows.affectedRows !== 1) throw new Error('Incident was closed concurrently; reload.');
  }
  await sql.prepare<UpdateQueryResponse>('INSERT INTO audit_events (id, incident_id, actor_id, action, at_time, detail_json) VALUES (?, ?, ?, ?, ?, ?)')
    .bindParams(auditId, id, actor, 'CLOSED', new Date().toISOString(), canonical).execute();
  return (await getIncident(id))!;
}

export async function listIncidentAudit(id: string): Promise<{ action: string; actorId: string; at: string; detail: unknown }[]> {
  const result = await sql.prepare<{ action: string; actor_id: string; at_time: string; detail_json: string }>(
    'SELECT action, actor_id, at_time, detail_json FROM audit_events WHERE incident_id = ? ORDER BY at_time ASC LIMIT 100')
    .bindParams(id).execute();
  return result.rows.map((row) => ({ action: row.action, actorId: row.actor_id, at: row.at_time,
    detail: JSON.parse(row.detail_json) as unknown }));
}

export async function auditIncidentExport(id: string, actor: string, spaceKey: string, pageId: string): Promise<void> {
  const auditId = `confluence-${id}-${createHash('sha256').update(spaceKey).digest('hex').slice(0, 12)}`;
  const detail = JSON.stringify({ spaceKey, pageId });
  const existing = await sql.prepare<{ detail_json: string }>('SELECT detail_json FROM audit_events WHERE id = ?')
    .bindParams(auditId).execute();
  if (existing.rows.length) {
    if (existing.rows[0].detail_json !== detail) throw new Error('A different Confluence page was recorded for this incident and space.');
    return;
  }
  await sql.prepare<UpdateQueryResponse>('INSERT INTO audit_events (id, incident_id, actor_id, action, at_time, detail_json) VALUES (?, ?, ?, ?, ?, ?)')
    .bindParams(auditId, id, actor, 'EXPORTED_CONFLUENCE', new Date().toISOString(), detail).execute();
}
