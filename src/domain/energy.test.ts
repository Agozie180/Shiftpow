import { describe, expect, it } from 'vitest';
import { equipmentSchema, estimatedCost, estimatedHoursAtLoad, parseSolarForecast, resourceSchema, supportsEquipment, usableEnergyKWh } from './energy';

const base = {
  id: 'diesel-1', facilityId: 'nigerian-facility', name: 'Backup generator', kind: 'diesel' as const,
  circuitIds: ['production'], available: true, capacityKW: 20,
  availableEnergyKWh: 100, fuelQuantity: 12, fuelUnit: 'litre' as const,
  fuelUnitsPerKWh: 0.4, costPerKWh: 500, observedAt: '2026-12-17T12:00:00Z',
};

describe('energy resources', () => {
  it('limits generator energy by fuel and distinguishes kW from kWh', () => {
    const resource = resourceSchema.parse(base);
    expect(usableEnergyKWh(resource)).toBe(30);
    expect(estimatedHoursAtLoad(resource, 10)).toBe(3);
    expect(estimatedHoursAtLoad(resource, 21)).toBeNull();
    expect(estimatedCost(resource, 5)).toBe(2500);
  });

  it('preserves the mandatory battery reserve', () => {
    const battery = resourceSchema.parse({ ...base, kind: 'battery', fuelQuantity: undefined,
      fuelUnit: undefined, fuelUnitsPerKWh: undefined, availableEnergyKWh: 18, batteryReserveKWh: 5 });
    expect(usableEnergyKWh(battery)).toBe(13);
    expect(estimatedHoursAtLoad(battery, 10)).toBe(1.3);
  });

  it('rejects incomplete and inconsistent resource inputs', () => {
    expect(() => resourceSchema.parse({ ...base, fuelUnitsPerKWh: undefined })).toThrow();
    expect(() => resourceSchema.parse({ ...base, fuelUnit: 'cubic_metre' })).toThrow();
    expect(() => resourceSchema.parse({ ...base, kind: 'battery', batteryReserveKWh: 101 })).toThrow();
    expect(() => resourceSchema.parse({ ...base, capacityKW: -1 })).toThrow();
  });

  it('never treats a different circuit or facility as compatible', () => {
    const resource = resourceSchema.parse(base);
    const equipment = equipmentSchema.parse({ id: 'oven', facilityId: 'nigerian-facility', name: 'Oven',
      circuitId: 'production', runningKW: 8, startupKW: 12, available: true });
    expect(supportsEquipment(resource, equipment)).toBe(true);
    expect(supportsEquipment(resource, { ...equipment, circuitId: 'cold-store' })).toBe(false);
    expect(supportsEquipment(resource, { ...equipment, facilityId: 'other-facility' })).toBe(false);
  });

  it('rejects blank or missing solar forecast entries instead of assuming zero kW', () => {
    const valid = Array.from({ length: 48 }, () => '0').join(',');
    expect(parseSolarForecast(valid)).toHaveLength(48);
    expect(() => parseSolarForecast(valid.replace(',0,', ',,'))).toThrow(/nonblank/);
    expect(() => parseSolarForecast('0,1,2')).toThrow(/48/);
  });
});
