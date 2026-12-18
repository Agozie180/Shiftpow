import sql, { type UpdateQueryResponse } from '@forge/sql';
import { plannerResultSchema, type StoredPlannerResult } from '../domain/plan';
import type { Strategy } from '../domain/planner';

type Row = { id: string; incident_id: string; strategy: string; input_hash: string;
  result_json: string; state: string; approved_by: string | null; approved_at: string | null };
export type RecoveryPlanRecord = { id: string; incidentId: string; strategy: Strategy; inputHash: string;
  result: StoredPlannerResult; state: 'DRAFT' | 'APPROVED' | 'REJECTED' | 'APPLYING' | 'APPLIED' | 'FAILED';
  approvedBy: string | null; approvedAt: string | null };

function fromRow(row: Row): RecoveryPlanRecord {
  if (!['continuity', 'deadline', 'cost'].includes(row.strategy)) throw new Error('Stored plan has invalid strategy.');
  if (!['DRAFT', 'APPROVED', 'REJECTED', 'APPLYING', 'APPLIED', 'FAILED'].includes(row.state)) throw new Error('Stored plan has invalid state.');
  return { id: row.id, incidentId: row.incident_id, strategy: row.strategy as Strategy,
    inputHash: row.input_hash, result: plannerResultSchema.parse(JSON.parse(row.result_json)),
    state: row.state as RecoveryPlanRecord['state'], approvedBy: row.approved_by, approvedAt: row.approved_at };
}

async function ensureAudit(id: string, incidentId: string, actor: string, action: string, detail: object): Promise<void> {
  const found = await sql.prepare<{ id: string }>('SELECT id FROM audit_events WHERE id = ?').bindParams(id).execute();
  if (found.rows.length) return;
  await sql.prepare<UpdateQueryResponse>('INSERT INTO audit_events (id, incident_id, actor_id, action, at_time, detail_json) VALUES (?, ?, ?, ?, ?, ?)')
    .bindParams(id, incidentId, actor, action, new Date().toISOString(), JSON.stringify(detail)).execute();
}

export async function getRecoveryPlan(id: string): Promise<RecoveryPlanRecord | null> {
  const result = await sql.prepare<Row>('SELECT id, incident_id, strategy, input_hash, result_json, state, approved_by, approved_at FROM recovery_plans WHERE id = ?')
    .bindParams(id).execute();
  return result.rows[0] ? fromRow(result.rows[0]) : null;
}

export async function listRecoveryPlans(incidentId: string): Promise<RecoveryPlanRecord[]> {
  const result = await sql.prepare<Row>('SELECT id, incident_id, strategy, input_hash, result_json, state, approved_by, approved_at FROM recovery_plans WHERE incident_id = ? LIMIT 30')
    .bindParams(incidentId).execute();
  return result.rows.map(fromRow);
}

export async function saveRecoveryPlan(plan: RecoveryPlanRecord, actor: string): Promise<RecoveryPlanRecord> {
  const existing = await getRecoveryPlan(plan.id);
  if (existing) {
    if (existing.incidentId !== plan.incidentId || existing.inputHash !== plan.inputHash || existing.strategy !== plan.strategy) {
      throw new Error('Plan ID already belongs to different input.');
    }
    await ensureAudit(`calculated-${plan.id}`, plan.incidentId, actor, 'CALCULATED',
      { strategy: plan.strategy, resultStatus: existing.result.status, inputHash: plan.inputHash });
    return existing;
  }
  const result = plannerResultSchema.parse(plan.result);
  await sql.prepare<UpdateQueryResponse>('INSERT INTO recovery_plans (id, incident_id, strategy, input_hash, result_json, state) VALUES (?, ?, ?, ?, ?, ?)')
    .bindParams(plan.id, plan.incidentId, plan.strategy, plan.inputHash, JSON.stringify(result), 'DRAFT').execute();
  await ensureAudit(`calculated-${plan.id}`, plan.incidentId, actor, 'CALCULATED',
    { strategy: plan.strategy, resultStatus: result.status, inputHash: plan.inputHash });
  return (await getRecoveryPlan(plan.id))!;
}

export async function decideRecoveryPlan(id: string, actor: string, decision: 'APPROVED' | 'REJECTED'): Promise<RecoveryPlanRecord> {
  const current = await getRecoveryPlan(id);
  if (!current) throw new Error('Recovery plan was not found.');
  if (current.state === decision && current.approvedBy === actor) {
    await ensureAudit(`decision-${id}`, current.incidentId, actor, decision,
      { strategy: current.strategy, inputHash: current.inputHash });
    return current;
  }
  if (current.state !== 'DRAFT') throw new Error('Recovery plan has already been decided.');
  const at = new Date().toISOString();
  let reservedHere = false;
  if (decision === 'APPROVED') {
    const reserved = await sql.prepare<{ plan_id: string }>('SELECT plan_id FROM incident_approvals WHERE incident_id = ?')
      .bindParams(current.incidentId).execute();
    if (reserved.rows.length && reserved.rows[0].plan_id !== id) {
      throw new Error('Another recovery plan is already approved for this incident.');
    }
    if (!reserved.rows.length) {
      await sql.prepare<UpdateQueryResponse>('INSERT INTO incident_approvals (incident_id, plan_id, actor_id, approved_at) VALUES (?, ?, ?, ?)')
        .bindParams(current.incidentId, id, actor, at).execute();
      reservedHere = true;
    }
  }
  try {
    const result = await sql.prepare<UpdateQueryResponse>('UPDATE recovery_plans SET state = ?, approved_by = ?, approved_at = ? WHERE id = ? AND state = ?')
      .bindParams(decision, actor, at, id, 'DRAFT').execute();
    if (result.rows.affectedRows !== 1) throw new Error('Recovery plan was decided concurrently; reload.');
  } catch (error) {
    if (reservedHere && (await getRecoveryPlan(id))?.state !== 'APPROVED') {
      await sql.prepare<UpdateQueryResponse>('DELETE FROM incident_approvals WHERE incident_id = ? AND plan_id = ? AND approved_at = ?')
        .bindParams(current.incidentId, id, at).execute();
    }
    throw error;
  }
  await ensureAudit(`decision-${id}`, current.incidentId, actor, decision,
    { strategy: current.strategy, inputHash: current.inputHash });
  return (await getRecoveryPlan(id))!;
}

export async function markPlanApplying(id: string): Promise<RecoveryPlanRecord> {
  const current = await getRecoveryPlan(id);
  if (!current) throw new Error('Recovery plan was not found.');
  if (current.state === 'APPLIED' || current.state === 'APPLYING') return current;
  if (current.state !== 'APPROVED') throw new Error('Only an approved plan can be applied.');
  const result = await sql.prepare<UpdateQueryResponse>('UPDATE recovery_plans SET state = ? WHERE id = ? AND state = ?')
    .bindParams('APPLYING', id, 'APPROVED').execute();
  if (result.rows.affectedRows !== 1) throw new Error('Recovery plan state changed concurrently; reload.');
  return (await getRecoveryPlan(id))!;
}

export async function auditAppliedIssue(plan: RecoveryPlanRecord, actor: string, issueId: string, action: string): Promise<void> {
  await ensureAudit(`applied-${plan.id}-${issueId}`, plan.incidentId, actor, 'APPLIED_ISSUE',
    { issueId, action, inputHash: plan.inputHash });
}

export async function markPlanApplied(plan: RecoveryPlanRecord, actor: string): Promise<RecoveryPlanRecord> {
  const current = await getRecoveryPlan(plan.id);
  if (!current) throw new Error('Recovery plan was not found.');
  if (current.state !== 'APPLIED') {
    const result = await sql.prepare<UpdateQueryResponse>('UPDATE recovery_plans SET state = ? WHERE id = ? AND state = ?')
      .bindParams('APPLIED', plan.id, 'APPLYING').execute();
    if (result.rows.affectedRows !== 1) throw new Error('Recovery plan state changed concurrently; reload.');
  }
  await ensureAudit(`applied-${plan.id}`, plan.incidentId, actor, 'APPLIED',
    { inputHash: plan.inputHash });
  return (await getRecoveryPlan(plan.id))!;
}

/** One active Jira writer per plan. A lease expires after a killed Forge invocation. */
export async function acquireExecutionLease(planId: string, token: string, now: number): Promise<void> {
  const expiry = now + 60_000;
  const existing = await sql.prepare<{ plan_id: string }>('SELECT plan_id FROM execution_leases WHERE plan_id = ?')
    .bindParams(planId).execute();
  if (!existing.rows.length) {
    try {
      await sql.prepare<UpdateQueryResponse>('INSERT INTO execution_leases (plan_id, token, expires_at) VALUES (?, ?, ?)')
        .bindParams(planId, token, expiry).execute();
      return;
    } catch {
      throw new Error('Recovery plan is already being applied. Retry after the current action finishes.');
    }
  }
  const result = await sql.prepare<UpdateQueryResponse>('UPDATE execution_leases SET token = ?, expires_at = ? WHERE plan_id = ? AND expires_at < ?')
    .bindParams(token, expiry, planId, now).execute();
  if (result.rows.affectedRows !== 1) throw new Error('Recovery plan is already being applied. Retry after the current action finishes.');
}

export async function releaseExecutionLease(planId: string, token: string): Promise<void> {
  await sql.prepare<UpdateQueryResponse>('DELETE FROM execution_leases WHERE plan_id = ? AND token = ?')
    .bindParams(planId, token).execute();
}
