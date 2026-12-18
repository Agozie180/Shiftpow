import { describe, expect, it } from 'vitest';
import { fictionalFoodFacility } from '../domain/demo';
import { validateFacility } from './facilities';

function fixture() {
  const scenario = fictionalFoodFacility();
  return { id: scenario.facilityId, name: 'Fictional Nigerian food facility', currency: 'NGN',
    resources: scenario.resources, equipment: scenario.equipment,
    activities: scenario.activities.map((activity, index) => ({ ...activity, jiraIssueKey: `FAC-${index + 1}` })),
    alwaysOnEquipmentIds: scenario.alwaysOnEquipmentIds };
}

describe('facility validation', () => {
  it('accepts a coherent facility', () => {
    expect(validateFacility(fixture()).currency).toBe('NGN');
  });
  it('rejects resources from another facility', () => {
    const facility = fixture();
    facility.resources[0].facilityId = 'other';
    expect(() => validateFacility(facility)).toThrow(/cross-facility/);
  });
  it('rejects unknown mandatory equipment', () => {
    const facility = fixture();
    facility.alwaysOnEquipmentIds.push('unknown');
    expect(() => validateFacility(facility)).toThrow(/unknown/);
  });
  it('rejects duplicate activity IDs', () => {
    const facility = fixture();
    facility.activities.push({ ...facility.activities[0] });
    expect(() => validateFacility(facility)).toThrow(/duplicate/);
  });
  it('requires real Jira mapping identifiers for configured activities', () => {
    const facility = fixture();
    delete (facility.activities[0] as { jiraIssueKey?: string }).jiraIssueKey;
    expect(() => validateFacility(facility)).toThrow(/Jira issue keys/);
  });
  it('rejects two activities mapped to the same Jira issue', () => {
    const facility = fixture();
    facility.activities[1].jiraIssueKey = facility.activities[0].jiraIssueKey;
    expect(() => validateFacility(facility)).toThrow(/duplicate/);
  });
});
