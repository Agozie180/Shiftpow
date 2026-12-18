import type { Activity, PlannedActivity } from './planner';

/** Independently checks the discrete schedule returned by the solver. */
export function checkSchedule(activities: Activity[], planned: PlannedActivity[], horizonSlots: number,
  alwaysOnEquipmentIds: string[]): string[] {
  const errors: string[] = [];
  const byId = new Map(activities.map((activity) => [activity.id, activity]));
  const selected = new Map<string, PlannedActivity>();
  if (byId.size !== activities.length) errors.push('Duplicate activity ID.');
  for (const item of planned) {
    const activity = byId.get(item.activityId);
    if (!activity || selected.has(item.activityId)) { errors.push(`Unknown or duplicate scheduled activity ${item.activityId}.`); continue; }
    selected.set(item.activityId, item);
    if (!Number.isInteger(item.startSlot) || !Number.isInteger(item.endSlot) ||
        item.startSlot < activity.earliestSlot || item.endSlot !== item.startSlot + activity.durationSlots ||
        item.endSlot > activity.deadlineSlot || item.endSlot > horizonSlots) {
      errors.push(`Activity ${activity.id} violates its timing constraints.`);
    }
    if (alwaysOnEquipmentIds.includes(activity.equipmentId)) errors.push(`Activity ${activity.id} uses mandatory always-on equipment.`);
  }
  for (const activity of activities) {
    const item = selected.get(activity.id);
    if (activity.mandatory && !item) errors.push(`Mandatory activity ${activity.id} was omitted.`);
    if (!item) continue;
    for (const dependencyId of activity.dependencyIds) {
      const parent = selected.get(dependencyId);
      if (!parent || parent.endSlot > item.startSlot) errors.push(`Dependency ${dependencyId} does not finish before ${activity.id}.`);
    }
  }
  for (let i = 0; i < planned.length; i++) {
    for (let j = i + 1; j < planned.length; j++) {
      const left = byId.get(planned[i].activityId);
      const right = byId.get(planned[j].activityId);
      if (left && right && left.equipmentId === right.equipmentId &&
          planned[i].startSlot < planned[j].endSlot && planned[j].startSlot < planned[i].endSlot) {
        errors.push(`Activities ${left.id} and ${right.id} overlap on one equipment item.`);
      }
    }
  }
  return errors;
}
