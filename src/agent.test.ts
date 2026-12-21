import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fictionalFoodFacility } from './domain/demo';

const state = vi.hoisted(() => ({ admin: true, facility: null as Record<string, unknown> | null,
  incident: null as Record<string, unknown> | null, plans: [] as Record<string, unknown>[],
  plannerInput: null as Record<string, unknown> | null }));

vi.mock('@forge/api', () => ({
  route: (parts: TemplateStringsArray) => parts.join(''),
  default: { asUser: () => ({ requestJira: async () => ({ ok: true, status: 200,
    json: async () => ({ permissions: { ADMINISTER: { havePermission: state.admin } } }) }) }) },
}));
vi.mock('./storage/facilities', () => ({
  getFacility: async () => state.facility,
  listFacilities: async () => state.facility ? [state.facility] : [],
}));
vi.mock('./storage/incidents', () => ({
  getIncident: async () => state.incident,
  listIncidents: async () => state.incident ? [state.incident] : [],
}));
vi.mock('./storage/plans', () => ({ listRecoveryPlans: async () => state.plans }));
vi.mock('./domain/planner', () => ({ planRecovery: async (input: Record<string, unknown>) => {
  state.plannerInput = input;
  return { status: 'INFEASIBLE', reason: 'Mandatory load cannot be supplied.' };
} }));

import { checkBlockers, listFacilitySummaries, readEnergy, readIncidentHistory, readRecoveryOptions, simulateSolarReduction } from './agent';

beforeEach(() => {
  const demo = fictionalFoodFacility();
  state.admin = true;
  state.facility = { facility: { id: demo.facilityId, name: 'Fictional Nigeria facility', currency: 'NGN',
    resources: demo.resources, activities: demo.activities }, revision: 3 };
  state.incident = { id: '589ecc52-4091-4691-8abb-b7cc38925664', facilityId: demo.facilityId,
    status: 'CLOSED', reportedAt: '2026-12-19T08:00:00Z', snapshot: { type: 'grid_outage',
      description: 'Fictional outage', issues: [{ key: 'SPOW-1' }],
      facility: { currency: 'NGN', activities: demo.activities } } };
  state.plans = [{ id: 'plan-1', strategy: 'cost', state: 'DRAFT',
    result: { status: 'OPTIMAL', cost: 15050, activities: [], allocations: [] } }];
  state.plannerInput = null;
});

describe('read-only Shiftpow Rovo actions', () => {
  it('requires Jira administrator permission before disclosing facility data', async () => {
    state.admin = false;
    await expect(listFacilitySummaries()).rejects.toThrow(/administrator permission/);
    await expect(readEnergy({ facilityId: 'fictional-nigerian-food' })).rejects.toThrow(/administrator permission/);
  });
  it('returns manual energy data with explicit units and freshness', async () => {
    const facilities = await listFacilitySummaries() as { id: string }[];
    const result = await readEnergy({ facilityId: facilities[0].id }) as {
      source: string; resources: { capacityKW: number; usableEnergyKWh: number; observationFresh: boolean }[] };
    expect(result.source).toContain('manually entered');
    expect(result.resources.some((resource) => resource.capacityKW > 0 && resource.usableEnergyKWh > 0)).toBe(true);
    expect(result.resources.every((resource) => resource.observationFresh === false)).toBe(true);
  });
  it('returns actual stored incident and solver results without approving them', async () => {
    const incidents = await readIncidentHistory({ facilityId: 'fictional-nigerian-food' }) as { id: string }[];
    const result = await readRecoveryOptions({ incidentId: incidents[0].id }) as {
      source: string; options: { state: string; solverStatus: string; estimatedEnergyCost: number }[] };
    expect(result.source).toContain('Persisted deterministic');
    expect(result.options).toMatchObject([{ state: 'DRAFT', solverStatus: 'OPTIMAL', estimatedEnergyCost: 15050 }]);
    expect(state.plans[0].state).toBe('DRAFT');
  });
  it('refuses a simulation based on stale manual observations', async () => {
    await expect(simulateSolarReduction({ facilityId: 'fictional-nigerian-food',
      reductionPercent: 50, strategy: 'continuity' })).rejects.toThrow(/stale/);
    expect(state.plannerInput).toBeNull();
  });
  it('reduces actual configured solar kW and kWh before calling the deterministic planner', async () => {
    const stored = state.facility as { facility: { resources: { kind: string; observedAt: string;
      capacityKW: number; availableEnergyKWh: number }[] } };
    stored.facility.resources.forEach((resource) => { resource.observedAt = new Date().toISOString(); });
    const original = stored.facility.resources.find((resource) => resource.kind === 'solar')!;
    const result = await simulateSolarReduction({ facilityId: 'fictional-nigerian-food',
      reductionPercent: 50, strategy: 'continuity' }) as { solverStatus: string; reason: string };
    const input = state.plannerInput as { resources: { kind: string; capacityKW: number; availableEnergyKWh: number }[] };
    const reduced = input.resources.find((resource) => resource.kind === 'solar')!;
    expect(reduced.capacityKW).toBe(original.capacityKW / 2);
    expect(reduced.availableEnergyKWh).toBe(original.availableEnergyKWh / 2);
    expect(result).toMatchObject({ solverStatus: 'INFEASIBLE', reason: 'Mandatory load cannot be supplied.' });
    expect(original.capacityKW).toBeGreaterThan(reduced.capacityKW);
  });
});

it('identifies scheduled work by Jira key and order with relative hours', async () => {
  const activity = { id: 'internal', jiraIssueKey: 'DEMO-4', customerOrder: 'Order A' };
  state.incident!.snapshot = { facility: { currency: 'NGN', activities: [activity] } };
  state.plans = [{ result: { status: 'OPTIMAL', cost: 250,
    activities: [{ activityId: 'internal', startSlot: 2, endSlot: 4 }] } }];
  expect(await readRecoveryOptions({ incidentId: state.incident!.id })).toMatchObject({
    options: [{ scheduledWork: [{ jiraIssueKey: 'DEMO-4', order: 'Order A', startHour: 1, finishHour: 2 }] }],
  });
});

it('computes the incremental estimate only with a usable mandatory plan', async () => {
  state.plans.push({ id: 'second', strategy: 'continuity', state: 'DRAFT',
    result: { status: 'OPTIMAL', cost: 18830, activities: [] } });
  const read = () => readRecoveryOptions({ incidentId: state.incident!.id });
  expect(await read()).toMatchObject({ options: [{ extraCostVsMandatory: 0 },
    { baselinePlanId: 'plan-1', extraCostVsMandatory: 3780 }] });
  state.plans[0].state = 'REJECTED';
  expect(JSON.stringify(await read())).not.toContain('extraCostVsMandatory');
});

it('checks administrator permission before a Rovo or MCP blocker request', async () => {
  state.admin = false;
  await expect(checkBlockers({ key: 'SPOW-6' })).rejects.toThrow(/administrator/);
});
