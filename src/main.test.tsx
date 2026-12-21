// @vitest-environment jsdom
import { demoSetup } from './domain/demoSetup';
import { act } from 'react';
import { beforeAll, expect, it, vi } from 'vitest';
import { fictionalFoodFacility, fictionalInfeasibleFacility } from './domain/demo';

const bridge = vi.hoisted(() => vi.fn());
vi.mock('@forge/bridge', () => ({
  invoke: bridge,
  view: { getContext: async () => ({ environmentType: 'DEVELOPMENT', environmentId: 'abcdefgh-1234' }) },
}));

const query = (selector: string) => document.querySelector<HTMLElement>(selector)!;
const change = (selector: string, value: string) => act(async () => {
  const input = query(selector) as HTMLSelectElement;
  input.value = value;
  input.dispatchEvent(new Event('change', { bubbles: true }));
});
const click = (text: string) => act(async () => {
  const button = Array.from(document.querySelectorAll('button')).find(el => el.textContent === text)!;
  expect(button.matches(':disabled')).toBe(false);
  button.click();
});
const enter = (selector: string, value: string) => act(async () => {
  const field = query(selector);
  Object.getOwnPropertyDescriptor(Object.getPrototypeOf(field), 'value')!.set!.call(field, value);
  field.dispatchEvent(new Event('input', { bubbles: true }));
});
const feasible = { status: 'OPTIMAL', activities: [], allocations: [], cost: 250 };

beforeAll(async () => {
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  document.body.innerHTML = '<div id="root"></div>';
  bridge.mockImplementation(async (key, data) => {
    if (key === 'demoScenario') return data.variant === 'outage' ? fictionalFoodFacility() : fictionalInfeasibleFacility();
    if (key === 'demoPlan') return feasible;
    if (key === 'listFacilities') return [];
    throw new Error(key);
  });
  await act(async () => { await import('./main'); });
});

it('discards a previous calculation even if it finishes after the current scenario', async () => {
  expect(document.body.textContent).toContain('DEVELOPMENT · abcdefgh');
  let resolve!: (value: unknown) => void;
  bridge.mockImplementationOnce(() => new Promise(done => { resolve = done; }));
  await click('Calculate recovery');
  await change('#variant', 'infeasible');
  bridge.mockResolvedValueOnce({ status: 'INFEASIBLE', reason: 'No energy' });
  await click('Calculate recovery');
  await act(async () => resolve(feasible));
  expect(query('.result').textContent).toContain('No feasible plan');
  expect(query('.result').textContent).not.toContain('250');
});

it('clears an old result and ignores a late failure after a strategy change', async () => {
  await change('#variant', 'outage');
  await click('Calculate recovery');
  expect(query('.result').textContent).toContain('250');
  await change('#strategy', 'cost');
  expect(query('.result')).toBeNull();
  let reject!: (error: Error) => void;
  bridge.mockImplementationOnce(() => new Promise((_, fail) => { reject = fail; }));
  await click('Calculate recovery');
  await change('#strategy', 'deadline');
  await act(async () => reject(new Error('obsolete failure')));
  expect(query('[role=alert]')).toBeNull();
  expect(query('.result')).toBeNull();
});

it('shows remediation for an unverifiable receipt before saving anything', async () => {
  await click('Workspace');
  await enter('input[placeholder="TEST-1, TEST-2, TEST-3"]', 'SPOW-1');
  bridge.mockRejectedValueOnce(new Error('This deployment cannot verify the receipt'));
  await click('Check issues and load fictional setup');
  expect(query('[role=alert]').textContent).toContain('cannot verify');
  expect(bridge).not.toHaveBeenCalledWith('saveFacility', expect.anything());
});

it('selects the new report, clears prior work, and keeps historical currency', async () => {
  await click('Demonstration');
  const { facility } = demoSetup(['TEST-7'], []);
  const prior = { id: 'prior', status: 'CLOSED', reportedAt: new Date().toISOString(),
    snapshot: { type: 'other', facility: { ...facility, currency: 'USD' }, facilityRevision: 1,
      issues: [{ key: 'TEST-7' }], description: 'Historical incident' } };
  bridge.mockImplementation(async (key, data) => {
    switch (key) {
      case 'listFacilities': return [{ facility, revision: 2 }];
      case 'listIncidents': return [prior];
      case 'listIncidentAudit': return [];
      case 'listRecoveryPlans': return data.incidentId === 'prior'
        ? [{ id: 'old', state: 'DRAFT', strategy: 'cost', result: feasible }] : [];
      case 'reportDisruption': return { ...prior, id: data.id, status: 'OPEN',
        snapshot: { ...prior.snapshot, facility, description: data.description, facilityRevision: data.revision } };
      default: throw new Error(key);
    }
  });
  await click('Workspace');
  await change('#facility-select', facility.id);
  await click('View plans');
  expect(query('summary').textContent).toContain('$250');
  expect(document.body.textContent).not.toContain('Approve plan');
  await enter('textarea', 'New generator fault');
  await click('Report disruption');
  expect(document.body.textContent).toContain('New generator fault');
  expect(document.body.textContent).toContain('Revision 2');
  expect(document.body.textContent).not.toContain('Historical incident');
  expect(query('summary')).toBeNull();
  await change('#facility-select', '');
  expect(document.body.textContent).not.toContain('New generator fault');
});

it('shows visible blockers, clears them on edit and preserves Jira on graph failure', async () => {
  await click('Jira lookup');
  await enter('#issue-key', 'FOOD-1');
  const issue = { key: 'FOOD-1', summary: 'Pack batch', status: 'To Do' };
  bridge.mockResolvedValueOnce({ found: true, issue, blockers: { titles: ['Bake first'], more: true } });
  await click('Look up');
  expect(document.body.textContent).toContain('Bake first');
  expect(document.body.textContent).toContain('More links');
  await enter('#issue-key', 'FOOD-2');
  expect(document.body.textContent).not.toContain('Bake first');
  bridge.mockResolvedValueOnce({ found: true, issue: { ...issue, key: 'FOOD-2' }, blockers: null });
  await click('Look up');
  expect(document.body.textContent).toContain('Pack batch');
  expect(document.body.textContent).toContain('Blocker lookup unavailable');
});
