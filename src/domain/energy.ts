import { z } from 'zod';

const finiteNonnegative = z.number().finite().nonnegative();
const finitePositive = z.number().finite().positive();

export const resourceSchema = z.object({
  id: z.string().min(1),
  facilityId: z.string().min(1),
  name: z.string().min(1),
  kind: z.enum(['grid', 'diesel', 'petrol', 'solar', 'battery', 'gas']),
  circuitIds: z.array(z.string().min(1)).min(1),
  available: z.boolean(),
  capacityKW: finiteNonnegative,
  availableEnergyKWh: finiteNonnegative,
  capacityBySlotKW: z.array(finiteNonnegative).min(1).optional(),
  fuelQuantity: finiteNonnegative.optional(),
  fuelUnit: z.enum(['litre', 'cubic_metre']).optional(),
  fuelUnitsPerKWh: finitePositive.optional(),
  batteryReserveKWh: finiteNonnegative.optional(),
  costPerKWh: finiteNonnegative,
  observedAt: z.iso.datetime({ offset: true }),
}).superRefine((resource, context) => {
  const fueled = ['diesel', 'petrol', 'gas'].includes(resource.kind);
  if (fueled && (resource.fuelQuantity === undefined || resource.fuelUnit === undefined || resource.fuelUnitsPerKWh === undefined)) {
    context.addIssue({ code: 'custom', message: 'Fuel quantity, unit, and consumption are required for a fuel-powered source.' });
  }
  if ((resource.kind === 'diesel' || resource.kind === 'petrol') && resource.fuelUnit !== 'litre') {
    context.addIssue({ code: 'custom', message: 'Diesel and petrol quantities must use litres.' });
  }
  if (resource.kind === 'gas' && resource.fuelUnit !== 'cubic_metre') {
    context.addIssue({ code: 'custom', message: 'Gas quantity must use cubic metres.' });
  }
  if (resource.kind === 'solar' && resource.capacityBySlotKW === undefined) {
    context.addIssue({ code: 'custom', message: 'Solar requires a per-slot power forecast.' });
  }
  if (resource.capacityBySlotKW?.some((capacity) => capacity > resource.capacityKW)) {
    context.addIssue({ code: 'custom', message: 'A slot forecast cannot exceed the source nameplate capacity.' });
  }
  if (resource.kind === 'battery' && resource.batteryReserveKWh === undefined) {
    context.addIssue({ code: 'custom', message: 'Battery minimum reserve is required.' });
  }
  if (resource.kind === 'battery' && resource.batteryReserveKWh !== undefined && resource.batteryReserveKWh > resource.availableEnergyKWh) {
    context.addIssue({ code: 'custom', message: 'Battery reserve cannot exceed stored energy.' });
  }
});

export type EnergyResource = z.infer<typeof resourceSchema>;

/** Explicitly parse 48 half-hour solar kW entries; blank cells are unknown, not zero. */
export function parseSolarForecast(text: string): number[] {
  const entries = text.split(',').map((entry) => entry.trim());
  if (entries.length !== 48 || entries.some((entry) => entry === '')) {
    throw new Error('Enter exactly 48 nonblank half-hour solar forecasts in kW.');
  }
  const values = entries.map(Number);
  if (values.some((value) => !Number.isFinite(value) || value < 0)) {
    throw new Error('Solar forecasts must be finite nonnegative kW values.');
  }
  return values;
}

export const equipmentSchema = z.object({
  id: z.string().min(1),
  facilityId: z.string().min(1),
  name: z.string().min(1),
  circuitId: z.string().min(1),
  runningKW: finitePositive,
  startupKW: finiteNonnegative,
  available: z.boolean(),
}).refine((equipment) => equipment.startupKW >= equipment.runningKW, {
  message: 'Startup kW must be at least running kW.',
});

export type Equipment = z.infer<typeof equipmentSchema>;

/** Usable energy after battery reserve and fuel limits. No cross-circuit aggregation. */
export function usableEnergyKWh(resource: EnergyResource): number {
  if (!resource.available || resource.capacityKW === 0) return 0;
  let usable = resource.availableEnergyKWh;
  if (resource.kind === 'battery') usable -= resource.batteryReserveKWh!;
  if (resource.kind === 'diesel' || resource.kind === 'petrol' || resource.kind === 'gas') {
    usable = Math.min(usable, resource.fuelQuantity! / resource.fuelUnitsPerKWh!);
  }
  return Math.max(0, usable);
}

export function supportsEquipment(resource: EnergyResource, equipment: Equipment): boolean {
  return resource.facilityId === equipment.facilityId &&
    resource.circuitIds.includes(equipment.circuitId) &&
    resource.available && equipment.available;
}

/** Returns null when a source cannot sustain the load. Values are estimates from the observed snapshot. */
export function estimatedHoursAtLoad(resource: EnergyResource, loadKW: number): number | null {
  if (!Number.isFinite(loadKW) || loadKW <= 0) throw new Error('Load must be finite and positive kW.');
  if (resource.capacityBySlotKW) return null;
  if (!resource.available || loadKW > resource.capacityKW) return null;
  return usableEnergyKWh(resource) / loadKW;
}

export function estimatedCost(resource: EnergyResource, energyKWh: number): number {
  if (!Number.isFinite(energyKWh) || energyKWh < 0) throw new Error('Energy must be finite and nonnegative kWh.');
  return energyKWh * resource.costPerKWh;
}
