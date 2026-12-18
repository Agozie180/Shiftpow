import { z } from 'zod';
import { type EnergyResource, type Equipment, supportsEquipment, usableEnergyKWh } from './energy';

const finiteNonnegative = z.number().finite().nonnegative();

export const allocationSchema = z.object({
  slot: z.number().int().nonnegative(),
  resourceId: z.string().min(1),
  equipmentId: z.string().min(1),
  powerKW: finiteNonnegative,
});

export type Allocation = z.infer<typeof allocationSchema>;

export type Schedule = {
  /** Equipment expected to run in each slot. */
  runningEquipmentIdsBySlot: string[][];
  allocations: Allocation[];
};

export type FeasibilityInput = {
  resources: EnergyResource[];
  equipment: Equipment[];
  schedule: Schedule;
  slotHours: number;
  mandatoryEquipmentIds: string[];
};

export type Violation = { code: string; slot?: number; subjectId?: string; detail: string };

const tolerance = 1e-7;

/** Independently checks every presented allocation. Startup kW is conservatively charged for a full slot. */
export function checkFeasibility(input: FeasibilityInput): Violation[] {
  const violations: Violation[] = [];
  const { resources, equipment, schedule, slotHours, mandatoryEquipmentIds } = input;
  if (!Number.isFinite(slotHours) || slotHours <= 0) {
    return [{ code: 'INVALID_SLOT_HOURS', detail: 'Slot length must be finite and positive hours.' }];
  }
  const resourceById = new Map(resources.map((item) => [item.id, item]));
  const equipmentById = new Map(equipment.map((item) => [item.id, item]));
  if (resources.some((item) => item.capacityBySlotKW && item.capacityBySlotKW.length !== schedule.runningEquipmentIdsBySlot.length)) {
    return [{ code: 'INVALID_FORECAST', detail: 'Power forecast must cover every planning slot.' }];
  }
  if (resourceById.size !== resources.length || equipmentById.size !== equipment.length) {
    return [{ code: 'DUPLICATE_ID', detail: 'Resource and equipment identifiers must be unique within their collections.' }];
  }
  const usedEnergy = new Map<string, number>();
  const allocationsBySlot = new Map<number, Allocation[]>();
  for (const raw of schedule.allocations) {
    const parsed = allocationSchema.safeParse(raw);
    if (!parsed.success) {
      violations.push({ code: 'INVALID_ALLOCATION', detail: 'Allocation contains an invalid slot, identifier, or kW value.' });
      continue;
    }
    const allocation = parsed.data;
    if (allocation.slot >= schedule.runningEquipmentIdsBySlot.length) {
      violations.push({ code: 'SLOT_OUT_OF_RANGE', slot: allocation.slot, detail: 'Allocation is outside the planning horizon.' });
      continue;
    }
    const list = allocationsBySlot.get(allocation.slot) ?? [];
    list.push(allocation);
    allocationsBySlot.set(allocation.slot, list);
  }

  for (let slot = 0; slot < schedule.runningEquipmentIdsBySlot.length; slot++) {
    const runningIds = schedule.runningEquipmentIdsBySlot[slot];
    const runningSet = new Set(runningIds);
    if (runningSet.size !== runningIds.length) {
      violations.push({ code: 'DUPLICATE_EQUIPMENT', slot, detail: 'Equipment appears twice in a slot.' });
    }
    for (const mandatoryId of mandatoryEquipmentIds) {
      if (!runningSet.has(mandatoryId)) {
        violations.push({ code: 'MANDATORY_NOT_RUNNING', slot, subjectId: mandatoryId, detail: 'Mandatory equipment is not scheduled.' });
      }
    }
    const powerByResource = new Map<string, number>();
    const powerByEquipment = new Map<string, number>();
    for (const allocation of allocationsBySlot.get(slot) ?? []) {
      const resource = resourceById.get(allocation.resourceId);
      const item = equipmentById.get(allocation.equipmentId);
      if (!resource || !item) {
        violations.push({ code: 'UNKNOWN_REFERENCE', slot, detail: 'Allocation references an unknown resource or equipment.' });
        continue;
      }
      if (!runningSet.has(item.id)) {
        violations.push({ code: 'UNSCHEDULED_ALLOCATION', slot, subjectId: item.id, detail: 'Power was allocated to equipment that is not running.' });
      }
      if (!supportsEquipment(resource, item)) {
        violations.push({ code: 'INCOMPATIBLE_SOURCE', slot, subjectId: item.id, detail: 'Energy source is unavailable or incompatible with this equipment.' });
      }
      powerByResource.set(resource.id, (powerByResource.get(resource.id) ?? 0) + allocation.powerKW);
      powerByEquipment.set(item.id, (powerByEquipment.get(item.id) ?? 0) + allocation.powerKW);
      usedEnergy.set(resource.id, (usedEnergy.get(resource.id) ?? 0) + allocation.powerKW * slotHours);
    }
    for (const itemId of runningSet) {
      const item = equipmentById.get(itemId);
      if (!item || !item.available) {
        violations.push({ code: 'UNAVAILABLE_EQUIPMENT', slot, subjectId: itemId, detail: 'Scheduled equipment is unknown or unavailable.' });
        continue;
      }
      const started = slot === 0 || !schedule.runningEquipmentIdsBySlot[slot - 1].includes(itemId);
      const requiredKW = started ? item.startupKW : item.runningKW;
      if ((powerByEquipment.get(itemId) ?? 0) + tolerance < requiredKW) {
        violations.push({ code: 'POWER_SHORTFALL', slot, subjectId: itemId, detail: `Requires ${requiredKW} kW but receives ${powerByEquipment.get(itemId) ?? 0} kW.` });
      }
    }
    for (const [resourceId, powerKW] of powerByResource) {
      const resource = resourceById.get(resourceId)!;
      const capacityKW = resource.capacityBySlotKW?.[slot] ?? resource.capacityKW;
      if (powerKW > capacityKW + tolerance) {
        violations.push({ code: 'SOURCE_OVERLOAD', slot, subjectId: resourceId, detail: `Allocates ${powerKW} kW above ${capacityKW} kW capacity.` });
      }
    }
  }
  for (const [resourceId, energyKWh] of usedEnergy) {
    const budgetKWh = usableEnergyKWh(resourceById.get(resourceId)!);
    if (energyKWh > budgetKWh + tolerance) {
      violations.push({ code: 'ENERGY_EXHAUSTED', subjectId: resourceId, detail: `Allocates ${energyKWh} kWh above ${budgetKWh} kWh available.` });
    }
  }
  return violations;
}
