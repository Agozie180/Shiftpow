import loadHighs from 'highs';
import { type EnergyResource, type Equipment, supportsEquipment, usableEnergyKWh } from './energy';
import { checkFeasibility, type Allocation } from './feasibility';
import { activitySchema, type Activity } from './activity';
import { checkSchedule } from './schedule-check';
export type { Activity } from './activity';
export type Strategy = 'continuity' | 'deadline' | 'cost';
export type PlannerInput = {
  facilityId: string;
  resources: EnergyResource[];
  equipment: Equipment[];
  activities: Activity[];
  alwaysOnEquipmentIds: string[];
  horizonSlots: number;
  slotHours: number;
  strategy: Strategy;
};
export type PlannedActivity = { activityId: string; startSlot: number; endSlot: number };
export type PlannerResult =
  | { status: 'OPTIMAL'; activities: PlannedActivity[]; allocations: Allocation[]; cost: number }
  | { status: 'INFEASIBLE'; reason: string }
  | { status: 'UNKNOWN'; reason: string };

type Term = { name: string; coefficient: number };
type Start = { activity: Activity; slot: number; name: string };

function expression(terms: Term[], constant = 0): string {
  const pieces = terms.filter((term) => Math.abs(term.coefficient) > 1e-12).map((term) =>
    `${term.coefficient >= 0 ? '+' : '-'} ${Math.abs(term.coefficient)} ${term.name}`);
  if (constant !== 0 || pieces.length === 0) pieces.unshift(`${constant}`);
  return pieces.join(' ');
}

function sumStarts(starts: Start[], activityId: string): Term[] {
  return starts.filter((start) => start.activity.id === activityId)
    .map((start) => ({ name: start.name, coefficient: 1 }));
}

/** A bounded, time-indexed MILP. Only OPTIMAL plans are returned to the caller. */
export async function planRecovery(input: PlannerInput): Promise<PlannerResult> {
  const { facilityId, resources, equipment, activities, alwaysOnEquipmentIds, horizonSlots, slotHours, strategy } = input;
  if (!facilityId || !Number.isInteger(horizonSlots) || horizonSlots < 1 || horizonSlots > 48 ||
      !Number.isFinite(slotHours) || slotHours <= 0 || activities.length > 12 ||
      equipment.length > 12 || resources.length > 8 ||
      !['continuity', 'deadline', 'cost'].includes(strategy)) {
    return { status: 'UNKNOWN', reason: 'Input exceeds the verified local model bounds or contains invalid horizon settings.' };
  }
  for (const activity of activities) {
    if (!activitySchema.safeParse(activity).success) return { status: 'UNKNOWN', reason: 'An activity has invalid scheduling data.' };
  }
  const equipmentById = new Map(equipment.map((item) => [item.id, item]));
  const activityById = new Map(activities.map((item) => [item.id, item]));
  if (equipmentById.size !== equipment.length || activityById.size !== activities.length ||
      new Set(resources.map((item) => item.id)).size !== resources.length ||
      new Set(alwaysOnEquipmentIds).size !== alwaysOnEquipmentIds.length ||
      equipment.some((item) => item.facilityId !== facilityId) ||
      resources.some((item) => item.facilityId !== facilityId) ||
      resources.some((item) => item.capacityBySlotKW && item.capacityBySlotKW.length !== horizonSlots) ||
      activities.some((item) => !equipmentById.has(item.equipmentId) || item.dependencyIds.some((id) => !activityById.has(id) || id === item.id)) ||
      alwaysOnEquipmentIds.some((id) => !equipmentById.has(id) || activities.some((item) => item.equipmentId === id))) {
    return { status: 'UNKNOWN', reason: 'Input has duplicate IDs, cross-facility records, or invalid references.' };
  }
  if (activities.some((item) => new Set(item.dependencyIds).size !== item.dependencyIds.length)) {
    return { status: 'UNKNOWN', reason: 'An activity repeats a dependency.' };
  }

  const starts: Start[] = [];
  activities.forEach((activity, activityIndex) => {
    for (let slot = activity.earliestSlot; slot + activity.durationSlots <= Math.min(activity.deadlineSlot, horizonSlots); slot++) {
      starts.push({ activity, slot, name: `x_${activityIndex}_${slot}` });
    }
  });
  if (activities.some((activity) => activity.mandatory && !starts.some((start) => start.activity.id === activity.id))) {
    return { status: 'INFEASIBLE', reason: 'A mandatory activity has no start time within its deadline.' };
  }

  const dispatch: { name: string; resource: EnergyResource; item: Equipment; slot: number }[] = [];
  for (let slot = 0; slot < horizonSlots; slot++) {
    for (const resource of resources) {
      for (const item of equipment) {
        if (supportsEquipment(resource, item)) {
          dispatch.push({ name: `p_${slot}_${resources.indexOf(resource)}_${equipment.indexOf(item)}`, resource, item, slot });
        }
      }
    }
  }
  const rows: string[] = [];
  let row = 0;
  const add = (terms: Term[], relation: '<=' | '=' | '>=', rhs: number) => {
    rows.push(` c${row++}: ${expression(terms)} ${relation} ${rhs}`);
  };
  for (const activity of activities) {
    add(sumStarts(starts, activity.id), activity.mandatory ? '=' : '<=', activity.mandatory ? 1 : 1);
    for (const parentId of activity.dependencyIds) {
      add([...sumStarts(starts, activity.id), ...sumStarts(starts, parentId).map((term) => ({ ...term, coefficient: -1 }))], '<=', 0);
      for (const childStart of starts.filter((start) => start.activity.id === activity.id)) {
        for (const parentStart of starts.filter((start) => start.activity.id === parentId)) {
          if (parentStart.slot + parentStart.activity.durationSlots > childStart.slot) {
            add([{ name: childStart.name, coefficient: 1 }, { name: parentStart.name, coefficient: 1 }], '<=', 1);
          }
        }
      }
    }
  }
  for (let slot = 0; slot < horizonSlots; slot++) {
    for (const item of equipment) {
      const activeStarts = starts.filter((start) => start.activity.equipmentId === item.id && start.slot <= slot && slot < start.slot + start.activity.durationSlots);
      if (activeStarts.length) add(activeStarts.map((start) => ({ name: start.name, coefficient: 1 })), '<=', 1);
      const demand: Term[] = activeStarts.map((start) => ({ name: start.name,
        coefficient: -(start.slot === slot ? item.startupKW : item.runningKW) }));
      const supplied: Term[] = dispatch.filter((entry) => entry.slot === slot && entry.item.id === item.id)
        .map((entry) => ({ name: entry.name, coefficient: 1 }));
      const constantDemand = alwaysOnEquipmentIds.includes(item.id) ? (slot === 0 ? item.startupKW : item.runningKW) : 0;
      add([...supplied, ...demand], '=', constantDemand);
    }
    for (const resource of resources) {
      add(dispatch.filter((entry) => entry.slot === slot && entry.resource.id === resource.id)
        .map((entry) => ({ name: entry.name, coefficient: 1 })), '<=',
        resource.available ? (resource.capacityBySlotKW?.[slot] ?? resource.capacityKW) : 0);
    }
  }
  for (const resource of resources) {
    add(dispatch.filter((entry) => entry.resource.id === resource.id)
      .map((entry) => ({ name: entry.name, coefficient: slotHours })), '<=', usableEnergyKWh(resource));
  }

  const objective: Term[] = strategy === 'cost'
    ? dispatch.map((entry) => ({ name: entry.name, coefficient: entry.resource.costPerKWh * slotHours }))
    : starts.map((start) => ({ name: start.name, coefficient: start.activity.value *
      (strategy === 'deadline' ? 1 + (horizonSlots - start.activity.deadlineSlot) / horizonSlots : 1) }));
  const bounds = [' 0 <= zero <= 0', ...dispatch.map((entry) => ` 0 <= ${entry.name} <= ${entry.resource.capacityKW}`)];
  const lp = `${strategy === 'cost' ? 'Minimize' : 'Maximize'}\n objective: ${expression(objective.length ? objective : [{ name: 'zero', coefficient: 0 }])}\nSubject To\n${rows.join('\n')}\nBounds\n${bounds.join('\n')}\n${starts.length ? `Binaries\n ${starts.map((start) => start.name).join(' ')}\n` : ''}End`;

  try {
    const highs = await loadHighs();
    const result = highs.solve(lp, { output_flag: false, time_limit: 8, random_seed: 1, threads: 1 });
    if (result.Status === 'Infeasible') return { status: 'INFEASIBLE', reason: 'No schedule satisfies all mandatory energy, power, compatibility, and timing constraints.' };
    if (result.Status !== 'Optimal') return { status: 'UNKNOWN', reason: `Solver ended with ${result.Status}; no plan is presented without proof.` };
    const selected = starts.filter((start) => (result.Columns[start.name]?.Primal ?? 0) > 0.5);
    const planned: PlannedActivity[] = selected.map((start) => ({ activityId: start.activity.id,
      startSlot: start.slot, endSlot: start.slot + start.activity.durationSlots }));
    const scheduleErrors = checkSchedule(activities, planned, horizonSlots, alwaysOnEquipmentIds);
    if (scheduleErrors.length) return { status: 'UNKNOWN', reason: `Independent schedule check rejected solver result: ${scheduleErrors[0]}` };
    const allocations: Allocation[] = dispatch.filter((entry) => (result.Columns[entry.name]?.Primal ?? 0) > 1e-7)
      .map((entry) => ({ slot: entry.slot, resourceId: entry.resource.id,
        equipmentId: entry.item.id, powerKW: result.Columns[entry.name].Primal }));
    const runningEquipmentIdsBySlot = Array.from({ length: horizonSlots }, (_, slot) => [
      ...alwaysOnEquipmentIds,
      ...selected.filter((start) => start.slot <= slot && slot < start.slot + start.activity.durationSlots).map((start) => start.activity.equipmentId),
    ]);
    const violations = checkFeasibility({ resources, equipment,
      schedule: { runningEquipmentIdsBySlot, allocations }, slotHours, mandatoryEquipmentIds: alwaysOnEquipmentIds });
    if (violations.length) return { status: 'UNKNOWN', reason: `Independent feasibility check rejected solver result: ${violations[0].code}.` };
    const cost = allocations.reduce((total, allocation) =>
      total + allocation.powerKW * slotHours * resources.find((resource) => resource.id === allocation.resourceId)!.costPerKWh, 0);
    return { status: 'OPTIMAL', activities: planned, allocations, cost };
  } catch (error) {
    return { status: 'UNKNOWN', reason: `Solver could not complete: ${error instanceof Error ? error.message : 'unknown error'}` };
  }
}
