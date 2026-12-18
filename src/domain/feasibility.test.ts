import { describe, expect, it } from 'vitest';
import { equipmentSchema, resourceSchema } from './energy';
import { checkFeasibility, type FeasibilityInput } from './feasibility';

const source = resourceSchema.parse({ id: 'battery', facilityId: 'f1', name: 'Battery', kind: 'battery',
  circuitIds: ['cold'], available: true, capacityKW: 10, availableEnergyKWh: 10,
  batteryReserveKWh: 4, costPerKWh: 50, observedAt: '2026-12-17T12:00:00Z' });
const freezer = equipmentSchema.parse({ id: 'freezer', facilityId: 'f1', name: 'Freezer', circuitId: 'cold',
  runningKW: 4, startupKW: 6, available: true });

const base: FeasibilityInput = { resources: [source], equipment: [freezer], slotHours: 0.5,
  mandatoryEquipmentIds: ['freezer'], schedule: {
    runningEquipmentIdsBySlot: [['freezer'], ['freezer']],
    allocations: [
      { slot: 0, resourceId: 'battery', equipmentId: 'freezer', powerKW: 6 },
      { slot: 1, resourceId: 'battery', equipmentId: 'freezer', powerKW: 4 },
    ],
  } };

describe('independent feasibility checks', () => {
  it('accepts an allocation within power and usable energy limits', () => {
    expect(checkFeasibility(base)).toEqual([]);
  });

  it('rejects an unsafe mandatory-load omission', () => {
    const input = structuredClone(base);
    input.schedule.runningEquipmentIdsBySlot[1] = [];
    expect(checkFeasibility(input).map((issue) => issue.code)).toContain('MANDATORY_NOT_RUNNING');
  });

  it('rejects energy beyond battery reserve even when kW fits', () => {
    const input = structuredClone(base);
    input.schedule.runningEquipmentIdsBySlot.push(['freezer']);
    input.schedule.allocations.push({ slot: 2, resourceId: 'battery', equipmentId: 'freezer', powerKW: 4 });
    expect(checkFeasibility(input).map((issue) => issue.code)).toContain('ENERGY_EXHAUSTED');
  });

  it('rejects incompatible circuits and insufficient startup power', () => {
    const input = structuredClone(base);
    input.resources[0].circuitIds = ['bakery'];
    input.schedule.allocations[0].powerKW = 4;
    const codes = checkFeasibility(input).map((issue) => issue.code);
    expect(codes).toContain('INCOMPATIBLE_SOURCE');
    expect(codes).toContain('POWER_SHORTFALL');
  });
});
