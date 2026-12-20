import type { Facility } from '../storage/facilities';
import { fictionalFoodFacility } from './demo';

type Saved = { facility: Facility; revision: number };

// Keep the leading dependency chain when a judge has fewer than three test tasks.
export function demoSetup(keys: string[], saved: Saved[]) {
  const scenario = fictionalFoodFacility();
  if (!keys.length || keys.length > scenario.activities.length || new Set(keys).size !== keys.length) {
    throw new Error('Choose one to three distinct Jira tasks.');
  }
  const standard = keys.join() === 'SPOW-1,SPOW-2,SPOW-3';
  const name = 'FICTIONAL DEMO — Nigerian food facility' + (standard ? '' : ' · ' + keys.join(', '));
  const existing = saved.find(item => item.facility.name === name &&
    item.facility.activities.map(activity => activity.jiraIssueKey).join() === keys.join());
  const useDefault = standard && !saved.some(item => item.facility.id === scenario.facilityId);
  const id = existing?.facility.id ?? (useDefault ? scenario.facilityId : 'facility-' + crypto.randomUUID());
  const observedAt = new Date().toISOString();
  const facility: Facility = {
    id, name, currency: 'NGN',
    resources: scenario.resources.map(resource => ({
      ...resource, facilityId: id, name: 'Fictional ' + resource.name, observedAt,
    })),
    equipment: scenario.equipment.map(item => ({ ...item, facilityId: id })),
    activities: scenario.activities.slice(0, keys.length).map((activity, index) => ({
      ...activity, jiraIssueKey: keys[index],
    })),
    alwaysOnEquipmentIds: scenario.alwaysOnEquipmentIds,
    operatingProcedures: existing?.facility.operatingProcedures ?? [],
  };
  return { facility, revision: existing?.revision ?? null };
}
