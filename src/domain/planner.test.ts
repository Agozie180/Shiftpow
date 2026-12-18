import { describe, expect, it } from 'vitest';
import { equipmentSchema, resourceSchema } from './energy';
import { planRecovery, type PlannerInput } from './planner';

const battery = resourceSchema.parse({ id: 'battery', facilityId: 'f1', name: 'Battery', kind: 'battery',
  circuitIds: ['cold'], available: true, capacityKW: 10, availableEnergyKWh: 10,
  batteryReserveKWh: 4, costPerKWh: 10, observedAt: '2026-12-17T12:00:00Z' });
const freezer = equipmentSchema.parse({ id: 'freezer', facilityId: 'f1', name: 'Freezer',
  circuitId: 'cold', runningKW: 4, startupKW: 6, available: true });
const base: PlannerInput = { facilityId: 'f1', resources: [battery], equipment: [freezer],
  activities: [], alwaysOnEquipmentIds: ['freezer'], horizonSlots: 2, slotHours: 0.5,
  strategy: 'cost' };

describe('deterministic recovery model', () => {
  it('proves a feasible mandatory cold-storage schedule', async () => {
    const result = await planRecovery(base);
    expect(result.status).toBe('OPTIMAL');
    if (result.status === 'OPTIMAL') {
      expect(result.allocations).toHaveLength(2);
      expect(result.cost).toBeCloseTo(50);
    }
  });

  it('proves infeasibility when mandatory energy exceeds battery reserve', async () => {
    const input = structuredClone(base);
    input.resources[0].availableEnergyKWh = 8;
    expect((await planRecovery(input)).status).toBe('INFEASIBLE');
  });

  it('refuses a mandatory activity with an impossible deadline', async () => {
    const input = structuredClone(base);
    input.activities = [{ id: 'order', equipmentId: 'freezer', durationSlots: 3,
      earliestSlot: 0, deadlineSlot: 2, mandatory: true, value: 1, dependencyIds: [] }];
    input.alwaysOnEquipmentIds = [];
    expect((await planRecovery(input)).status).toBe('INFEASIBLE');
  });

  it('does not combine energy from an incompatible circuit for mandatory work', async () => {
    const input = structuredClone(base);
    input.resources[0].circuitIds = ['bakery'];
    expect((await planRecovery(input)).status).toBe('INFEASIBLE');
  });

  it('schedules dependencies in order when energy is sufficient', async () => {
    const input = structuredClone(base);
    input.alwaysOnEquipmentIds = [];
    input.horizonSlots = 3;
    input.resources[0].availableEnergyKWh = 20;
    input.activities = [
      { id: 'prep', equipmentId: 'freezer', durationSlots: 1, earliestSlot: 0,
        deadlineSlot: 3, mandatory: true, value: 1, dependencyIds: [] },
      { id: 'pack', equipmentId: 'freezer', durationSlots: 1, earliestSlot: 0,
        deadlineSlot: 3, mandatory: true, value: 1, dependencyIds: ['prep'] },
    ];
    input.strategy = 'continuity';
    const result = await planRecovery(input);
    expect(result.status).toBe('OPTIMAL');
    if (result.status === 'OPTIMAL') {
      expect(result.activities.find((activity) => activity.activityId === 'prep')!.endSlot)
        .toBeLessThanOrEqual(result.activities.find((activity) => activity.activityId === 'pack')!.startSlot);
    }
  });
});
