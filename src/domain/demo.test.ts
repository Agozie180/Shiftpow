import { describe, expect, it } from 'vitest';
import { fictionalFoodFacility, fictionalInfeasibleFacility } from './demo';
import { planRecovery } from './planner';

describe('fictional food facility', () => {
  it('keeps cold storage running during a grid outage with finite diesel and battery reserves', async () => {
    const result = await planRecovery(fictionalFoodFacility());
    expect(result.status).toBe('OPTIMAL');
    if (result.status === 'OPTIMAL') {
      expect(result.activities.map((activity) => activity.activityId)).toContain('fictional-batch-a');
      const batchB = result.activities.find((activity) => activity.activityId === 'fictional-batch-b');
      const packing = result.activities.find((activity) => activity.activityId === 'fictional-packing');
      expect(batchB).toBeDefined();
      expect(packing).toBeDefined();
      expect(packing!.startSlot).toBeGreaterThanOrEqual(batchB!.endSlot);
      expect(result.allocations.every((allocation) => allocation.resourceId !== 'grid')).toBe(true);
      expect(result.allocations.filter((allocation) => allocation.resourceId === 'solar')
        .every((allocation) => allocation.slot >= 12 && allocation.slot < 36)).toBe(true);
    }
  });

  it('reports infeasibility when reduced reserves cannot sustain mandatory cold storage', async () => {
    const input = fictionalFoodFacility();
    input.resources.find((resource) => resource.id === 'diesel')!.fuelQuantity = 1;
    input.resources.find((resource) => resource.id === 'battery')!.availableEnergyKWh = 5;
    expect((await planRecovery(input)).status).toBe('INFEASIBLE');
  });

  it('refuses a plan when all energy sources are unavailable', async () => {
    expect((await planRecovery(fictionalInfeasibleFacility())).status).toBe('INFEASIBLE');
  });
});
