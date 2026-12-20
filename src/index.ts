import Resolver from '@forge/resolver';
import { z } from 'zod';
import { fictionalFoodFacility, fictionalInfeasibleFacility } from './domain/demo';
import { planRecovery } from './domain/planner';
import { migrateSchema } from './storage/schema';
import api, { route } from '@forge/api';
import { getFacility, listFacilities, saveFacility, validateFacility } from './storage/facilities';
import { incidentTypeSchema, issueSnapshotSchema, recoveryReceiptSchema } from './domain/incident';
import { auditIncidentExport, closeIncident, getIncident, getIncidentOutcome, listIncidentAudit, listIncidents, reportIncident } from './storage/incidents';
import { incidentReportStorage, incidentReportTitle } from './domain/report';
import { createHash, randomUUID } from 'node:crypto';
import { acquireExecutionLease, auditAppliedIssue, decideRecoveryPlan, getRecoveryPlan, listRecoveryPlans,
  markPlanApplied, markPlanApplying, releaseExecutionLease, saveRecoveryPlan } from './storage/plans';
import { decideIssueUpdate } from './domain/execution';

const resolver = new Resolver();

resolver.define('health', () => ({
  service: 'Shiftpow',
  checkedAt: new Date().toISOString(),
}));

// A deliberately isolated demonstration. It never reads or changes Jira data.
resolver.define('demoScenario', (request) => {
  const variant = z.enum(['outage', 'infeasible']).parse(request.payload?.variant);
  return variant === 'outage' ? fictionalFoodFacility() : fictionalInfeasibleFacility();
});
resolver.define('demoPlan', async (request) => {
  const strategy = z.enum(['continuity', 'deadline', 'cost']).parse(request.payload?.strategy);
  const variant = z.enum(['outage', 'infeasible']).parse(request.payload?.variant);
  return planRecovery({ ...(variant === 'outage' ? fictionalFoodFacility() : fictionalInfeasibleFacility()), strategy });
});

async function requireJiraAdmin(): Promise<void> {
  const response = await api.asUser().requestJira(route`/rest/api/3/mypermissions?permissions=ADMINISTER`);
  if (!response.ok) throw new Error(`Could not verify Jira administrator permission (${response.status}).`);
  const body = await response.json() as { permissions?: { ADMINISTER?: { havePermission?: boolean } } };
  if (body.permissions?.ADMINISTER?.havePermission !== true) throw new Error('Jira administrator permission is required.');
}

resolver.define('listFacilities', async () => {
  await requireJiraAdmin();
  // Scheduled migrations can lag a new installation. Provision before the
  // first workspace read so onboarding works immediately after installation.
  await migrateSchema();
  return listFacilities();
});

resolver.define('saveFacility', async (request) => {
  await requireJiraAdmin();
  await migrateSchema();
  const payload = request.payload as { facility?: unknown; expectedRevision?: unknown } | undefined;
  const facility = validateFacility(payload?.facility);
  const expectedRevision = z.number().int().positive().nullable().parse(payload?.expectedRevision);
  for (const key of new Set(facility.activities.map((activity) => activity.jiraIssueKey!))) {
    const response = await api.asUser().requestJira(route`/rest/api/3/issue/${key}?fields=summary,updated`);
    if (!response.ok) throw new Error(`Cannot verify mapped Jira issue ${key} (${response.status}).`);
  }
  for (const procedure of facility.operatingProcedures ?? []) {
    const response = await api.asApp().requestConfluence(route`/wiki/api/v2/pages/${procedure.pageId}`);
    if (!response.ok) throw new Error(`Cannot verify Confluence procedure page ${procedure.pageId} (${response.status}).`);
    const page = await response.json() as { id?: string; title?: string };
    if (page.id !== procedure.pageId || page.title !== procedure.title) {
      throw new Error(`Confluence procedure page ${procedure.pageId} changed. Look it up again before saving.`);
    }
  }
  return { revision: await saveFacility(facility, expectedRevision) };
});

resolver.define('lookupProcedure', async (request) => {
  await requireJiraAdmin();
  const pageId = z.string().regex(/^[1-9][0-9]{0,29}$/).parse(request.payload?.pageId);
  const response = await api.asApp().requestConfluence(route`/wiki/api/v2/pages/${pageId}`);
  if (!response.ok) throw new Error(`Cannot find Confluence page ${pageId} (${response.status}).`);
  const page = await response.json() as { id?: string; title?: string };
  if (page.id !== pageId || !page.title || page.title.length > 255) throw new Error('Confluence page metadata is invalid.');
  return { pageId, title: page.title };
});

resolver.define('lookupIssue', async (request) => {
  const key = z.string().regex(/^[A-Z][A-Z0-9_]*-[1-9][0-9]*$/).parse(request.payload?.key);
  const response = await api.asUser().requestJira(route`/rest/api/3/issue/${key}?fields=summary,status,duedate,updated`);
  if (response.status === 404) return { found: false as const };
  if (!response.ok) throw new Error(`Jira issue lookup failed (${response.status}).`);
  const body = await response.json() as { id: string; key: string; fields: { summary: string; status?: { name: string }; duedate?: string | null; updated?: string } };
  return { found: true as const, issue: {
    id: body.id, key: body.key, summary: body.fields.summary,
    status: body.fields.status?.name ?? 'Unknown', dueDate: body.fields.duedate ?? null,
    updatedAt: body.fields.updated ?? null,
  } };
});

resolver.define('planConfiguredFacility', async (request) => {
  await requireJiraAdmin();
  const id = z.string().regex(/^[a-zA-Z0-9_-]{1,80}$/).parse(request.payload?.facilityId);
  const revision = z.number().int().positive().parse(request.payload?.revision);
  const strategy = z.enum(['continuity', 'deadline', 'cost']).parse(request.payload?.strategy);
  const stored = await getFacility(id);
  if (!stored) throw new Error('Facility was not found.');
  if (stored.revision !== revision) throw new Error('Facility changed since loading; reload before planning.');
  const now = Date.now();
  if (stored.facility.resources.some((resource) => !Number.isFinite(Date.parse(resource.observedAt)) ||
      Date.parse(resource.observedAt) > now || now - Date.parse(resource.observedAt) > 4 * 60 * 60 * 1000)) {
    throw new Error('An energy snapshot is older than four hours or dated in the future. Refresh resources before planning.');
  }
  const result = await planRecovery({ facilityId: id, resources: stored.facility.resources,
    equipment: stored.facility.equipment, activities: stored.facility.activities,
    alwaysOnEquipmentIds: stored.facility.alwaysOnEquipmentIds,
    horizonSlots: 48, slotHours: 0.5, strategy });
  return { result, facilityRevision: stored.revision, calculatedAt: new Date().toISOString() };
});

async function snapshotIssue(key: string) {
  const response = await api.asUser().requestJira(route`/rest/api/3/issue/${key}?fields=status,duedate,updated`);
  if (!response.ok) throw new Error(`Cannot retrieve mapped Jira issue ${key} (${response.status}).`);
  const body = await response.json() as { id: string; key: string; fields: { updated: string; duedate?: string | null; status: { name: string } } };
  const propertyResponse = await api.asUser().requestJira(route`/rest/api/3/issue/${key}/properties/shiftpow-recovery`);
  if (propertyResponse.status !== 404 && !propertyResponse.ok) throw new Error(`Cannot inspect prior recovery on ${key} (${propertyResponse.status}).`);
  const priorRecoveryReceipt = propertyResponse.ok
    ? recoveryReceiptSchema.parse((await propertyResponse.json() as { value?: unknown }).value) : null;
  if (priorRecoveryReceipt) {
    const priorPlan = await getRecoveryPlan(priorRecoveryReceipt.planId);
    const priorIncident = await getIncident(priorRecoveryReceipt.incidentId);
    if (!priorPlan || !priorIncident) {
      throw new Error(`${key} has a recovery receipt that this deployment cannot verify. Check the original Shiftpow deployment or use a different test issue. No receipt was overwritten.`);
    }
    if (priorPlan.state !== 'APPLIED' || priorIncident?.status !== 'CLOSED' ||
        priorPlan.incidentId !== priorRecoveryReceipt.incidentId) {
      throw new Error(`Prior Shiftpow recovery on ${key} is not finished. Close it before reporting new work.`);
    }
  }
  return issueSnapshotSchema.parse({ id: body.id, key: body.key, updatedAt: body.fields.updated,
    dueDate: body.fields.duedate ?? null, status: body.fields.status.name, priorRecoveryReceipt });
}

resolver.define('checkDemoIssues', async (request) => {
  await requireJiraAdmin();
  const keys = z.array(z.string().regex(/^[A-Z][A-Z0-9_]*-[1-9][0-9]*$/)).min(1).max(3).parse(request.payload?.keys);
  const checked = await Promise.all(keys.map(snapshotIssue));
  if (new Set(checked.map(issue => issue.id)).size !== keys.length) throw new Error('Use distinct Jira issues.');
  return checked.map(issue => issue.key);
});

resolver.define('reportDisruption', async (request) => {
  await requireJiraAdmin();
  const id = z.uuid().parse(request.payload?.id);
  const facilityId = z.string().regex(/^[a-zA-Z0-9_-]{1,80}$/).parse(request.payload?.facilityId);
  const type = incidentTypeSchema.parse(request.payload?.type);
  const description = z.string().trim().min(1).max(1000).parse(request.payload?.description);
  const actor = z.string().min(1).parse(request.context.accountId);
  const stored = await getFacility(facilityId);
  if (!stored) throw new Error('Facility was not found.');
  if (request.payload?.revision !== stored.revision) throw new Error('Facility changed. Reload the saved revision before reporting.');
  const now = Date.now();
  if (stored.facility.resources.some((resource) => Date.parse(resource.observedAt) > now ||
      now - Date.parse(resource.observedAt) > 4 * 60 * 60 * 1000)) {
    throw new Error('Refresh energy snapshots before reporting a disruption.');
  }
  const issues = [];
  for (const key of new Set(stored.facility.activities.map((activity) => activity.jiraIssueKey!))) {
    issues.push(await snapshotIssue(key));
  }
  return reportIncident({ id, facilityId, reportedBy: actor, reportedAt: new Date().toISOString(),
    snapshot: { facility: stored.facility, facilityRevision: stored.revision, type, description, issues }, status: 'OPEN' });
});

resolver.define('listIncidents', async (request) => {
  await requireJiraAdmin();
  const facilityId = z.string().regex(/^[a-zA-Z0-9_-]{1,80}$/).parse(request.payload?.facilityId);
  return listIncidents(facilityId);
});

resolver.define('calculateIncidentPlan', async (request) => {
  await requireJiraAdmin();
  const id = z.uuid().parse(request.payload?.id);
  const incidentId = z.uuid().parse(request.payload?.incidentId);
  const strategy = z.enum(['continuity', 'deadline', 'cost']).parse(request.payload?.strategy);
  const actor = z.string().min(1).parse(request.context.accountId);
  const incident = await getIncident(incidentId);
  if (!incident || incident.status !== 'OPEN') throw new Error('Open incident was not found.');
  const stored = await getFacility(incident.facilityId);
  if (!stored || stored.revision !== incident.snapshot.facilityRevision) {
    throw new Error('Facility changed since this incident was reported. Report a new snapshot.');
  }
  const now = Date.now();
  if (incident.snapshot.facility.resources.some((resource) => Date.parse(resource.observedAt) > now ||
      now - Date.parse(resource.observedAt) > 4 * 60 * 60 * 1000)) {
    throw new Error('Incident energy snapshot is stale. Report a new disruption with fresh measurements.');
  }
  for (const issue of incident.snapshot.issues) {
    const response = await api.asUser().requestJira(route`/rest/api/3/issue/${issue.key}?fields=updated`);
    if (!response.ok) throw new Error(`Cannot verify Jira issue ${issue.key} (${response.status}).`);
    const current = await response.json() as { fields: { updated: string } };
    if (current.fields.updated !== issue.updatedAt) throw new Error(`Jira issue ${issue.key} changed since the incident was reported.`);
  }
  const previous = (await listRecoveryPlans(incidentId)).find((item) => item.strategy === strategy && item.result.status !== 'UNKNOWN');
  if (previous) return previous;
  const facility = incident.snapshot.facility;
  const result = await planRecovery({ facilityId: facility.id, resources: facility.resources,
    equipment: facility.equipment, activities: facility.activities,
    alwaysOnEquipmentIds: facility.alwaysOnEquipmentIds, horizonSlots: 48, slotHours: 0.5, strategy });
  const inputHash = createHash('sha256').update(JSON.stringify(incident.snapshot)).digest('hex');
  return saveRecoveryPlan({ id, incidentId, strategy, inputHash, result, state: 'DRAFT', approvedAt: null,
    approvedBy: null }, actor);
});

resolver.define('listRecoveryPlans', async (request) => {
  await requireJiraAdmin();
  const incidentId = z.uuid().parse(request.payload?.incidentId);
  return listRecoveryPlans(incidentId);
});

resolver.define('decideRecoveryPlan', async (request) => {
  await requireJiraAdmin();
  const id = z.uuid().parse(request.payload?.id);
  const decision = z.enum(['APPROVED', 'REJECTED']).parse(request.payload?.decision);
  const confirmation = z.string().parse(request.payload?.confirmation);
  if (confirmation !== `${decision} ${id}`) throw new Error('Decision requires an exact typed confirmation.');
  const actor = z.string().min(1).parse(request.context.accountId);
  const plan = await getRecoveryPlan(id);
  if (!plan) throw new Error('Recovery plan was not found.');
  if (plan.state === decision && plan.approvedBy === actor) return decideRecoveryPlan(id, actor, decision);
  if (plan.state !== 'DRAFT') throw new Error('Draft recovery plan was not found.');
  if (decision === 'APPROVED') {
    if (plan.result.status !== 'OPTIMAL') throw new Error('Only a verified feasible plan can be approved.');
    const incident = await getIncident(plan.incidentId);
    if (!incident || incident.status !== 'OPEN') throw new Error('Incident is no longer open.');
    const stored = await getFacility(incident.facilityId);
    if (!stored || stored.revision !== incident.snapshot.facilityRevision) throw new Error('Facility configuration changed since reporting.');
    const hash = createHash('sha256').update(JSON.stringify(incident.snapshot)).digest('hex');
    if (hash !== plan.inputHash) throw new Error('Recovery plan input no longer matches the incident.');
    const now = Date.now();
    if (incident.snapshot.facility.resources.some((resource) => Date.parse(resource.observedAt) > now ||
        now - Date.parse(resource.observedAt) > 4 * 60 * 60 * 1000)) throw new Error('Energy snapshot is stale.');
    for (const issue of incident.snapshot.issues) {
      const response = await api.asUser().requestJira(route`/rest/api/3/issue/${issue.key}?fields=updated`);
      if (!response.ok) throw new Error(`Cannot verify Jira issue ${issue.key} (${response.status}).`);
      const body = await response.json() as { fields: { updated: string } };
      if (body.fields.updated !== issue.updatedAt) throw new Error(`Jira issue ${issue.key} changed since reporting.`);
    }
  }
  return decideRecoveryPlan(id, actor, decision);
});

resolver.define('applyRecoveryPlan', async (request) => {
  await requireJiraAdmin();
  const id = z.uuid().parse(request.payload?.id);
  if (request.payload?.confirmation !== `APPLY ${id}`) throw new Error('Applying a plan requires exact typed confirmation.');
  const actor = z.string().min(1).parse(request.context.accountId);
  const plan = await getRecoveryPlan(id);
  if (!plan || !['APPROVED', 'APPLYING', 'APPLIED'].includes(plan.state) || plan.result.status !== 'OPTIMAL') {
    throw new Error('An approved feasible plan is required.');
  }
  const verifiedPlan = plan;
  if (plan.state === 'APPLIED') return plan;
  const leaseToken = randomUUID();
  await acquireExecutionLease(id, leaseToken, Date.now());
  try {
  const incident = await getIncident(plan.incidentId);
  if (!incident || incident.status !== 'OPEN') throw new Error('Incident is no longer open.');
  const facility = await getFacility(incident.facilityId);
  if (!facility || facility.revision !== incident.snapshot.facilityRevision) throw new Error('Facility configuration changed.');
  if (createHash('sha256').update(JSON.stringify(incident.snapshot)).digest('hex') !== plan.inputHash) {
    throw new Error('Plan input hash differs from the incident snapshot.');
  }
  const now = Date.now();
  if (incident.snapshot.facility.resources.some((resource) => Date.parse(resource.observedAt) > now ||
      now - Date.parse(resource.observedAt) > 4 * 60 * 60 * 1000)) throw new Error('Energy snapshot is stale.');

  const actions = incident.snapshot.issues.map((issue) => {
    const activity = incident.snapshot.facility.activities.find((item) => item.jiraIssueKey === issue.key);
    if (!activity) throw new Error(`No activity mapping exists for ${issue.key}.`);
    const scheduled = plan.result.status === 'OPTIMAL'
      ? plan.result.activities.find((item) => item.activityId === activity.id) : undefined;
    return { issue, action: scheduled ? 'PLANNED' : 'DEFERRED',
      startSlot: scheduled?.startSlot ?? null, endSlot: scheduled?.endSlot ?? null };
  });

  async function inspect(item: typeof actions[number]) {
    const issue = item.issue;
    const issueResponse = await api.asUser().requestJira(route`/rest/api/3/issue/${issue.key}?fields=updated,labels`);
    if (!issueResponse.ok) throw new Error(`Cannot read Jira issue ${issue.key} (${issueResponse.status}).`);
    const current = await issueResponse.json() as { fields: { updated: string; labels?: string[] } };
    const propertyResponse = await api.asUser().requestJira(route`/rest/api/3/issue/${issue.key}/properties/shiftpow-recovery`);
    if (propertyResponse.status !== 404 && !propertyResponse.ok) {
      throw new Error(`Cannot read Shiftpow property on ${issue.key} (${propertyResponse.status}).`);
    }
    const property = propertyResponse.ok
      ? recoveryReceiptSchema.parse((await propertyResponse.json() as { value?: unknown }).value) : null;
    return decideIssueUpdate({ baselineUpdated: issue.updatedAt, currentUpdated: current.fields.updated,
      labels: current.fields.labels ?? [], property, baselineReceipt: issue.priorRecoveryReceipt ?? null,
      planId: verifiedPlan.id, inputHash: verifiedPlan.inputHash,
      action: item.action as 'PLANNED' | 'DEFERRED', startSlot: item.startSlot,
      endSlot: item.endSlot, slotHours: 0.5 });
  }

  for (const item of actions) await inspect(item); // preflight all issues before the first write
  await markPlanApplying(id);
  let changedIssues = 0;
  for (const item of actions) {
    const current = await inspect(item);
    if (current.writeProperty || current.addLabel || current.removeLabel) {
      if (changedIssues >= 3) return (await getRecoveryPlan(id))!;
      changedIssues++;
    }
    if (current.writeProperty) {
      const response = await api.asUser().requestJira(route`/rest/api/3/issue/${item.issue.key}/properties/shiftpow-recovery`, {
        method: 'PUT', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ planId: plan.id, incidentId: incident.id, inputHash: plan.inputHash,
          action: item.action, startSlot: item.startSlot, endSlot: item.endSlot, slotHours: 0.5 }),
      });
      if (!response.ok) throw new Error(`Could not write recovery receipt to ${item.issue.key} (${response.status}). Retry after review.`);
    }
    if (current.addLabel || current.removeLabel) {
      const labelUpdates = [
        ...(current.removeLabel ? [{ remove: current.removeLabel }] : []),
        ...(current.addLabel ? [{ add: current.label }] : []),
      ];
      const response = await api.asUser().requestJira(route`/rest/api/3/issue/${item.issue.key}`, {
        method: 'PUT', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ update: { labels: labelUpdates } }),
      });
      if (!response.ok) throw new Error(`Could not label Jira issue ${item.issue.key} (${response.status}). Retry to finish the plan.`);
    }
    await auditAppliedIssue(plan, actor, item.issue.id, item.action);
  }
  return markPlanApplied(plan, actor);
  } finally {
    await releaseExecutionLease(id, leaseToken);
  }
});

resolver.define('closeIncident', async (request) => {
  await requireJiraAdmin();
  const id = z.uuid().parse(request.payload?.id);
  const actor = z.string().min(1).parse(request.context.accountId);
  const outcome = z.object({ resolution: z.enum(['RECOVERED', 'ESCALATED']),
    actualCost: z.number().finite().nonnegative().nullable(),
    actualHours: z.number().finite().nonnegative().nullable(),
    lessons: z.string().trim().max(2000) }).parse(request.payload?.outcome);
  const incident = await getIncident(id);
  if (!incident) throw new Error('Incident was not found.');
  if (outcome.resolution === 'RECOVERED') {
    const plans = await listRecoveryPlans(id);
    if (!plans.some((plan) => plan.state === 'APPLIED')) throw new Error('Recovered outcome requires an applied plan.');
  }
  return closeIncident(id, actor, outcome);
});

resolver.define('listIncidentAudit', async (request) => {
  await requireJiraAdmin();
  const id = z.uuid().parse(request.payload?.id);
  if (!(await getIncident(id))) throw new Error('Incident was not found.');
  return listIncidentAudit(id);
});

resolver.define('exportIncidentToConfluence', async (request) => {
  await requireJiraAdmin();
  const id = z.uuid().parse(request.payload?.id);
  const spaceKey = z.string().regex(/^[A-Za-z][A-Za-z0-9_-]{0,49}$/).parse(request.payload?.spaceKey);
  if (request.payload?.confirmation !== `EXPORT ${id}`) throw new Error('Export requires an exact typed confirmation.');
  const actor = z.string().min(1).parse(request.context.accountId);
  const incident = await getIncident(id);
  if (!incident || incident.status !== 'CLOSED') throw new Error('Close the incident before exporting a report.');
  const outcome = await getIncidentOutcome(id);
  if (!outcome) throw new Error('The incident has no recorded outcome.');
  // Forge SQL's installation-scoped lease serializes page lookup and creation.
  // The key is distinct from plan IDs, and a killed invocation releases it after 60 seconds.
  const leaseId = `confluence-${createHash('sha256').update(`${id}\0${spaceKey}`).digest('hex')}`;
  const token = randomUUID();
  try {
    await acquireExecutionLease(leaseId, token, Date.now());
  } catch (error) {
    if (error instanceof Error && error.message.startsWith('Recovery plan is already being applied.')) {
      throw new Error('An export of this incident to this Confluence space is already in progress. Retry shortly.');
    }
    throw error;
  }
  try {
  const spaceResponse = await api.asApp().requestConfluence(route`/wiki/api/v2/spaces?keys=${spaceKey}&limit=1`);
  if (!spaceResponse.ok) throw new Error(`Cannot access Confluence space ${spaceKey} (${spaceResponse.status}).`);
  const spaces = await spaceResponse.json() as { results?: { id: string; key: string }[] };
  const space = spaces.results?.find((item) => item.key === spaceKey);
  if (!space) throw new Error(`Confluence space ${spaceKey} was not found or is not accessible.`);
  const title = incidentReportTitle(incident);
  const search = await api.asApp().requestConfluence(route`/wiki/api/v2/pages?space-id=${space.id}&title=${title}&body-format=storage&limit=2`);
  if (!search.ok) throw new Error(`Cannot check for an existing Confluence report (${search.status}).`);
  const existing = await search.json() as { results?: { id: string; title: string; body?: { storage?: { value?: string } } }[] };
  const match = existing.results?.find((page) => page.title === title);
  if (match) {
    if (!match.body?.storage?.value?.includes(id)) throw new Error('A Confluence page with this title already exists but does not match this incident.');
    await auditIncidentExport(id, actor, spaceKey, match.id);
    return { pageId: match.id, existing: true, spaceKey };
  }
  const body = incidentReportStorage(incident, outcome, await listRecoveryPlans(id));
  const created = await api.asApp().requestConfluence(route`/wiki/api/v2/pages`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ spaceId: space.id, status: 'current', title,
      body: { value: body, representation: 'storage' } }),
  });
  if (!created.ok) throw new Error(`Confluence could not create the incident report (${created.status}).`);
  const page = await created.json() as { id: string };
  await auditIncidentExport(id, actor, spaceKey, page.id);
  return { pageId: page.id, existing: false, spaceKey };
  } finally {
    await releaseExecutionLease(leaseId, token);
  }
});

export const handler = resolver.getDefinitions();
export const migrate = async () => {
  const changes = await migrateSchema();
  console.info('Shiftpow SQL migration completed', { applied: changes.length });
};
