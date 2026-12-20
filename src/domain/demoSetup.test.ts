import { expect, it } from 'vitest';
import { validateFacility } from '../storage/facilities';
import { demoSetup } from './demoSetup';
import { planRecovery } from './planner';

it.each([1, 2, 3])('validates and schedules a copy with %i dedicated tasks', async count => {
  const keys = ['TEST-4', 'TEST-5', 'TEST-6'].slice(0, count);
  const original = demoSetup(['SPOW-1', 'SPOW-2', 'SPOW-3'], []);
  const copy = demoSetup(keys, [{ facility: original.facility, revision: 5 }]);
  const facility = validateFacility(copy.facility);
  expect(facility.id).not.toBe(original.facility.id);
  expect(facility.activities.map(a => a.jiraIssueKey)).toEqual(keys);
  const result = await planRecovery({ ...facility, facilityId: facility.id, horizonSlots: 48, slotHours: 0.5, strategy: 'continuity' });
  expect(result.status === 'OPTIMAL' && result.activities.length).toBe(count);
  expect(demoSetup(keys, [{ facility, revision: 2 }]).revision).toBe(2);
});
