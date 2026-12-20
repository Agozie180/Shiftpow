import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createHash } from 'node:crypto';
import { fictionalFoodFacility } from './domain/demo';

const state = vi.hoisted(() => ({
  plan: null as null | Record<string, unknown>,
  incident: null as null | Record<string, unknown>,
  facility: null as null | Record<string, unknown>,
  property: null as null | Record<string, unknown>,
  labels: [] as string[],
  failNextLabelWrite: false,
  propertyWrites: 0,
  labelWrites: 0,
  auditWrites: 0,
  leaseAcquires: 0,
  leaseReleases: 0,
  leaseIds: new Set<string>(),
  isAdmin: true,
  confluencePage: null as null | { id: string; title: string; body: { storage: { value: string } } },
  confluenceWrites: 0,
  exportAudits: 0,
  exportPostGate: null as Promise<void> | null,
}));

vi.mock('@forge/resolver', () => ({ default: class {
  private definitions: Record<string, (request: unknown) => unknown> = {};
  define(name: string, fn: (request: unknown) => unknown) { this.definitions[name] = fn; }
  getDefinitions() { return this.definitions; }
} }));
vi.mock('@forge/api', () => ({
  route: (parts: TemplateStringsArray, ...values: string[]) =>
    parts.reduce((path, part, index) => path + part + (values[index] ?? ''), ''),
  default: { asApp: () => ({ requestConfluence: async (path: string, options?: { method?: string; body?: string }) => {
    const response = (status: number, body: unknown = {}) => ({ ok: status >= 200 && status < 300,
      status, json: async () => body });
    if (path.includes('/spaces?')) return response(200, { results: [{ id: 'space-1', key: 'ITS' }] });
    if (options?.method === 'POST') {
      state.confluenceWrites++;
      if (state.exportPostGate) await state.exportPostGate;
      const input = JSON.parse(options.body!) as { title: string; body: { value: string } };
      state.confluencePage = { id: 'page-1', title: input.title,
        body: { storage: { value: input.body.value } } };
      return response(200, { id: 'page-1' });
    }
    return response(200, { results: state.confluencePage ? [state.confluencePage] : [] });
  } }), asUser: () => ({ requestJira: async (path: string, options?: { method?: string; body?: string }) => {
    const response = (status: number, body: unknown = {}) => ({ ok: status >= 200 && status < 300,
      status, json: async () => body });
    if (path.includes('/mypermissions')) return response(200, { permissions: { ADMINISTER: { havePermission: state.isAdmin } } });
    if (path.endsWith('/properties/shiftpow-recovery')) {
      if (options?.method === 'PUT') { state.property = JSON.parse(options.body!); state.propertyWrites++; return response(204); }
      return state.property ? response(200, { value: state.property }) : response(404);
    }
    if (options?.method === 'PUT') {
      state.labelWrites++;
      if (state.failNextLabelWrite) { state.failNextLabelWrite = false; return response(500); }
      const updates = (JSON.parse(options.body!) as { update: { labels: { add?: string; remove?: string }[] } }).update.labels;
      for (const update of updates) {
        if (update.remove) state.labels = state.labels.filter((label) => label !== update.remove);
        if (update.add && !state.labels.includes(update.add)) state.labels.push(update.add);
      }
      return response(204);
    }
    return response(200, { id: 'issue-1', key: 'SPOW-1', fields: { status: { name: 'To Do' }, updated: 'baseline', labels: state.labels } });
  } }) },
}));
vi.mock('./storage/schema', () => ({ migrateSchema: async () => [] }));
vi.mock('./storage/facilities', async () => {
  const { z } = await import('zod');
  return { facilitySchema: z.any(), getFacility: async () => state.facility };
});
vi.mock('./storage/incidents', () => ({ getIncident: async () => state.incident,
  getIncidentOutcome: async () => ({ resolution: 'ESCALATED', actualCost: null, actualHours: null, lessons: 'Fictional QA' }),
  auditIncidentExport: async () => { state.exportAudits++; } }));
vi.mock('./storage/plans', () => ({
  getRecoveryPlan: async () => state.plan,
  listRecoveryPlans: async () => state.plan ? [state.plan] : [],
  acquireExecutionLease: async (id: string) => {
    if (state.leaseIds.has(id)) throw new Error('Recovery plan is already being applied. Retry after the current action finishes.');
    state.leaseIds.add(id); state.leaseAcquires++;
  },
  releaseExecutionLease: async (id: string) => { state.leaseIds.delete(id); state.leaseReleases++; },
  markPlanApplying: async () => { state.plan!.state = 'APPLYING'; return state.plan; },
  markPlanApplied: async () => { state.plan!.state = 'APPLIED'; return state.plan; },
  auditAppliedIssue: async () => { state.auditWrites++; },
}));

import { handler } from './index';
const apply = (handler as unknown as Record<string, (request: unknown) => Promise<unknown>>).applyRecoveryPlan;
const incidentId = '589ecc52-4091-4691-8abb-b7cc38925664';
const planId = '866a34ec-fc96-42cf-8119-da407bd06f12';

beforeEach(() => {
  const example = fictionalFoodFacility();
  example.resources.forEach((resource) => { resource.observedAt = new Date(Date.now() - 60_000).toISOString(); });
  const facility = { id: example.facilityId, name: 'Fictional test', currency: 'NGN',
    resources: example.resources, equipment: example.equipment,
    activities: [{ ...example.activities[0], jiraIssueKey: 'SPOW-1' }],
    alwaysOnEquipmentIds: example.alwaysOnEquipmentIds };
  const snapshot = { facility, facilityRevision: 1, type: 'grid_outage', description: 'Fictional test',
    issues: [{ id: 'issue-1', key: 'SPOW-1', updatedAt: 'baseline', dueDate: null, status: 'To Do',
      priorRecoveryReceipt: null }] };
  state.facility = { facility, revision: 1 };
  state.incident = { id: incidentId, facilityId: facility.id, status: 'OPEN', snapshot };
  state.plan = { id: planId, incidentId, strategy: 'continuity', state: 'APPROVED',
    inputHash: createHash('sha256').update(JSON.stringify(snapshot)).digest('hex'),
    result: { status: 'OPTIMAL', activities: [{ activityId: example.activities[0].id, startSlot: 2, endSlot: 4 }],
      allocations: [], cost: 0 } };
  state.property = null; state.labels = []; state.failNextLabelWrite = false;
  state.propertyWrites = 0; state.labelWrites = 0; state.auditWrites = 0;
  state.leaseAcquires = 0; state.leaseReleases = 0; state.leaseIds.clear();
  state.isAdmin = true;
  state.confluencePage = null; state.confluenceWrites = 0; state.exportAudits = 0; state.exportPostGate = null;
});

describe('Confluence export resolver', () => {
  it('requires closure and exact confirmation before creating a page', async () => {
    const exportReport = (handler as unknown as Record<string, (request: unknown) => Promise<unknown>>).exportIncidentToConfluence;
    const payload = { id: incidentId, spaceKey: 'ITS', confirmation: `EXPORT ${incidentId}` };
    await expect(exportReport({ payload, context: { accountId: 'test-manager' } })).rejects.toThrow(/Close the incident/);
    expect(state.confluenceWrites).toBe(0);
    state.incident!.status = 'CLOSED';
    await expect(exportReport({ payload: { ...payload, confirmation: '' }, context: { accountId: 'test-manager' } })).rejects.toThrow(/exact typed confirmation/);
    expect(state.confluenceWrites).toBe(0);
  });
  it('creates one report and finds it on a confirmed retry', async () => {
    const exportReport = (handler as unknown as Record<string, (request: unknown) => Promise<unknown>>).exportIncidentToConfluence;
    state.incident!.status = 'CLOSED';
    const request = { payload: { id: incidentId, spaceKey: 'ITS', confirmation: `EXPORT ${incidentId}` },
      context: { accountId: 'test-manager' } };
    await expect(exportReport(request)).resolves.toMatchObject({ pageId: 'page-1', existing: false });
    await expect(exportReport(request)).resolves.toMatchObject({ pageId: 'page-1', existing: true });
    expect(state.confluenceWrites).toBe(1);
    expect(state.exportAudits).toBe(2);
    expect(state.leaseAcquires).toBe(2);
    expect(state.leaseReleases).toBe(2);
  });
  it('allows only one concurrent export for the same incident and space', async () => {
    const exportReport = (handler as unknown as Record<string, (request: unknown) => Promise<unknown>>).exportIncidentToConfluence;
    state.incident!.status = 'CLOSED';
    let releasePost!: () => void;
    state.exportPostGate = new Promise<void>((resolve) => { releasePost = resolve; });
    const request = { payload: { id: incidentId, spaceKey: 'ITS', confirmation: `EXPORT ${incidentId}` },
      context: { accountId: 'test-manager' } };
    const first = exportReport(request);
    await vi.waitFor(() => expect(state.confluenceWrites).toBe(1));
    await expect(exportReport(request)).rejects.toThrow(/export of this incident.*already in progress/);
    releasePost();
    await expect(first).resolves.toMatchObject({ pageId: 'page-1', existing: false });
    expect(state.confluenceWrites).toBe(1);
    expect(state.leaseReleases).toBe(1);
  });
});

describe('Forge APPLY resolver with a simulated partial Jira failure', () => {
  it('keeps the durable receipt and finishes the label on a confirmed retry', async () => {
    state.failNextLabelWrite = true;
    const request = { payload: { id: planId, confirmation: `APPLY ${planId}` },
      context: { accountId: 'test-manager' } };
    await expect(apply(request)).rejects.toThrow(/Could not label Jira issue/);
    expect(state.plan?.state).toBe('APPLYING');
    expect(state.propertyWrites).toBe(1);
    expect(state.labels).toEqual([]);
    expect(state.auditWrites).toBe(0);
    expect(state.leaseReleases).toBe(1);

    await apply(request);
    expect(state.plan?.state).toBe('APPLIED');
    expect(state.propertyWrites).toBe(1);
    expect(state.labels).toEqual(['shiftpow-planned']);
    expect(state.auditWrites).toBe(1);
    expect(state.leaseAcquires).toBe(2);
    expect(state.leaseReleases).toBe(2);
  });
  it('makes no Jira writes for a user without administrator permission', async () => {
    state.isAdmin = false;
    await expect(apply({ payload: { id: planId, confirmation: `APPLY ${planId}` },
      context: { accountId: 'unauthorized-user' } })).rejects.toThrow(/administrator permission/);
    expect(state.propertyWrites).toBe(0);
    expect(state.labelWrites).toBe(0);
    expect(state.leaseAcquires).toBe(0);
  });
  it('makes no Jira writes for stale energy observations', async () => {
    const facility = state.facility!.facility as { resources: { observedAt: string }[] };
    facility.resources[0].observedAt = new Date(Date.now() - 5 * 60 * 60 * 1000).toISOString();
    state.plan!.inputHash = createHash('sha256').update(JSON.stringify(state.incident!.snapshot)).digest('hex');
    await expect(apply({ payload: { id: planId, confirmation: `APPLY ${planId}` },
      context: { accountId: 'test-manager' } })).rejects.toThrow(/snapshot is stale/);
    expect(state.propertyWrites).toBe(0);
    expect(state.labelWrites).toBe(0);
    expect(state.leaseReleases).toBe(1);
  });
});

describe('demo issue preflight', () => {
  const actions = handler as unknown as Record<string, (request: unknown) => Promise<unknown>>;
  const check = (keys = ['SPOW-1']) => actions.checkDemoIssues({ payload: { keys } });
  const receipt = { planId, incidentId, inputHash: 'hash', action: 'DEFERRED', startSlot: null, endSlot: null, slotHours: 0.5 };

  it('accepts fresh issues and detects aliases for the same issue', async () => {
    await expect(check()).resolves.toEqual(['SPOW-1']);
    await expect(check(['SPOW-1', 'OLD-1'])).rejects.toThrow(/distinct/);
  });
  it('protects foreign receipts and unfinished work without writing to Jira', async () => {
    state.property = receipt;
    await expect(check()).rejects.toThrow(/not finished/);
    state.plan = null;
    await expect(check()).rejects.toThrow(/cannot verify/);
    expect(state.propertyWrites + state.labelWrites).toBe(0);
  });
  it('allows completed local work to be reused', async () => {
    state.property = receipt;
    state.plan!.state = 'APPLIED';
    state.incident!.status = 'CLOSED';
    await expect(check()).resolves.toEqual(['SPOW-1']);
  });
  it('refuses non-admin checks', async () => {
    state.isAdmin = false;
    await expect(check()).rejects.toThrow(/administrator/);
  });
  it('rejects reporting against a superseded revision', async () => {
    await expect(actions.reportDisruption({ context: { accountId: 'tester' }, payload: {
      id: incidentId, facilityId: 'fictional-nigerian-food', revision: 2, type: 'grid_outage', description: 'Test',
    } })).rejects.toThrow(/Facility changed/);
  });
});
