import { equipmentSchema, resourceSchema } from './energy';
import type { PlannerInput } from './planner';

/** Fictional planning fixture. It is not customer data or linked to Jira. */
export function fictionalFoodFacility(): PlannerInput {
  const observedAt = '2026-12-17T12:00:00Z';
  const facilityId = 'fictional-nigerian-food';
  return {
    facilityId,
    horizonSlots: 48,
    slotHours: 0.5,
    strategy: 'continuity',
    resources: [
      resourceSchema.parse({ id: 'grid', facilityId, name: 'Grid', kind: 'grid', circuitIds: ['cold', 'production'],
        available: false, capacityKW: 0, availableEnergyKWh: 0, costPerKWh: 90, observedAt }),
      resourceSchema.parse({ id: 'diesel', facilityId, name: 'Diesel backup', kind: 'diesel', circuitIds: ['cold', 'production'],
        available: true, capacityKW: 12, availableEnergyKWh: 80, fuelQuantity: 15, fuelUnit: 'litre',
        fuelUnitsPerKWh: 0.3, costPerKWh: 420, observedAt }),
      resourceSchema.parse({ id: 'solar', facilityId, name: 'Solar forecast', kind: 'solar', circuitIds: ['production'],
        available: true, capacityKW: 4, availableEnergyKWh: 12,
        capacityBySlotKW: Array.from({ length: 48 }, (_, slot) => slot >= 12 && slot < 36 ? 4 : 0),
        costPerKWh: 0, observedAt }),
      resourceSchema.parse({ id: 'battery', facilityId, name: 'Cold-store battery', kind: 'battery', circuitIds: ['cold'],
        available: true, capacityKW: 5, availableEnergyKWh: 18, batteryReserveKWh: 4,
        costPerKWh: 40, observedAt }),
    ],
    equipment: [
      equipmentSchema.parse({ id: 'cold-store', facilityId, name: 'Cold storage', circuitId: 'cold',
        runningKW: 2, startupKW: 3, available: true }),
      equipmentSchema.parse({ id: 'oven', facilityId, name: 'Production oven', circuitId: 'production',
        runningKW: 5, startupKW: 8, available: true }),
      equipmentSchema.parse({ id: 'packing-line', facilityId, name: 'Packing line', circuitId: 'production',
        runningKW: 1, startupKW: 2, available: true }),
    ],
    alwaysOnEquipmentIds: ['cold-store'],
    activities: [
      { id: 'fictional-batch-a', equipmentId: 'oven', customerOrder: 'Fictional Order A', responsibleTeam: 'Production',
        durationSlots: 2, earliestSlot: 0, deadlineSlot: 12, mandatory: false, value: 100, dependencyIds: [] },
      { id: 'fictional-batch-b', equipmentId: 'oven', customerOrder: 'Fictional Order B', responsibleTeam: 'Production',
        durationSlots: 2, earliestSlot: 0, deadlineSlot: 20, mandatory: false, value: 70, dependencyIds: ['fictional-batch-a'] },
      { id: 'fictional-packing', equipmentId: 'packing-line', customerOrder: 'Fictional Order B', responsibleTeam: 'Dispatch',
        durationSlots: 2, earliestSlot: 0, deadlineSlot: 32, mandatory: false, value: 40, dependencyIds: ['fictional-batch-b'] },
    ],
  };
}

/** Mandatory cold storage cannot run with these curtailed sources. */
export function fictionalInfeasibleFacility(): PlannerInput {
  const scenario = fictionalFoodFacility();
  return {
    ...scenario,
    resources: scenario.resources.map((resource) => ({
      ...resource,
      available: false,
      capacityKW: 0,
      availableEnergyKWh: 0,
      capacityBySlotKW: resource.capacityBySlotKW?.map(() => 0),
    })),
  };
}
