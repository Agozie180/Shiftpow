import { workContext } from './workContext';
import api, { route } from '@forge/api';
import { z } from 'zod';
import { getFacility, listFacilities } from './storage/facilities';
import { getIncident, listIncidents } from './storage/incidents';
import { listRecoveryPlans } from './storage/plans';
import { usableEnergyKWh } from './domain/energy';
import { planRecovery } from './domain/planner';

async function requireAdministrator(): Promise<void> {
  const response = await api.asUser().requestJira(route`/rest/api/3/mypermissions?permissions=ADMINISTER`);
  if (!response.ok) throw new Error(`Could not verify Jira administrator permission (${response.status}).`);
  const body = await response.json() as { permissions?: { ADMINISTER?: { havePermission?: boolean } } };
  if (body.permissions?.ADMINISTER?.havePermission !== true) throw new Error('Jira administrator permission is required.');
}

const facilityIdSchema = z.string().regex(/^[a-zA-Z0-9_-]{1,80}$/);

/** Read-only Rovo actions. No action can approve a plan or write to Jira. */
export async function listFacilitySummaries(): Promise<unknown> {
  await requireAdministrator();
  return (await listFacilities()).map(({ facility, revision }) => ({
    id: facility.id, name: facility.name, currency: facility.currency, revision,
    resourceCount: facility.resources.length, mappedJiraIssueCount: facility.activities.length,
  }));
}

export async function readEnergy(payload: unknown): Promise<unknown> {
  await requireAdministrator();
  const { facilityId } = z.object({ facilityId: facilityIdSchema }).parse(payload);
  const stored = await getFacility(facilityId);
  if (!stored) throw new Error('Facility was not found.');
  const now = Date.now();
  return { facilityId, facilityName: stored.facility.name, revision: stored.revision,
    source: 'Shiftpow manually entered resource observations',
    resources: stored.facility.resources.map((resource) => ({
      id: resource.id, name: resource.name, kind: resource.kind, available: resource.available,
      capacityKW: resource.capacityKW, usableEnergyKWh: usableEnergyKWh(resource),
      fuelQuantity: resource.fuelQuantity ?? null, fuelUnit: resource.fuelUnit ?? null,
      batteryReserveKWh: resource.batteryReserveKWh ?? null, costPerKWh: resource.costPerKWh,
      circuitIds: resource.circuitIds, observedAt: resource.observedAt,
      observationFresh: Number.isFinite(Date.parse(resource.observedAt)) &&
        Date.parse(resource.observedAt) <= now && now - Date.parse(resource.observedAt) <= 4 * 60 * 60 * 1000,
    })),
  };
}

export async function readIncidentHistory(payload: unknown): Promise<unknown> {
  await requireAdministrator();
  const { facilityId } = z.object({ facilityId: facilityIdSchema }).parse(payload);
  const stored = await getFacility(facilityId);
  if (!stored) throw new Error('Facility was not found.');
  return (await listIncidents(facilityId)).map((incident) => ({
    id: incident.id, type: incident.snapshot.type, description: incident.snapshot.description,
    reportedAt: incident.reportedAt, status: incident.status,
    mappedJiraIssueKeys: incident.snapshot.issues.map((issue) => issue.key),
  }));
}

export async function checkBlockers(payload: unknown) {
  await requireAdministrator();
  return workContext(payload);
}

export async function readRecoveryOptions(payload: unknown): Promise<unknown> {
  await requireAdministrator();
  const { incidentId } = z.object({ incidentId: z.uuid() }).parse(payload);
  const incident = await getIncident(incidentId);
  if (!incident) throw new Error('Incident was not found.');
  const plans = await listRecoveryPlans(incidentId);
  const baseline = plans.find(plan => plan.strategy === 'cost' && plan.result.status === 'OPTIMAL'
    && plan.state !== 'REJECTED' && plan.state !== 'FAILED');
  const minimum = baseline?.result.status === 'OPTIMAL' ? baseline.result.cost : undefined;
  return { incidentId, facilityId: incident.facilityId, incidentStatus: incident.status,
    incidentProcedureReferences: incident.snapshot.facility.operatingProcedures ?? [],
    source: 'Persisted deterministic Shiftpow solver results',
    options: plans.map((plan) => {
      const result = plan.result;
      return { id: plan.id, strategy: plan.strategy, state: plan.state,
      solverStatus: result.status,
      ...(result.status === 'OPTIMAL'
        ? { ...(minimum === undefined ? {} : { baselinePlanId: baseline?.id,
            extraCostVsMandatory: Math.round((result.cost - minimum) * 100) / 100 }),
          estimatedEnergyCost: result.cost, currency: incident.snapshot.facility.currency,
          scheduledWork: result.activities.map(planned => {
              const item = incident.snapshot.facility.activities.find(entry => entry.id === planned.activityId);
              return { jiraIssueKey: item?.jiraIssueKey, order: item?.customerOrder,
                startHour: planned.startSlot / 2, finishHour: planned.endSlot / 2 };
            }),
          deferredJiraIssueKeys: incident.snapshot.facility.activities
            .filter((activity) => !result.activities.some((planned) => planned.activityId === activity.id))
            .map((activity) => activity.jiraIssueKey) }
        : { reason: result.reason }),
      };
    }),
  };
}

export async function simulateSolarReduction(payload: unknown): Promise<unknown> {
  await requireAdministrator();
  const { facilityId, reductionPercent, strategy } = z.object({
    facilityId: facilityIdSchema,
    reductionPercent: z.number().finite().min(0).max(100),
    strategy: z.enum(['continuity', 'deadline', 'cost']),
  }).parse(payload);
  const stored = await getFacility(facilityId);
  if (!stored) throw new Error('Facility was not found.');
  const now = Date.now();
  if (stored.facility.resources.some((resource) => !Number.isFinite(Date.parse(resource.observedAt)) ||
      Date.parse(resource.observedAt) > now || now - Date.parse(resource.observedAt) > 4 * 60 * 60 * 1000)) {
    throw new Error('Manual energy observations are stale or future-dated. Refresh them before simulating.');
  }
  const factor = 1 - reductionPercent / 100;
  const resources = stored.facility.resources.map((resource) => resource.kind === 'solar'
    ? { ...resource, capacityKW: resource.capacityKW * factor,
      availableEnergyKWh: resource.availableEnergyKWh * factor,
      capacityBySlotKW: resource.capacityBySlotKW?.map((powerKW) => powerKW * factor) }
    : resource);
  const result = await planRecovery({ facilityId, resources, equipment: stored.facility.equipment,
    activities: stored.facility.activities, alwaysOnEquipmentIds: stored.facility.alwaysOnEquipmentIds,
    horizonSlots: 48, slotHours: 0.5, strategy });
  return { facilityId, facilityRevision: stored.revision, reductionPercent, strategy,
    source: 'Read-only deterministic simulation from manually entered Shiftpow observations',
    calculatedAt: new Date().toISOString(), solverStatus: result.status,
    ...(result.status === 'OPTIMAL'
      ? { estimatedEnergyCost: result.cost, currency: stored.facility.currency,
        scheduledWork: result.activities.map(planned => {
          const item = stored.facility.activities.find(entry => entry.id === planned.activityId);
          return { jiraIssueKey: item?.jiraIssueKey, order: item?.customerOrder,
            startHour: planned.startSlot / 2, finishHour: planned.endSlot / 2 };
        }),
        deferredJiraIssueKeys: stored.facility.activities
          .filter((activity) => !result.activities.some((planned) => planned.activityId === activity.id))
          .map((activity) => activity.jiraIssueKey),
        sourceAllocations: result.allocations }
      : { reason: result.reason }),
  };
}
